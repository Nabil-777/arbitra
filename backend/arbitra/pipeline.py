"""Claim pipeline: intake -> modal agents -> EvidenceStore -> blind reasoners -> decision.

Two boundaries keep decisions auditable:

1. Modal agents (form, policy, image, document, audio) are the ONLY code reading raw files.
   They write typed EvidenceItems.
2. Everything downstream (contract RAG, consistency, fraud, arbiter, letter) reads only the
   EvidenceStore, so every conclusion can be traced to a citable evidence id or clause.

Nothing here is insurer-specific: coverages, clause numbering, exclusions, required documents,
thresholds and currency all come from the ``PolicyPack``.
"""

from __future__ import annotations

import os
import time
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Literal

from arbitra.agents.audio_agent import run_audio_agent
from arbitra.agents.document_agent import run_document_agent
from arbitra.agents.form_agent import run_form_agent
from arbitra.agents.image_agent import run_image_agent
from arbitra.agents.policy_loader import run_policy_loader
from arbitra.agents.runner import run_agents
from arbitra.arbiter import arbitrate
from arbitra.consistency import audit_consistency
from arbitra.fraud import CalibratedLogisticFraudScorer, evaluate_fraud
from arbitra.intake import adapt_claim
from arbitra.packs.models import PolicyPack
from arbitra.ports import ExplanationGeneratorPort
from arbitra.rag.contract_reasoner import ContractClause, parse_contract, run_contract_reasoner
from arbitra.schemas import ErrorState, EvidenceItem, EvidenceStore, PipelineResult, TraceStep
from arbitra.writer import render_decision_letter

MODELS_DIR = Path(os.getenv("ARBITRA_MODELS_DIR", Path(__file__).resolve().parent.parent / "models"))


def _first_existing(*names: str) -> Path | None:
    for name in names:
        if (MODELS_DIR / name).exists():
            return MODELS_DIR / name
    return None


@dataclass
class VisionConfig:
    backend: str = field(default_factory=lambda: os.getenv("ARBITRA_VISION", "auto"))
    damage_weights: Path | None = field(
        default_factory=lambda: _first_existing("yolo26n_vehide_seg.pt", "best.pt")
    )
    vehicle_gate_weights: Path | None = field(default_factory=lambda: _first_existing("yolo26n_coco_gate.pt"))


@dataclass
class PipelineOptions:
    vision: VisionConfig = field(default_factory=VisionConfig)
    known_phashes: dict[str, str] | None = None
    fraud_scorer_mode: Literal["noisy_or", "calibrated_ml"] = "noisy_or"
    ml_scorer: CalibratedLogisticFraudScorer | None = None
    explainer: ExplanationGeneratorPort | None = None
    retrieval_top_k: int = 5
    source_name: str = "claim.json"
    allowed_root: Path | None = None


def _timed(name: str, started: float, **kw: Any) -> TraceStep:
    return TraceStep(step_name=name, duration_ms=round((time.perf_counter() - started) * 1000, 3), **kw)


def run_claim(
    raw_claim: dict[str, Any],
    base_dir: Path,
    pack: PolicyPack,
    *,
    options: PipelineOptions | None = None,
    policy_index: dict[str, dict[str, Any]] | None = None,
    clauses: list[ContractClause] | None = None,
) -> PipelineResult:
    """Decide one claim for the insurer described by ``pack``."""
    opts = options or PipelineOptions()
    t_start = time.perf_counter()
    trace: list[TraceStep] = []
    errors: list[ErrorState] = []

    def add_errors(new: list[ErrorState]) -> None:
        errors.extend(e for e in new if e not in errors)

    # 1. Intake
    t0 = time.perf_counter()
    claim = adapt_claim(
        raw_claim,
        base_dir=base_dir,
        pack=pack,
        policy_index=policy_index if policy_index is not None else pack.load_policies(),
        allowed_root=opts.allowed_root,
    )
    add_errors(claim.intake_errors)
    trace.append(
        _timed(
            "intake",
            t0,
            status="degraded" if claim.intake_errors else "ok",
            error_states=list(claim.intake_errors),
            notes=list(claim.intake_notes),
        )
    )

    # 2. Modal agents (boundary 1: the only raw-file readers)
    vision = opts.vision
    outcomes = run_agents(
        [
            ("form_agent", lambda: (run_form_agent(claim, opts.source_name, pack.thresholds), [])),
            ("policy_loader", lambda: (run_policy_loader(claim), [])),
            (
                "image_agent",
                lambda: run_image_agent(
                    claim.claim_id,
                    claim.attachments,
                    known_phashes=opts.known_phashes,
                    yolo_weights_path=vision.damage_weights,
                    vision_backend=vision.backend,
                    vehicle_gate_weights_path=vision.vehicle_gate_weights,
                ),
            ),
            ("document_agent", lambda: run_document_agent(claim.attachments)),
            ("audio_agent", lambda: run_audio_agent(claim.attachments)),
        ]
    )
    evidences: list[EvidenceItem] = []
    for outcome in outcomes:
        evidences.extend(outcome.evidences)
        add_errors(outcome.errors)
        if outcome.step is not None:
            fallbacks = sorted(
                {
                    f"{key}={ev.attributes[key]}"
                    for ev in outcome.evidences
                    for key in ("vision_fallback_reason", "vehicle_gate_skipped_reason")
                    if ev.attributes.get(key) and ev.attributes[key] != "heuristic_backend_selected"
                }
            )
            outcome.step.notes.extend(fallbacks)
            trace.append(outcome.step)

    store = EvidenceStore(
        claim_id=claim.claim_id,
        insurer_id=pack.insurer.id,
        currency=pack.currency,
        evidences=evidences,
    )

    # 3. Blind reasoners (boundary 2: EvidenceStore only)
    t0 = time.perf_counter()
    contract_clauses = clauses if clauses is not None else parse_contract(pack)
    clause_evs = run_contract_reasoner(
        store,
        clauses=contract_clauses,
        top_k=opts.retrieval_top_k,
        pinned_clause_ids=pack.all_cited_clause_ids(),
    )
    store.evidences.extend(clause_evs)
    trace.append(_timed("contract_rag", t0, produced_evidence_ids=[e.evidence_id for e in clause_evs]))

    t0 = time.perf_counter()
    consistency, findings = audit_consistency(store, severe_at=pack.thresholds.severity_severe)
    store.consistency = consistency
    trace.append(
        _timed("consistency", t0, notes=[f"status={consistency.status}", f"issues={len(consistency.issues)}"])
    )

    t0 = time.perf_counter()
    fraud = evaluate_fraud(
        store,
        findings=findings,
        scorer_mode=opts.fraud_scorer_mode,
        ml_scorer=opts.ml_scorer,
        review_threshold=pack.thresholds.fraud_review,
    )
    store.fraud = fraud.section
    trace.append(_timed("fraud", t0, notes=[f"score={fraud.section.score}", f"band={fraud.risk_band}"]))

    # 4. Arbiter + citation validation
    t0 = time.perf_counter()
    decision, preconditions_met, regenerations = arbitrate(
        store,
        pack,
        fraud_risk=fraud.risk_band,
        fraud_details=fraud.details,
        upstream_errors=errors,
        explainer=opts.explainer,
    )
    arb_errors = [e for e in decision.error_states if e in {ErrorState.CITATION_INVALID, ErrorState.MODEL_UNAVAILABLE}]
    trace.append(
        _timed(
            "arbiter",
            t0,
            status="degraded" if arb_errors else "ok",
            error_states=arb_errors,
            notes=[f"decision={decision.decision}", f"route={decision.route}", f"regenerations={regenerations}"],
        )
    )

    return PipelineResult(
        evidence_store=store,
        decision=decision,
        letter_markdown=render_decision_letter(store, decision),
        trace=trace,
        total_duration_ms=round((time.perf_counter() - t_start) * 1000, 3),
        citation_preconditions_met=preconditions_met,
        regenerations=regenerations,
    )
