"""API keys: ``ak_<prefix>_<secret>``. The database only ever sees SHA-256(secret)."""

from __future__ import annotations

import hashlib
import hmac
import secrets
from dataclasses import dataclass
from enum import Enum

from sqlalchemy import select
from sqlalchemy.orm import Session

from arbitra_api.db import ApiKey, Tenant, utcnow


class Scope(str, Enum):
    CLAIMS_READ = "claims:read"
    CLAIMS_WRITE = "claims:write"
    REVIEWS_WRITE = "reviews:write"
    POLICIES_WRITE = "policies:write"


ALL_SCOPES = [s.value for s in Scope]


@dataclass(frozen=True)
class Principal:
    """Who is calling: an integration (API key) or a portal user (OIDC token)."""

    tenant: Tenant
    kind: str  # "api_key" | "user"
    name: str  # key name, or the user's username
    scopes: frozenset[str]
    key_id: str | None = None
    display_name: str | None = None

    @property
    def actor(self) -> str:
        return f"{self.kind}:{self.name}"

    @property
    def is_user(self) -> bool:
        return self.kind == "user"


def _hash(secret: str) -> str:
    return hashlib.sha256(secret.encode("utf-8")).hexdigest()


def issue_key(session: Session, tenant: Tenant, name: str, scopes: list[str] | None = None) -> tuple[ApiKey, str]:
    """Create a key and return it with the plaintext token, which is shown exactly once."""
    unknown = set(scopes or []) - set(ALL_SCOPES)
    if unknown:
        raise ValueError(f"unknown scopes: {sorted(unknown)}")
    prefix = secrets.token_hex(4)
    token = f"ak_{prefix}_{secrets.token_urlsafe(32)}"
    key = ApiKey(
        tenant_id=tenant.id,
        name=name,
        prefix=prefix,
        secret_hash=_hash(token),
        scopes=list(scopes if scopes is not None else ALL_SCOPES),
    )
    session.add(key)
    session.flush()
    return key, token


def authenticate(session: Session, token: str) -> Principal | None:
    """Resolve a bearer token to its tenant, or None if unknown, revoked or tenant inactive."""
    if not token.startswith("ak_") or token.count("_") < 2:
        return None
    digest = _hash(token)
    key = session.scalar(select(ApiKey).where(ApiKey.secret_hash == digest))
    if key is None or not hmac.compare_digest(key.secret_hash, digest):
        return None
    if key.revoked_at is not None or not key.tenant.active:
        return None
    key.last_used_at = utcnow()
    return Principal(
        tenant=key.tenant, kind="api_key", name=key.name, scopes=frozenset(key.scopes), key_id=key.id
    )
