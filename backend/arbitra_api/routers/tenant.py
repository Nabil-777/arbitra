from __future__ import annotations

import json
import secrets
from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from arbitra.packs.models import PolicyPack, load_regulatory
from arbitra.pipeline import MODELS_DIR
from arbitra_api.db import ApiKey, AuditEvent, Claim, Policy, Webhook, utcnow
from arbitra_api.deps import get_pack, get_principal, get_session, require
from arbitra_api.schemas import (
    AnalyticsOut,
    ApiKeyCreatedOut,
    ApiKeyIn,
    ApiKeyOut,
    AuditEventOut,
    AuditPage,
    MeOut,
    PackOut,
    PolicyBatchOut,
    PolicyIn,
    PolicyOut,
    WebhookCreatedOut,
    WebhookIn,
    WebhookOut,
)
from arbitra_api.security import Principal, Scope, issue_key
from arbitra_api.webhooks import validate_webhook_url

router = APIRouter(prefix="/v1", tags=["tenant"])


def _load_model_metrics() -> dict[str, Any] | None:
    path = MODELS_DIR / "vehide_metrics.json"
    if not path.is_file():
        return None
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
        return data if isinstance(data, dict) else None
    except Exception:
        return None


@router.get("/me", response_model=MeOut, summary="Who am I (tenant and key scopes)")
def me(principal: Principal = Depends(get_principal)) -> MeOut:
    return MeOut(
        tenant_id=principal.tenant.id,
        tenant_name=principal.tenant.name,
        kind=principal.kind,
        name=principal.name,
        display_name=principal.display_name,
        scopes=sorted(principal.scopes),
    )


@router.get("/pack", response_model=PackOut, summary="The policy pack this tenant's decisions follow")
def pack_info(request: Request, pack: PolicyPack = Depends(get_pack)) -> PackOut:
    regulatory = load_regulatory(pack.regulatory, request.app.state.settings.packs_dir)
    return PackOut(
        insurer_id=pack.insurer.id,
        name=pack.insurer.name,
        country=pack.insurer.country,
        currency=pack.currency,
        coverage_labels={k: v.value for k, v in pack.coverage_labels.items()},
        clauses={k.value: v for k, v in pack.clauses.items()},
        exclusions={k.value: v for k, v in pack.exclusions.items()},
        required_documents={k.value: [d.value for d in v] for k, v in pack.required_documents.items()},
        thresholds=pack.thresholds.model_dump(),
        regulatory=regulatory,
    )


@router.get("/policies", response_model=list[PolicyOut], summary="List insured policies for this tenant")
def list_policies(
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> list[PolicyOut]:
    rows = session.scalars(
        select(Policy).where(Policy.tenant_id == principal.tenant.id).order_by(Policy.policy_id)
    )
    out: list[PolicyOut] = []
    for row in rows:
        d = row.data or {}
        out.append(
            PolicyOut(
                policy_id=row.policy_id,
                product=str(d.get("product", "auto")),
                effective_from=str(d.get("effective_from", "")),
                effective_to=str(d.get("effective_to", "")),
                coverage=list(d.get("coverage", [])),
                deductible=float(d.get("deductible", 0.0)),
            )
        )
    return out


@router.put("/policies", response_model=PolicyBatchOut, summary="Create or update policies in bulk")
def upsert_policies(
    policies: list[PolicyIn],
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    pack: PolicyPack = Depends(get_pack),
    session: Session = Depends(get_session),
) -> PolicyBatchOut:
    if not policies or len(policies) > 1000:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "send between 1 and 1000 policies")
    errors = []
    for i, p in enumerate(policies):
        if p.effective_to < p.effective_from:
            errors.append({"index": i, "policy_id": p.policy_id, "error": "effective_to before effective_from"})
        unknown = [label for label in p.coverage if not pack.normalize_coverages([label])]
        if unknown:
            errors.append({"index": i, "policy_id": p.policy_id, "error": f"unknown coverage labels: {unknown}"})
    if len({p.policy_id for p in policies}) != len(policies):
        errors.append({"error": "duplicate policy_id in batch"})
    if errors:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, errors)

    tenant_id = principal.tenant.id
    existing = {
        row.policy_id: row
        for row in session.scalars(
            select(Policy).where(Policy.tenant_id == tenant_id, Policy.policy_id.in_([p.policy_id for p in policies]))
        )
    }
    created = updated = 0
    for p in policies:
        data = p.model_dump(mode="json", exclude={"policy_id"})
        if p.policy_id in existing:
            existing[p.policy_id].data = data
            updated += 1
        else:
            session.add(Policy(tenant_id=tenant_id, policy_id=p.policy_id, data=data))
            created += 1
    session.add(
        AuditEvent(
            tenant_id=tenant_id,
            actor=principal.actor,
            action="policies.upserted",
            detail={"created": created, "updated": updated},
        )
    )
    session.commit()
    return PolicyBatchOut(created=created, updated=updated)


# ---- Analytics & Model Evaluation ----------------------------------------------------


@router.get("/analytics", response_model=AnalyticsOut, summary="Operational & ML evaluation metrics for this tenant")
def analytics(
    request: Request,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    pack: PolicyPack = Depends(get_pack),
    session: Session = Depends(get_session),
) -> AnalyticsOut:
    claims = list(session.scalars(select(Claim).where(Claim.tenant_id == principal.tenant.id)))
    routes = {"automatic": 0, "human_review": 0, "fraud_review": 0}
    decisions = {"covered": 0, "not_covered": 0, "undetermined": 0}
    decided_count = reviewed_count = in_progress_count = failed_count = 0
    fraud_scores: list[float] = []
    durations: list[float] = []
    step_totals: dict[str, list[float]] = {}
    total_eligible = 0.0
    total_approved = 0.0
    agreed = 0
    compared = 0
    overrides = 0

    for c in claims:
        if c.status == "decided":
            decided_count += 1
        elif c.status == "reviewed":
            reviewed_count += 1
        elif c.status in {"queued", "processing"}:
            in_progress_count += 1
        elif c.status == "failed":
            failed_count += 1

        if c.route in routes:
            routes[c.route] += 1
        if c.decision in decisions:
            decisions[c.decision] += 1
        if c.fraud_score is not None:
            fraud_scores.append(float(c.fraud_score))
        if c.decision == "covered" and c.eligible_amount is not None:
            total_eligible += float(c.eligible_amount)

        if c.result:
            dur = c.result.get("total_duration_ms")
            if isinstance(dur, (int, float)):
                durations.append(float(dur))
            for step in c.result.get("trace") or []:
                name = step.get("step_name")
                ms = step.get("duration_ms")
                if isinstance(name, str) and isinstance(ms, (int, float)):
                    step_totals.setdefault(name, []).append(float(ms))

        if c.reviews:
            last = c.reviews[-1]
            if last.final_decision == "covered" and last.final_amount is not None:
                total_approved += float(last.final_amount)
            if c.decision in {"covered", "not_covered"}:
                compared += 1
                if last.final_decision == c.decision:
                    agreed += 1
                elif c.route == "automatic":
                    overrides += 1

    processed = decided_count + reviewed_count
    automation_rate = round(routes["automatic"] / processed, 4) if processed else 0.0
    fraud_flag_rate = round(routes["fraud_review"] / processed, 4) if processed else 0.0
    avg_fraud = round(sum(fraud_scores) / len(fraud_scores), 4) if fraud_scores else None
    avg_dur = round(sum(durations) / len(durations), 2) if durations else None
    agreement = round(agreed / compared, 4) if compared else None
    step_latencies = {k: round(sum(v) / len(v), 2) for k, v in step_totals.items()}
    regulatory = load_regulatory(pack.regulatory, request.app.state.settings.packs_dir)

    return AnalyticsOut(
        total_claims=len(claims),
        decided_claims=decided_count,
        reviewed_claims=reviewed_count,
        in_progress_claims=in_progress_count,
        failed_claims=failed_count,
        routes=routes,
        decisions=decisions,
        automation_rate=automation_rate,
        fraud_flag_rate=fraud_flag_rate,
        avg_fraud_score=avg_fraud,
        avg_duration_ms=avg_dur,
        total_eligible_amount=round(total_eligible, 2),
        total_approved_amount=round(total_approved, 2),
        currency=pack.currency,
        human_agreement_rate=agreement,
        overrides_count=overrides,
        step_latencies=step_latencies,
        model_metrics=_load_model_metrics(),
        regulatory=regulatory,
    )


# ---- Audit Trail ---------------------------------------------------------------------


_ADMIN_AUDIT_ACTIONS = (
    "api_key.created",
    "api_key.revoked",
    "webhook.created",
    "webhook.deleted",
    "policies.upserted",
)


@router.get("/audit", response_model=AuditPage, summary="Append-only audit trail for this tenant")
def list_audit(
    action: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 30,
    offset: Annotated[int, Query(ge=0)] = 0,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> AuditPage:
    filters = [AuditEvent.tenant_id == principal.tenant.id]
    if Scope.POLICIES_WRITE.value not in principal.scopes:
        filters.append(AuditEvent.action.notin_(_ADMIN_AUDIT_ACTIONS))
    if action:
        filters.append(AuditEvent.action == action)
    total = session.scalar(select(func.count()).select_from(AuditEvent).where(*filters)) or 0
    rows = session.scalars(
        select(AuditEvent).where(*filters).order_by(AuditEvent.id.desc()).limit(limit).offset(offset)
    )
    items = [
        AuditEventOut(
            id=r.id,
            actor=r.actor,
            action=r.action,
            claim_id=r.claim_id,
            detail=r.detail or {},
            created_at=r.created_at,
        )
        for r in rows
    ]
    return AuditPage(items=items, total=total, limit=limit, offset=offset)


# ---- Admin: API Keys -----------------------------------------------------------------


def _key_out(key: ApiKey) -> ApiKeyOut:
    return ApiKeyOut(
        id=key.id,
        name=key.name,
        prefix=key.prefix,
        scopes=list(key.scopes),
        revoked_at=key.revoked_at,
        last_used_at=key.last_used_at,
        created_at=key.created_at,
    )


@router.get("/keys", response_model=list[ApiKeyOut], summary="List API keys for this tenant")
def list_api_keys(
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> list[ApiKeyOut]:
    rows = session.scalars(
        select(ApiKey).where(ApiKey.tenant_id == principal.tenant.id).order_by(ApiKey.created_at.desc())
    )
    return [_key_out(k) for k in rows]


@router.post("/keys", status_code=status.HTTP_201_CREATED, response_model=ApiKeyCreatedOut, summary="Create an API key")
def create_api_key(
    body: ApiKeyIn,
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> ApiKeyCreatedOut:
    try:
        key, token = issue_key(session, principal.tenant, body.name, body.scopes)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    session.add(
        AuditEvent(
            tenant_id=principal.tenant.id,
            actor=principal.actor,
            action="api_key.created",
            detail={"key_id": key.id, "name": key.name, "scopes": key.scopes},
        )
    )
    session.commit()
    session.refresh(key)
    return ApiKeyCreatedOut(**_key_out(key).model_dump(), token=token)


@router.delete("/keys/{key_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Revoke an API key")
def revoke_api_key(
    key_id: str,
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> Response:
    key = session.get(ApiKey, key_id)
    if key is None or key.tenant_id != principal.tenant.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "API key not found")
    if key.revoked_at is None:
        key.revoked_at = utcnow()
        session.add(
            AuditEvent(
                tenant_id=principal.tenant.id,
                actor=principal.actor,
                action="api_key.revoked",
                detail={"key_id": key.id, "name": key.name},
            )
        )
        session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---- Admin: Signed Webhooks ----------------------------------------------------------


def _webhook_out(hook: Webhook) -> WebhookOut:
    return WebhookOut(
        id=hook.id,
        url=hook.url,
        events=list(hook.events or []),
        active=hook.active,
        last_status=hook.last_status,
        last_triggered_at=hook.last_triggered_at,
        created_at=hook.created_at,
    )


@router.get("/webhooks", response_model=list[WebhookOut], summary="List outbound webhooks")
def list_webhooks(
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> list[WebhookOut]:
    rows = session.scalars(
        select(Webhook).where(Webhook.tenant_id == principal.tenant.id).order_by(Webhook.created_at.desc())
    )
    return [_webhook_out(h) for h in rows]


@router.post("/webhooks", status_code=status.HTTP_201_CREATED, response_model=WebhookCreatedOut, summary="Create a signed webhook")
def create_webhook(
    body: WebhookIn,
    request: Request,
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> WebhookCreatedOut:
    try:
        clean_url = validate_webhook_url(body.url, allow_local=request.app.state.settings.allow_local_webhooks)
    except ValueError as exc:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc)) from exc
    secret = f"whsec_{secrets.token_urlsafe(32)}"
    hook = Webhook(
        tenant_id=principal.tenant.id,
        url=clean_url,
        events=sorted(set(body.events)),
        secret=secret,
    )
    session.add(hook)
    session.flush()
    session.add(
        AuditEvent(
            tenant_id=principal.tenant.id,
            actor=principal.actor,
            action="webhook.created",
            detail={"webhook_id": hook.id, "url": clean_url, "events": hook.events},
        )
    )
    session.commit()
    session.refresh(hook)
    return WebhookCreatedOut(**_webhook_out(hook).model_dump(), secret=secret)


@router.delete("/webhooks/{webhook_id}", status_code=status.HTTP_204_NO_CONTENT, summary="Delete a webhook")
def delete_webhook(
    webhook_id: str,
    principal: Principal = Depends(require(Scope.POLICIES_WRITE)),
    session: Session = Depends(get_session),
) -> Response:
    hook = session.get(Webhook, webhook_id)
    if hook is None or hook.tenant_id != principal.tenant.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "webhook not found")
    session.add(
        AuditEvent(
            tenant_id=principal.tenant.id,
            actor=principal.actor,
            action="webhook.deleted",
            detail={"webhook_id": hook.id, "url": hook.url},
        )
    )
    session.delete(hook)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
