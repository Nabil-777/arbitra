"""Policy packs: everything insurer-specific lives here, never in the decision code.

An insurer onboards by shipping one directory:

    packs/insurers/<insurer-id>/
        pack.yaml               # this model
        <contract>.md           # general conditions, chunked into clauses
        policies.json           # optional demo/import policies

The decision engine reasons in *intents* (``coverage_grant``, ``evidence_required``...),
and the pack maps each intent to the insurer's own clause numbering. Swapping insurers
therefore never touches the arbiter.
"""

from __future__ import annotations

import json
import re
from enum import Enum
from pathlib import Path
from typing import Any

import yaml
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from arbitra.ontology import CoverageKey, EventType, normalize_text


class ClauseIntent(str, Enum):
    """Why a clause is cited. Stable across insurers; the pack maps each to a clause id."""

    COVERAGE_GRANT = "coverage_grant"
    EVIDENCE_REQUIRED = "evidence_required"
    FRAUD_INVESTIGATION = "fraud_investigation"
    DEDUCTIBLE = "deductible"
    POLICY_PERIOD = "policy_period"


class RequiredDocument(str, Enum):
    DAMAGE_IMAGE = "damage_image"
    REPAIR_ESTIMATE = "repair_estimate_document"
    POLICE_REPORT = "police_report_document"


class InsurerInfo(BaseModel):
    model_config = ConfigDict(extra="forbid")

    id: str = Field(pattern=r"^[a-z0-9][a-z0-9-]{1,62}$")
    name: str
    country: str = Field(default="MA", min_length=2, max_length=2)
    currency: str = Field(default="MAD", min_length=3, max_length=3)
    language: str = "fr"


class ContractSpec(BaseModel):
    model_config = ConfigDict(extra="forbid")

    file: str
    # Regex with two groups: (clause number, clause title). Matched per line (MULTILINE).
    clause_pattern: str = r"^##\s+Article\s+([0-9]+(?:\.[0-9]+)*)\s*[-–:]\s*(.+)$"
    # Prefix turning the captured number into the citable id, e.g. "12" -> "Art. 12".
    clause_id_prefix: str = "Art. "

    @field_validator("clause_pattern")
    @classmethod
    def _two_groups(cls, value: str) -> str:
        if re.compile(value).groups != 2:
            raise ValueError("clause_pattern must capture exactly 2 groups: (number, title)")
        return value


class Thresholds(BaseModel):
    model_config = ConfigDict(extra="forbid")

    fraud_review: float = Field(default=0.55, ge=0.0, le=1.0)
    ambiguity: float = Field(default=0.35, ge=0.0, le=1.0)
    # Declared-amount bands (in the pack currency) used to infer declared severity.
    severity_moderate: float = Field(default=13000.0, gt=0)
    severity_severe: float = Field(default=65000.0, gt=0)

    @model_validator(mode="after")
    def _ordered(self) -> Thresholds:
        if self.ambiguity > self.fraud_review:
            raise ValueError("thresholds.ambiguity must be <= thresholds.fraud_review")
        if self.severity_moderate >= self.severity_severe:
            raise ValueError("thresholds.severity_moderate must be < severity_severe")
        return self


class PolicyPack(BaseModel):
    model_config = ConfigDict(extra="forbid")

    insurer: InsurerInfo
    regulatory: str | None = "ma"
    contract: ContractSpec
    # Insurer's own coverage labels -> canonical coverage. Matching is accent/case-insensitive.
    coverage_labels: dict[str, CoverageKey] = Field(default_factory=dict)
    clauses: dict[ClauseIntent, str]
    # Perils the contract excludes outright, with the clause that says so.
    exclusions: dict[EventType, str] = Field(default_factory=dict)
    required_documents: dict[EventType, list[RequiredDocument]] = Field(
        default_factory=lambda: {
            EventType.COLLISION: [RequiredDocument.DAMAGE_IMAGE, RequiredDocument.REPAIR_ESTIMATE],
            EventType.GLASS: [RequiredDocument.DAMAGE_IMAGE],
            EventType.THEFT: [RequiredDocument.POLICE_REPORT],
        }
    )
    thresholds: Thresholds = Field(default_factory=Thresholds)
    policies_file: str | None = None

    # Set by the loader, not by the YAML.
    root: Path | None = Field(default=None, exclude=True)

    @model_validator(mode="after")
    def _mandatory_intents(self) -> PolicyPack:
        missing = {
            ClauseIntent.COVERAGE_GRANT,
            ClauseIntent.EVIDENCE_REQUIRED,
            ClauseIntent.FRAUD_INVESTIGATION,
        } - set(self.clauses)
        if missing:
            raise ValueError(f"pack.clauses is missing mandatory intents: {sorted(m.value for m in missing)}")
        return self

    # ---- helpers used by the engine -------------------------------------------------

    @property
    def currency(self) -> str:
        return self.insurer.currency

    def clause_for(self, intent: ClauseIntent) -> str | None:
        return self.clauses.get(intent)

    def exclusion_clause(self, event: EventType) -> str | None:
        return self.exclusions.get(event)

    def all_cited_clause_ids(self) -> set[str]:
        return set(self.clauses.values()) | set(self.exclusions.values())

    def normalize_coverages(self, raw: str | list[str] | None) -> list[CoverageKey]:
        """Map insurer labels (or canonical keys) to canonical coverages, keeping order."""
        if not raw:
            return []
        items = [raw] if isinstance(raw, str) else list(raw)
        lookup = {normalize_text(k): v for k, v in self.coverage_labels.items()}
        lookup.update({c.value: c for c in CoverageKey})
        out: list[CoverageKey] = []
        for item in items:
            key = lookup.get(normalize_text(str(item)))
            if key and key not in out:
                out.append(key)
        return out

    @property
    def contract_path(self) -> Path:
        if self.root is None:
            raise RuntimeError("PolicyPack.root is unset; load packs with load_pack()")
        return self.root / self.contract.file

    def load_policies(self) -> dict[str, dict[str, Any]]:
        if not self.policies_file or self.root is None:
            return {}
        path = self.root / self.policies_file
        if not path.exists():
            return {}
        records = json.loads(path.read_text(encoding="utf-8"))
        return {r["policy_id"]: r for r in records if isinstance(r, dict) and "policy_id" in r}


def load_pack(pack_dir: Path) -> PolicyPack:
    """Load and validate ``pack_dir/pack.yaml``; also checks every mapped clause exists in the contract."""
    pack_dir = pack_dir.resolve()
    data = yaml.safe_load((pack_dir / "pack.yaml").read_text(encoding="utf-8"))
    pack = PolicyPack.model_validate(data)
    pack.root = pack_dir
    if not pack.contract_path.exists():
        raise FileNotFoundError(f"contract file not found: {pack.contract_path}")

    from arbitra.rag.contract_reasoner import parse_contract

    present = {c.clause_id for c in parse_contract(pack)}
    dangling = sorted(pack.all_cited_clause_ids() - present)
    if dangling:
        raise ValueError(f"pack {pack.insurer.id}: clauses mapped but absent from contract: {dangling}")
    return pack


def discover_packs(insurers_dir: Path) -> dict[str, PolicyPack]:
    """Load every ``*/pack.yaml`` under ``insurers_dir``, keyed by insurer id."""
    packs: dict[str, PolicyPack] = {}
    for pack_yaml in sorted(insurers_dir.glob("*/pack.yaml")):
        pack = load_pack(pack_yaml.parent)
        if pack.insurer.id in packs:
            raise ValueError(f"duplicate insurer id: {pack.insurer.id}")
        packs[pack.insurer.id] = pack
    return packs


def load_regulatory(regulatory_id: str | None, packs_insurers_dir: Path) -> dict[str, Any] | None:
    """Load optional regulatory YAML from ``packs/regulatory/<id>.yaml``."""
    if not regulatory_id or not re.fullmatch(r"[a-z0-9_-]{1,32}", regulatory_id):
        return None
    candidate = packs_insurers_dir.parent / "regulatory" / f"{regulatory_id}.yaml"
    if not candidate.is_file():
        return None
    data = yaml.safe_load(candidate.read_text(encoding="utf-8"))
    return data if isinstance(data, dict) else None
