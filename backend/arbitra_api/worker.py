"""Standalone claim queue worker.

Run alongside the API when ``ARBITRA_REDIS_URL`` is configured::

    ARBITRA_REDIS_URL=redis://localhost:6379/0 python -m arbitra_api.worker
"""

from __future__ import annotations

import logging
import signal
import sys

from arbitra.packs.models import discover_packs
from arbitra_api.config import Settings, get_settings
from arbitra_api.db import Base, make_engine, make_session_factory
from arbitra_api.processing import Processor, recover_interrupted_claims
from arbitra_api.queue import RedisQueue
from arbitra_api.storage import LocalStorage, S3Storage, Storage

log = logging.getLogger("arbitra.worker")


def run_once(queue: RedisQueue, processor: Processor, *, timeout: int = 2) -> str | None:
    """Pop and process a single claim id, returning it if one was processed."""
    claim_id = queue.pop(timeout=timeout)
    if claim_id is None:
        return None
    log.info("processing claim %s", claim_id)
    processor(claim_id)
    return claim_id


def serve(settings: Settings | None = None) -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    settings = settings or get_settings()
    if not settings.redis_url:
        log.error("ARBITRA_REDIS_URL must be set to run the distributed worker")
        sys.exit(2)

    engine = make_engine(settings.database_url)
    if settings.auto_create_schema:
        Base.metadata.create_all(engine)
    session_factory = make_session_factory(engine)
    packs = discover_packs(settings.packs_dir)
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
    processor = Processor(
        session_factory,
        packs,
        storage,
        allow_local_webhooks=settings.allow_local_webhooks,
    )
    queue = RedisQueue(settings.redis_url, queue_key=settings.redis_queue_key)

    recovered = recover_interrupted_claims(session_factory)
    if recovered:
        log.warning("recovered %d interrupted claim(s) on worker startup", recovered)

    stopping = False

    def _stop(signum: int, _frame: object) -> None:
        nonlocal stopping
        log.info("received signal %s; finishing current claim before exit", signum)
        stopping = True

    signal.signal(signal.SIGINT, _stop)
    signal.signal(signal.SIGTERM, _stop)

    log.info("arbitra worker listening on %s (packs=%s)", settings.redis_queue_key, sorted(packs))
    try:
        while not stopping:
            run_once(queue, processor, timeout=2)
    finally:
        engine.dispose()
        log.info("arbitra worker stopped cleanly")


if __name__ == "__main__":
    serve()
