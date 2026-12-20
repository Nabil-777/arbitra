"""Arbitra SaaS API.

    uvicorn arbitra_api.main:app --reload
"""

from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from arbitra.packs.models import PolicyPack, discover_packs
from arbitra.pipeline import PipelineOptions
from arbitra_api.config import Settings, get_settings
from arbitra_api.db import Base, make_engine, make_session_factory
from arbitra_api.oidc import OidcVerifier
from arbitra_api.processing import Processor, recover_interrupted_claims
from arbitra_api.queue import ClaimQueue, InProcessQueue, RedisQueue
from arbitra_api.routers import claims, tenant
from arbitra_api.storage import LocalStorage, S3Storage, Storage

log = logging.getLogger("arbitra.api")


def create_app(
    settings: Settings | None = None,
    *,
    packs: dict[str, PolicyPack] | None = None,
    pipeline_options: PipelineOptions | None = None,
    oidc: OidcVerifier | None = None,
) -> FastAPI:
    settings = settings or get_settings()
    engine = make_engine(settings.database_url)
    # Dev convenience; set ARBITRA_AUTO_CREATE_SCHEMA=0 in production to run strictly via Alembic.
    if settings.auto_create_schema:
        Base.metadata.create_all(engine)
    session_factory = make_session_factory(engine)
    loaded_packs = packs if packs is not None else discover_packs(settings.packs_dir)
    storage: Storage = (
        S3Storage(
            settings.storage_dir,
            settings.max_file_bytes,
            bucket=settings.s3_bucket,
            prefix=settings.s3_prefix,
            endpoint_url=settings.s3_endpoint_url,
            region_name=settings.s3_region,
        )
        if settings.s3_bucket
        else LocalStorage(settings.storage_dir, settings.max_file_bytes)
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        recovered = recover_interrupted_claims(session_factory)
        if recovered:
            log.warning("recovered %d claim(s) interrupted during previous shutdown", recovered)
        log.info("loaded %d policy pack(s): %s", len(loaded_packs), ", ".join(sorted(loaded_packs)))
        yield
        engine.dispose()

    app = FastAPI(
        title="Arbitra API",
        version="0.1.0",
        summary="Explainable, multi-insurer claim decisions",
        lifespan=lifespan,
    )
    app.state.settings = settings
    app.state.session_factory = session_factory
    app.state.packs = loaded_packs
    app.state.storage = storage
    processor = Processor(
        session_factory,
        loaded_packs,
        storage,
        pipeline_options,
        allow_local_webhooks=settings.allow_local_webhooks,
    )
    queue: ClaimQueue = (
        RedisQueue(settings.redis_url, queue_key=settings.redis_queue_key)
        if settings.redis_url
        else InProcessQueue(processor)
    )
    app.state.processor = processor
    app.state.queue = queue
    app.state.oidc = oidc or (
        OidcVerifier(settings.oidc_issuer, settings.oidc_audience, settings.oidc_jwks_url)
        if settings.oidc_issuer
        else None
    )

    @app.get("/healthz", tags=["ops"])
    def healthz() -> dict[str, object]:
        return {"status": "ok", "packs": sorted(loaded_packs)}

    app.include_router(claims.router)
    app.include_router(tenant.router)
    return app


def __getattr__(name: str):
    # Lazy ``app`` so importing this module (e.g. in tests) has no side effects.
    if name == "app":
        return create_app()
    raise AttributeError(name)
