from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from arbitra.packs.models import PolicyPack
from arbitra_api.db import AuditEvent, Policy
from arbitra_api.deps import get_pack, get_principal, get_session, require
from arbitra_api.schemas import MeOut, PackOut, PolicyBatchOut, PolicyIn
from arbitra_api.security import Principal, Scope

router = APIRouter(prefix="/v1", tags=["tenant"])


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
def pack_info(pack: PolicyPack = Depends(get_pack)) -> PackOut:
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
    )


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
