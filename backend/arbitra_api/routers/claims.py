from __future__ import annotations

import json
from typing import Annotated

from fastapi import (
    APIRouter,
    BackgroundTasks,
    Depends,
    File,
    Form,
    Header,
    HTTPException,
    Query,
    Request,
    Response,
    UploadFile,
    status,
)
from fastapi.responses import FileResponse, PlainTextResponse
from pydantic import ValidationError
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from arbitra.agents.image_agent import render_yolo_overlay_png
from arbitra.pipeline import VisionConfig
from arbitra_api.db import AuditEvent, Claim, ClaimFile, ImageFingerprint, Review
from arbitra_api.deps import get_session, require
from arbitra_api.webhooks import dispatch_event
from arbitra_api.schemas import (
    ClaimIn,
    ClaimOut,
    ClaimPage,
    ClaimSummary,
    DecisionOut,
    EvidenceOut,
    FileOut,
    QueueStats,
    ReviewIn,
    ReviewOut,
)
from arbitra_api.security import Principal, Scope
from arbitra_api.storage import UploadRejected

router = APIRouter(prefix="/v1/claims", tags=["claims"])


# ---- helpers -------------------------------------------------------------------------


def _owned_claim(session: Session, principal: Principal, claim_id: str) -> Claim:
    claim = session.get(Claim, claim_id)
    # Same 404 for "absent" and "another tenant's": never confirm foreign ids exist.
    if claim is None or claim.tenant_id != principal.tenant.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "claim not found")
    return claim


def _summary(claim: Claim) -> ClaimSummary:
    return ClaimSummary(
        id=claim.id,
        external_ref=claim.external_ref,
        status=claim.status,  # type: ignore[arg-type]
        decision=claim.decision,  # type: ignore[arg-type]
        route=claim.route,  # type: ignore[arg-type]
        fraud_score=claim.fraud_score,
        eligible_amount=claim.eligible_amount,
        currency=claim.currency,
        created_at=claim.created_at,
        decided_at=claim.decided_at,
    )


def _detail(claim: Claim) -> ClaimOut:
    result = None
    if claim.result:
        d = claim.result["decision"]
        result = DecisionOut(**{k: d[k] for k in DecisionOut.model_fields})
    return ClaimOut(
        **_summary(claim).model_dump(),
        policy_id=claim.payload.get("policy_id", ""),
        files=[
            FileOut(
                id=f.id,
                original_name=f.original_name,
                stored_name=f.stored_name,
                content_type=f.content_type,
                size_bytes=f.size_bytes,
                sha256=f.sha256,
            )
            for f in claim.files
        ],
        result=result,
        reviews=[
            ReviewOut(
                reviewer=r.reviewer,
                final_decision=r.final_decision,
                final_amount=r.final_amount,
                comment=r.comment,
                created_at=r.created_at,
            )
            for r in claim.reviews
        ],
        error=claim.error,
    )


def _audit(session: Session, principal: Principal, action: str, claim_id: str | None, **detail) -> None:
    session.add(
        AuditEvent(tenant_id=principal.tenant.id, actor=principal.actor, action=action, claim_id=claim_id, detail=detail)
    )


# ---- endpoints -----------------------------------------------------------------------


@router.post(
    "",
    status_code=status.HTTP_202_ACCEPTED,
    response_model=ClaimOut,
    summary="Submit a claim with its attachments; it is decided asynchronously",
)
def submit_claim(
    request: Request,
    response: Response,
    background: BackgroundTasks,
    claim: Annotated[str, Form(description="ClaimIn as JSON")],
    files: Annotated[list[UploadFile], File(description="Photos, repair estimate, audio")] = [],  # noqa: B006
    idempotency_key: Annotated[str | None, Header(alias="Idempotency-Key", max_length=100)] = None,
    principal: Principal = Depends(require(Scope.CLAIMS_WRITE)),
    session: Session = Depends(get_session),
) -> ClaimOut:
    settings = request.app.state.settings
    storage = request.app.state.storage
    tenant_id = principal.tenant.id

    try:
        body = ClaimIn.model_validate(json.loads(claim))
    except (json.JSONDecodeError, ValidationError) as exc:
        detail = exc.errors(include_url=False) if isinstance(exc, ValidationError) else str(exc)
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, detail) from exc

    if idempotency_key:
        existing = session.scalar(
            select(Claim).where(Claim.tenant_id == tenant_id, Claim.idempotency_key == idempotency_key)
        )
        if existing is not None:
            if existing.external_ref != body.external_ref:
                raise HTTPException(status.HTTP_409_CONFLICT, "Idempotency-Key reused for a different claim")
            response.status_code = status.HTTP_200_OK
            return _detail(existing)

    if len(files) > settings.max_files_per_claim:
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE, f"at most {settings.max_files_per_claim} files per claim"
        )

    record = Claim(
        tenant_id=tenant_id,
        external_ref=body.external_ref,
        idempotency_key=idempotency_key,
        payload={},
        created_by_key_id=principal.key_id,
    )
    session.add(record)
    try:
        session.flush()
    except IntegrityError as exc:
        session.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, f"claim {body.external_ref!r} already exists") from exc

    stored_names: list[str] = []
    try:
        for index, upload in enumerate(files, start=1):
            saved = storage.save(tenant_id, record.id, index, upload.filename or "file", upload.file)
            stored_names.append(saved.stored_name)
            record.files.append(
                ClaimFile(
                    original_name=saved.original_name,
                    stored_name=saved.stored_name,
                    content_type=upload.content_type,
                    size_bytes=saved.size_bytes,
                    sha256=saved.sha256,
                )
            )
    except UploadRejected as exc:
        session.rollback()
        storage.delete_claim(tenant_id, record.id)
        too_big = "too large" in str(exc)
        raise HTTPException(
            status.HTTP_413_CONTENT_TOO_LARGE if too_big else status.HTTP_400_BAD_REQUEST, str(exc)
        ) from exc

    record.payload = body.to_pipeline_payload(stored_names)
    _audit(session, principal, "claim.submitted", record.id, files=len(stored_names))
    session.commit()

    request.app.state.queue.enqueue(record.id, background)
    response.headers["Location"] = f"/v1/claims/{record.id}"
    return _detail(record)


@router.get("", response_model=ClaimPage, summary="List claims (newest first)")
def list_claims(
    request: Request,
    status_: Annotated[str | None, Query(alias="status")] = None,
    route: str | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> ClaimPage:
    filters = [Claim.tenant_id == principal.tenant.id]
    if status_:
        filters.append(Claim.status == status_)
    if route:
        filters.append(Claim.route == route)
    total = session.scalar(select(func.count()).select_from(Claim).where(*filters)) or 0
    rows = session.scalars(
        select(Claim).where(*filters).order_by(Claim.created_at.desc(), Claim.id).limit(limit).offset(offset)
    )
    return ClaimPage(items=[_summary(c) for c in rows], total=total, limit=limit, offset=offset)


@router.get("/stats", response_model=QueueStats, summary="Counts per review queue")
def queue_stats(
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> QueueStats:
    rows = session.execute(
        select(Claim.status, Claim.route, func.count())
        .where(Claim.tenant_id == principal.tenant.id)
        .group_by(Claim.status, Claim.route)
    ).all()
    counts = {"fraud_review": 0, "human_review": 0, "automatic": 0, "reviewed": 0, "in_progress": 0, "failed": 0}
    for status_value, route, n in rows:
        if status_value == "decided" and route in counts:
            counts[route] += n
        elif status_value == "reviewed":
            counts["reviewed"] += n
        elif status_value in {"queued", "processing"}:
            counts["in_progress"] += n
        elif status_value == "failed":
            counts["failed"] += n
    return QueueStats(**counts)


_INLINE_TYPES = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}


@router.get("/{claim_id}/files/{file_id}", summary="Download one attachment")
def get_file(
    claim_id: str,
    file_id: str,
    request: Request,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> FileResponse:
    claim = _owned_claim(session, principal, claim_id)
    record = next((f for f in claim.files if f.id == file_id), None)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "file not found")
    path = (
        request.app.state.storage.ensure_local(claim.tenant_id, claim.id, [record.stored_name])
        / record.stored_name
    )
    if not path.is_file():
        raise HTTPException(status.HTTP_410_GONE, "file no longer stored")
    suffix = path.suffix.lower()
    # Never trust the uploader's content type; derive it from our own allow-list.
    media = _INLINE_TYPES.get(suffix) or ("application/pdf" if suffix == ".pdf" else "application/octet-stream")
    return FileResponse(
        path,
        media_type=media,
        filename=record.original_name,
        content_disposition_type="inline" if suffix in _INLINE_TYPES or suffix == ".pdf" else "attachment",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300"},
    )


@router.get("/{claim_id}/files/{file_id}/overlay", summary="Render YOLO segmentation overlay for an image")
def get_file_overlay(
    claim_id: str,
    file_id: str,
    request: Request,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> Response:
    claim = _owned_claim(session, principal, claim_id)
    record = next((f for f in claim.files if f.id == file_id), None)
    if record is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "file not found")
    path = (
        request.app.state.storage.ensure_local(claim.tenant_id, claim.id, [record.stored_name])
        / record.stored_name
    )
    if not path.is_file():
        raise HTTPException(status.HTTP_410_GONE, "file no longer stored")
    if path.suffix.lower() not in _INLINE_TYPES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "overlay only supported for raster images")
    vision = (request.app.state.processor.options.vision if request.app.state.processor.options else None) or VisionConfig()
    png_bytes, _ = render_yolo_overlay_png(
        path,
        vision.damage_weights,
        vehicle_gate_weights_path=vision.vehicle_gate_weights,
    )
    if not png_bytes:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "no vision overlay available")
    return Response(
        content=png_bytes,
        media_type="image/png",
        headers={"X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300"},
    )


@router.get("/{claim_id}", response_model=ClaimOut)
def get_claim(
    claim_id: str,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> ClaimOut:
    return _detail(_owned_claim(session, principal, claim_id))


@router.get("/{claim_id}/evidence", response_model=EvidenceOut, summary="Full EvidenceStore and pipeline trace")
def get_evidence(
    claim_id: str,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> EvidenceOut:
    claim = _owned_claim(session, principal, claim_id)
    if not claim.result:
        raise HTTPException(status.HTTP_409_CONFLICT, f"claim is {claim.status}, no evidence yet")
    return EvidenceOut(evidence_store=claim.result["evidence_store"], trace=claim.result["trace"])


@router.get("/{claim_id}/letter", response_class=PlainTextResponse, summary="Draft decision letter (Markdown)")
def get_letter(
    claim_id: str,
    principal: Principal = Depends(require(Scope.CLAIMS_READ)),
    session: Session = Depends(get_session),
) -> PlainTextResponse:
    claim = _owned_claim(session, principal, claim_id)
    if not claim.result:
        raise HTTPException(status.HTTP_409_CONFLICT, f"claim is {claim.status}, no letter yet")
    return PlainTextResponse(claim.result["letter_markdown"], media_type="text/markdown; charset=utf-8")


@router.post("/{claim_id}/review", response_model=ClaimOut, summary="Record a human's final decision")
def review_claim(
    claim_id: str,
    body: ReviewIn,
    request: Request,
    principal: Principal = Depends(require(Scope.REVIEWS_WRITE)),
    session: Session = Depends(get_session),
) -> ClaimOut:
    claim = _owned_claim(session, principal, claim_id)
    reviewer = principal.display_name or principal.name if principal.is_user else body.reviewer
    if not reviewer:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "reviewer is required for API-key callers")
    if claim.status not in {"decided", "reviewed"}:
        raise HTTPException(status.HTTP_409_CONFLICT, f"claim is {claim.status}; only decided claims can be reviewed")
    if body.final_decision == "covered" and body.final_amount is None:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_CONTENT, "final_amount is required when covered")
    overrides_engine = claim.route == "automatic"
    claim.reviews.append(
        Review(
            reviewer=reviewer,
            final_decision=body.final_decision,
            final_amount=body.final_amount if body.final_decision == "covered" else 0.0,
            comment=body.comment,
        )
    )
    claim.status = "reviewed"
    _audit(
        session,
        principal,
        "claim.reviewed",
        claim.id,
        reviewer=reviewer,
        final_decision=body.final_decision,
        engine_route=claim.route,
        overrides_automatic=overrides_engine,
    )
    session.commit()
    session.refresh(claim)
    dispatch_event(
        request.app.state.session_factory,
        claim.tenant_id,
        "claim.reviewed",
        {
            "claim_id": claim.id,
            "external_ref": claim.external_ref,
            "reviewer": reviewer,
            "final_decision": body.final_decision,
            "final_amount": body.final_amount if body.final_decision == "covered" else 0.0,
        },
        allow_local=request.app.state.settings.allow_local_webhooks,
    )
    return _detail(claim)


@router.post("/{claim_id}/reprocess", status_code=status.HTTP_202_ACCEPTED, response_model=ClaimOut)
def reprocess_claim(
    claim_id: str,
    request: Request,
    background: BackgroundTasks,
    principal: Principal = Depends(require(Scope.CLAIMS_WRITE)),
    session: Session = Depends(get_session),
) -> ClaimOut:
    claim = _owned_claim(session, principal, claim_id)
    if claim.status != "failed":
        raise HTTPException(status.HTTP_409_CONFLICT, "only failed claims can be reprocessed")
    claim.status = "queued"
    _audit(session, principal, "claim.reprocess", claim.id)
    session.commit()
    request.app.state.queue.enqueue(claim.id, background)
    return _detail(claim)


@router.delete(
    "/{claim_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Erase a claim, its files and fingerprints (data-subject erasure)",
)
def delete_claim(
    claim_id: str,
    request: Request,
    principal: Principal = Depends(require(Scope.CLAIMS_WRITE)),
    session: Session = Depends(get_session),
) -> Response:
    claim = _owned_claim(session, principal, claim_id)
    if claim.status == "processing":
        raise HTTPException(status.HTTP_409_CONFLICT, "claim is being processed; retry shortly")
    session.execute(delete(ImageFingerprint).where(ImageFingerprint.claim_id == claim.id))
    request.app.state.storage.delete_claim(claim.tenant_id, claim.id)
    # The audit row keeps no personal data: only that an erasure happened, and by whom.
    _audit(session, principal, "claim.erased", claim.id)
    session.delete(claim)
    session.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
