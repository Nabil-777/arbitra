"""Runtime settings, read once from the environment (12-factor)."""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

_BACKEND = Path(__file__).resolve().parent.parent


def _env_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    return int(raw) if raw else default


@dataclass(frozen=True)
class Settings:
    database_url: str = field(default_factory=lambda: os.getenv("ARBITRA_DATABASE_URL", "sqlite:///./arbitra.db"))
    storage_dir: Path = field(
        default_factory=lambda: Path(os.getenv("ARBITRA_STORAGE_DIR", str(_BACKEND / "var" / "storage")))
    )
    packs_dir: Path = field(
        default_factory=lambda: Path(os.getenv("ARBITRA_PACKS_DIR", str(_BACKEND.parent / "packs" / "insurers")))
    )
    max_files_per_claim: int = field(default_factory=lambda: _env_int("ARBITRA_MAX_FILES", 10))
    max_file_bytes: int = field(default_factory=lambda: _env_int("ARBITRA_MAX_FILE_BYTES", 15 * 1024 * 1024))
    max_page_size: int = 100
    # OIDC (Keycloak) for portal users; disabled when issuer is unset.
    oidc_issuer: str | None = field(default_factory=lambda: os.getenv("ARBITRA_OIDC_ISSUER") or None)
    oidc_audience: str = field(default_factory=lambda: os.getenv("ARBITRA_OIDC_AUDIENCE", "arbitra-api"))
    # Where the API fetches signing keys, if not reachable at the issuer URL (e.g. inside Docker).
    oidc_jwks_url: str | None = field(default_factory=lambda: os.getenv("ARBITRA_OIDC_JWKS_URL") or None)


    # Optional S3 / MinIO object storage (falls back to LocalStorage when unset).
    s3_bucket: str | None = field(default_factory=lambda: os.getenv("ARBITRA_S3_BUCKET") or None)
    s3_endpoint_url: str | None = field(default_factory=lambda: os.getenv("ARBITRA_S3_ENDPOINT_URL") or None)
    s3_region: str | None = field(default_factory=lambda: os.getenv("ARBITRA_S3_REGION") or None)
    s3_prefix: str = field(default_factory=lambda: os.getenv("ARBITRA_S3_PREFIX", "claims"))
    allow_local_webhooks: bool = field(default_factory=lambda: os.getenv("ARBITRA_ALLOW_LOCAL_WEBHOOKS") == "1")
    # Optional Redis queue for distributed worker mode (falls back to FastAPI BackgroundTasks).
    redis_url: str | None = field(default_factory=lambda: os.getenv("ARBITRA_REDIS_URL") or None)
    redis_queue_key: str = field(default_factory=lambda: os.getenv("ARBITRA_REDIS_QUEUE_KEY", "arbitra:claims:queue"))
    # Set ARBITRA_AUTO_CREATE_SCHEMA=0 in production to manage schema strictly via Alembic.
    auto_create_schema: bool = field(default_factory=lambda: os.getenv("ARBITRA_AUTO_CREATE_SCHEMA", "1") != "0")


def get_settings() -> Settings:
    return Settings()
