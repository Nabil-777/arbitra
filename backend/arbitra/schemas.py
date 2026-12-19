"""Typed Pydantic v2 contracts: the only boundary between modal agents and the blind reasoners."""

from __future__ import annotations

from datetime import date
from enum import Enum
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

from arbitra.ontology import CoverageKey, EventType, VehicleZone

EVIDENCE_ID_PATTERN = r"^ev-[a-z0-9-]+$"


class ErrorState(str, Enum):
    INVALID_INPUT = "invalid_input"
    MISSING_REQUIRED_DOCUMENT = "missing_required_document"
    LOW_QUALITY = "low_quality"
    EXTRACTION_FAILED = "extraction_failed"
    MODEL_UNAVAILABLE = "model_unavailable"
    CITATION_INVALID = "citation_invalid"
    NEEDS_HUMAN_REVIEW = "needs_human_review"


class AttachmentKind(str, Enum):
    IMAGE = "image"
    PDF = "pdf"
    AUDIO = "audio"
    UNKNOWN = "unknown"


class CanonicalAttachment(BaseModel):
    model_config = ConfigDict(frozen=True)

    raw_path: str
    resolved_path: str
    declared_kind: AttachmentKind = AttachmentKind.UNKNOWN
    detected_mime: str | None = None
    exists: bool = True
    size_bytes: int = 0
    error: ErrorState | None = None


class CanonicalPolicy(BaseModel):
    model_config = ConfigDict(frozen=True)

    policy_id: str
    product: str = "auto"
    effective_from: date | None = None
    effective_to: date | None = None
    coverages: list[CoverageKey] = Field(default_factory=list)
    deductible: float = Field(default=0.0, ge=0.0)
    currency: str = "MAD"
    found: bool = True


class CanonicalClaim(BaseModel):
    model_config = ConfigDict(frozen=True)

    claim_id: str
    insurer_id: str
    domain: Literal["auto"] = "auto"
    currency: str = "MAD"
    declared_at: str | None = None
    incident_date: date | None = None
    raw_incident_date: str | None = None
    declared_event_type: str | None = None
    canonical_event_type: EventType = EventType.UNKNOWN
    description: str = ""
    location: str | None = None
    declared_zones: list[VehicleZone] = Field(default_factory=list)
    estimated_amount: float | None = None
    reported_by: str = "policyholder"
    policy: CanonicalPolicy
    attachments: list[CanonicalAttachment] = Field(default_factory=list)
    missing_required_kinds: list[str] = Field(default_factory=list)
    intake_errors: list[ErrorState] = Field(default_factory=list)
    intake_notes: list[str] = Field(default_factory=list)


class EvidenceItem(BaseModel):
    """Single structured, citable evidence record."""

    model_config = ConfigDict(extra="forbid")

    evidence_id: str = Field(pattern=EVIDENCE_ID_PATTERN)
    source_type: Literal["form", "image", "pdf", "audio", "contract"]
    source_ref: str | None = None
    claim: str = Field(min_length=1)
    confidence: float = Field(ge=0.0, le=1.0)
    attributes: dict[str, Any] = Field(default_factory=dict)


class FraudSection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: float = Field(ge=0.0, le=1.0)
    signals: list[str] = Field(default_factory=list)


class ConsistencySection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    status: Literal["consistent", "ambiguous", "inconsistent"]
    issues: list[str] = Field(default_factory=list)


class EvidenceStore(BaseModel):
    """Typed boundary shared between modal specialists and blind downstream reasoners."""

    model_config = ConfigDict(extra="forbid")

    claim_id: str
    insurer_id: str
    domain: Literal["auto"] = "auto"
    currency: str = "MAD"
    evidences: list[EvidenceItem] = Field(default_factory=list)
    fraud: FraudSection = Field(default_factory=lambda: FraudSection(score=0.0, signals=[]))
    consistency: ConsistencySection = Field(
        default_factory=lambda: ConsistencySection(status="consistent", issues=[])
    )

    def to_schema_dict(self) -> dict[str, Any]:
        return self.model_dump(exclude_none=True)


class FraudSignalDetail(BaseModel):
    signal_id: str
    description: str
    weight: float = Field(ge=0.0, le=1.0)
    confidence: float = Field(ge=0.0, le=1.0)
    contribution: float = Field(ge=0.0, le=1.0)
    evidence_ids: list[str] = Field(default_factory=list)


class DecisionOutput(BaseModel):
    """Decision record: what was decided, why, and which evidence/clauses support it."""

    claim_id: str
    insurer_id: str
    currency: str = "MAD"
    decision: Literal["covered", "not_covered", "undetermined"]
    coverage_decision: Literal["covered", "not_covered", "undetermined"]
    route: Literal["automatic", "human_review", "fraud_review"]
    fraud_risk: Literal["low", "medium", "high", "unknown"]
    fraud_score: float = Field(ge=0.0, le=1.0)
    fraud_signals: list[str] = Field(default_factory=list)
    fraud_signal_details: list[FraudSignalDetail] = Field(default_factory=list)
    eligible_amount: float = Field(default=0.0, ge=0.0)
    citations: list[str] = Field(default_factory=list)
    evidence_ids: list[str] = Field(default_factory=list)
    clause_citations: list[str] = Field(default_factory=list)
    confidence: float = Field(ge=0.0, le=1.0)
    needs_human_review: bool
    error_states: list[ErrorState] = Field(default_factory=list)
    explanation: str


class TraceStep(BaseModel):
    step_name: str
    duration_ms: float
    status: Literal["ok", "degraded", "error"] = "ok"
    error_states: list[ErrorState] = Field(default_factory=list)
    produced_evidence_ids: list[str] = Field(default_factory=list)
    notes: list[str] = Field(default_factory=list)


class PipelineResult(BaseModel):
    evidence_store: EvidenceStore
    decision: DecisionOutput
    letter_markdown: str
    trace: list[TraceStep]
    total_duration_ms: float
    citation_preconditions_met: bool = True
    regenerations: int = 0
