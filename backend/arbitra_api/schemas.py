"""Public API contracts (v1). Internal pipeline types never leak unfiltered."""

from __future__ import annotations

from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field

Decision = Literal["covered", "not_covered", "undetermined"]
Route = Literal["automatic", "human_review", "fraud_review"]
Status = Literal["queued", "processing", "decided", "failed", "reviewed"]


class IncidentIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    date: date
    type: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=4000)
    location: str | None = Field(default=None, max_length=300)


class ClaimIn(BaseModel):
    """The JSON part of ``POST /v1/claims`` (multipart field ``claim``)."""

    model_config = ConfigDict(extra="forbid")

    external_ref: str = Field(min_length=1, max_length=100, pattern=r"^[A-Za-z0-9._/-]+$")
    policy_id: str = Field(min_length=1, max_length=100)
    incident: IncidentIn
    estimated_amount: float | None = Field(default=None, gt=0)
    declared_at: datetime | None = None
    reported_by: str = Field(default="policyholder", max_length=50)

    def to_pipeline_payload(self, attachments: list[str]) -> dict[str, Any]:
        payload: dict[str, Any] = {
            "claim_id": self.external_ref,
            "policy_id": self.policy_id,
            "declared_at": self.declared_at.isoformat() if self.declared_at else None,
            "reported_by": self.reported_by,
            "incident": self.incident.model_dump(mode="json", exclude_none=True),
            "attachments": attachments,
        }
        if self.estimated_amount is not None:
            payload["estimated_amount"] = self.estimated_amount
        return payload


class FileOut(BaseModel):
    id: str
    original_name: str
    # Name the evidence store refers to (``source_ref``); safe: generated server-side.
    stored_name: str
    content_type: str | None
    size_bytes: int
    sha256: str


class ReviewIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Required for API-key callers; portal users are identified by their token instead.
    reviewer: str | None = Field(default=None, min_length=1, max_length=200)
    final_decision: Literal["covered", "not_covered"]
    final_amount: float | None = Field(default=None, ge=0)
    comment: str = Field(min_length=3, max_length=4000)


class ReviewOut(BaseModel):
    reviewer: str
    final_decision: str
    final_amount: float | None
    comment: str
    created_at: datetime


class DecisionOut(BaseModel):
    decision: Decision
    route: Route
    fraud_risk: str
    fraud_score: float
    fraud_signals: list[str]
    eligible_amount: float
    currency: str
    clause_citations: list[str]
    citations: list[str]
    confidence: float
    needs_human_review: bool
    explanation: str


class ClaimSummary(BaseModel):
    id: str
    external_ref: str
    status: Status
    decision: Decision | None
    route: Route | None
    fraud_score: float | None
    eligible_amount: float | None
    currency: str | None
    created_at: datetime
    decided_at: datetime | None


class ClaimOut(ClaimSummary):
    policy_id: str
    files: list[FileOut]
    result: DecisionOut | None = None
    reviews: list[ReviewOut] = Field(default_factory=list)
    error: str | None = None


class QueueStats(BaseModel):
    fraud_review: int
    human_review: int
    automatic: int
    reviewed: int
    in_progress: int
    failed: int


class ClaimPage(BaseModel):
    items: list[ClaimSummary]
    total: int
    limit: int
    offset: int


class EvidenceOut(BaseModel):
    evidence_store: dict[str, Any]
    trace: list[dict[str, Any]]


class PolicyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    policy_id: str = Field(min_length=1, max_length=100)
    product: str = Field(default="auto", max_length=100)
    effective_from: date
    effective_to: date
    coverage: list[str] = Field(min_length=1)
    deductible: float = Field(default=0.0, ge=0)


class PolicyBatchOut(BaseModel):
    created: int
    updated: int


class PackOut(BaseModel):
    insurer_id: str
    name: str
    country: str
    currency: str
    coverage_labels: dict[str, str]
    clauses: dict[str, str]
    exclusions: dict[str, str]
    required_documents: dict[str, list[str]]
    thresholds: dict[str, float]
    regulatory: dict[str, Any] | None = None


class MeOut(BaseModel):
    tenant_id: str
    tenant_name: str
    kind: Literal["api_key", "user"]
    name: str
    display_name: str | None = None
    scopes: list[str]


class PolicyOut(BaseModel):
    policy_id: str
    product: str
    effective_from: str
    effective_to: str
    coverage: list[str]
    deductible: float


class AnalyticsOut(BaseModel):
    total_claims: int
    decided_claims: int
    reviewed_claims: int
    in_progress_claims: int
    failed_claims: int
    routes: dict[str, int]
    decisions: dict[str, int]
    automation_rate: float
    fraud_flag_rate: float
    avg_fraud_score: float | None
    avg_duration_ms: float | None
    total_eligible_amount: float
    total_approved_amount: float
    currency: str
    human_agreement_rate: float | None
    overrides_count: int
    step_latencies: dict[str, float]
    model_metrics: dict[str, Any] | None = None
    regulatory: dict[str, Any] | None = None


class AuditEventOut(BaseModel):
    id: int
    actor: str
    action: str
    claim_id: str | None
    detail: dict[str, Any]
    created_at: datetime


class AuditPage(BaseModel):
    items: list[AuditEventOut]
    total: int
    limit: int
    offset: int


class ApiKeyIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: str = Field(min_length=1, max_length=100)
    scopes: list[str] | None = None


class ApiKeyOut(BaseModel):
    id: str
    name: str
    prefix: str
    scopes: list[str]
    revoked_at: datetime | None
    last_used_at: datetime | None
    created_at: datetime


class ApiKeyCreatedOut(ApiKeyOut):
    token: str


class WebhookIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    url: str = Field(min_length=8, max_length=500)
    events: list[Literal["claim.decided", "claim.reviewed", "claim.failed"]] = Field(min_length=1)


class WebhookOut(BaseModel):
    id: str
    url: str
    events: list[str]
    active: bool
    last_status: int | None
    last_triggered_at: datetime | None
    created_at: datetime


class WebhookCreatedOut(WebhookOut):
    secret: str
