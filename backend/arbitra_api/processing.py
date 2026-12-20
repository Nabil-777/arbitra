"""Runs the decision pipeline for a stored claim and records the outcome.

``process_claim`` is self-contained (own DB session, ids only), so the same function can be
called from FastAPI background tasks today and from a queue worker (RQ/Celery/SQS) later.
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session, sessionmaker

from arbitra.packs.models import PolicyPack
from arbitra.pipeline import PipelineOptions, run_claim
from arbitra_api.db import AuditEvent, Claim, ImageFingerprint, Policy, Tenant, utcnow
from arbitra_api.storage import Storage
from arbitra_api.webhooks import dispatch_event

log = logging.getLogger("arbitra.processing")


@dataclass
class Processor:
    session_factory: sessionmaker
    packs: dict[str, PolicyPack]
    storage: Storage
    options: PipelineOptions | None = None
    allow_local_webhooks: bool = False

    def __call__(self, claim_id: str) -> None:
        process_claim(self, claim_id)


def _policy_index(session: Session, tenant_id: str) -> dict[str, dict[str, Any]]:
    rows = session.scalars(select(Policy).where(Policy.tenant_id == tenant_id))
    return {row.policy_id: {**row.data, "policy_id": row.policy_id} for row in rows}


def _known_phashes(session: Session, tenant_id: str, exclude_claim: str) -> dict[str, str]:
    rows = session.execute(
        select(ImageFingerprint.phash, ImageFingerprint.external_ref).where(
            ImageFingerprint.tenant_id == tenant_id, ImageFingerprint.claim_id != exclude_claim
        )
    )
    return {phash: ref for phash, ref in rows}


def recover_interrupted_claims(session_factory: sessionmaker) -> int:
    """Mark claims left in ``processing`` after an unclean shutdown as ``failed`` so they can be reprocessed."""
    with session_factory() as session:
        stuck = list(session.scalars(select(Claim).where(Claim.status == "processing")))
        if not stuck:
            return 0
        for claim in stuck:
            claim.status = "failed"
            claim.error = "Interrupted during server restart; ready to reprocess."
            session.add(
                AuditEvent(
                    tenant_id=claim.tenant_id,
                    actor="system",
                    action="claim.interrupted",
                    claim_id=claim.id,
                )
            )
        session.commit()
        return len(stuck)


def process_claim(proc: Processor, claim_id: str) -> None:
    with proc.session_factory() as session:
        claim = session.get(Claim, claim_id)
        if claim is None or claim.status not in {"queued", "failed"}:
            return
        tenant = session.get(Tenant, claim.tenant_id)
        pack = proc.packs.get(tenant.pack_id) if tenant else None
        claim.status = "processing"
        session.commit()

        try:
            if pack is None:
                raise RuntimeError(f"no policy pack loaded for tenant pack_id={tenant and tenant.pack_id}")
            claim_dir = proc.storage.ensure_local(
                claim.tenant_id, claim.id, [f.stored_name for f in claim.files]
            )
            base_opts = proc.options or PipelineOptions()
            opts = PipelineOptions(
                vision=base_opts.vision,
                known_phashes=_known_phashes(session, claim.tenant_id, claim.id),
                fraud_scorer_mode=base_opts.fraud_scorer_mode,
                ml_scorer=base_opts.ml_scorer,
                explainer=base_opts.explainer,
                retrieval_top_k=base_opts.retrieval_top_k,
                source_name=f"claims/{claim.external_ref}",
                allowed_root=claim_dir,
            )
            result = run_claim(
                claim.payload,
                claim_dir,
                pack,
                options=opts,
                policy_index=_policy_index(session, claim.tenant_id),
            )
        except Exception as exc:  # noqa: BLE001 - a failed claim is recorded, never lost
            log.exception("claim %s failed", claim.id)
            claim.status = "failed"
            claim.error = f"{type(exc).__name__}: {exc}"[:2000]
            session.add(AuditEvent(tenant_id=claim.tenant_id, actor="system", action="claim.failed", claim_id=claim.id))
            session.commit()
            dispatch_event(
                proc.session_factory,
                claim.tenant_id,
                "claim.failed",
                {"claim_id": claim.id, "external_ref": claim.external_ref, "error": claim.error},
                allow_local=proc.allow_local_webhooks,
            )
            return

        d = result.decision
        claim.status = "decided"
        claim.decision, claim.route = d.decision, d.route
        claim.fraud_score, claim.eligible_amount, claim.currency = d.fraud_score, d.eligible_amount, d.currency
        claim.result = result.model_dump(mode="json")
        claim.error = None
        claim.decided_at = utcnow()

        session.execute(delete(ImageFingerprint).where(ImageFingerprint.claim_id == claim.id))
        seen: set[str] = set()
        for ev in result.evidence_store.evidences:
            phash = ev.attributes.get("phash")
            if ev.source_type == "image" and isinstance(phash, str) and phash not in seen:
                seen.add(phash)
                session.add(
                    ImageFingerprint(
                        tenant_id=claim.tenant_id, phash=phash, claim_id=claim.id, external_ref=claim.external_ref
                    )
                )
        session.add(
            AuditEvent(
                tenant_id=claim.tenant_id,
                actor="engine",
                action="claim.decided",
                claim_id=claim.id,
                detail={"decision": d.decision, "route": d.route, "fraud_score": d.fraud_score},
            )
        )
        session.commit()
        dispatch_event(
            proc.session_factory,
            claim.tenant_id,
            "claim.decided",
            {
                "claim_id": claim.id,
                "external_ref": claim.external_ref,
                "decision": d.decision,
                "route": d.route,
                "fraud_score": d.fraud_score,
                "eligible_amount": d.eligible_amount,
                "currency": d.currency,
            },
            allow_local=proc.allow_local_webhooks,
        )
