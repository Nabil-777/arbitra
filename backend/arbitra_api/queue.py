"""Claim processing queue abstraction: in-process FastAPI BackgroundTasks or durable Redis worker."""

from __future__ import annotations

from typing import Any, Callable, Protocol

from fastapi import BackgroundTasks


class ClaimQueue(Protocol):
    def enqueue(self, claim_id: str, background: BackgroundTasks | None = None) -> None: ...


class InProcessQueue:
    """Default dev/single-container queue using FastAPI BackgroundTasks."""

    def __init__(self, processor: Callable[[str], None]) -> None:
        self.processor = processor

    def enqueue(self, claim_id: str, background: BackgroundTasks | None = None) -> None:
        if background is not None:
            background.add_task(self.processor, claim_id)
        else:
            self.processor(claim_id)


class RedisQueue:
    """Durable Redis list queue (``RPUSH`` / ``BLPOP``) for dedicated worker processes.

    Requires ``pip install -e ".[worker]"`` (redis-py).
    """

    def __init__(
        self,
        redis_url: str,
        *,
        queue_key: str = "arbitra:claims:queue",
        client: Any | None = None,
    ) -> None:
        self.redis_url = redis_url
        self.queue_key = queue_key
        if client is not None:
            self._redis = client
        else:
            import redis  # type: ignore[import-not-found]

            self._redis = redis.Redis.from_url(redis_url, decode_responses=True)

    def enqueue(self, claim_id: str, background: BackgroundTasks | None = None) -> None:
        self._redis.rpush(self.queue_key, claim_id)

    def pop(self, timeout: int = 5) -> str | None:
        item = self._redis.blpop(self.queue_key, timeout=timeout)
        if not item:
            return None
        _, claim_id = item
        return claim_id.decode("utf-8") if isinstance(claim_id, bytes) else str(claim_id)

    def length(self) -> int:
        return int(self._redis.llen(self.queue_key))
