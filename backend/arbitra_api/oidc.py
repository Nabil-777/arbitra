"""OIDC bearer tokens (Keycloak) for portal users, alongside API keys for integrations.

A user token must carry:
- ``tenant_id``: the insurer the user works for (a Keycloak user attribute, mapped into tokens);
- realm roles: ``arbitra-viewer`` (read), ``arbitra-reviewer`` (read + review), ``arbitra-admin``.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import Any

import jwt

from arbitra_api.security import ALL_SCOPES, Scope

ROLE_SCOPES: dict[str, set[str]] = {
    "arbitra-viewer": {Scope.CLAIMS_READ.value},
    "arbitra-reviewer": {Scope.CLAIMS_READ.value, Scope.CLAIMS_WRITE.value, Scope.REVIEWS_WRITE.value},
    "arbitra-admin": set(ALL_SCOPES),
}


class InvalidToken(Exception):
    pass


@dataclass(frozen=True)
class UserClaims:
    subject: str
    username: str
    name: str | None
    tenant_id: str
    scopes: frozenset[str]


@dataclass
class OidcVerifier:
    issuer: str
    audience: str
    jwks_url: str | None = None
    tenant_claim: str = "tenant_id"
    algorithms: tuple[str, ...] = ("RS256",)
    # Injected in tests; defaults to a caching JWKS client.
    key_resolver: Callable[[str], Any] | None = None
    _jwks: jwt.PyJWKClient | None = field(default=None, init=False, repr=False)

    def _signing_key(self, token: str) -> Any:
        if self.key_resolver is not None:
            return self.key_resolver(token)
        if self._jwks is None:
            url = self.jwks_url or f"{self.issuer.rstrip('/')}/protocol/openid-connect/certs"
            self._jwks = jwt.PyJWKClient(url, cache_keys=True, lifespan=3600)
        return self._jwks.get_signing_key_from_jwt(token).key

    def verify(self, token: str) -> UserClaims:
        try:
            claims = jwt.decode(
                token,
                self._signing_key(token),
                algorithms=list(self.algorithms),
                audience=self.audience,
                issuer=self.issuer,
                options={"require": ["exp", "iat", "iss", "sub", "aud"]},
                leeway=30,
            )
        except (jwt.PyJWTError, jwt.exceptions.PyJWKClientError) as exc:
            raise InvalidToken(str(exc)) from exc

        tenant_id = claims.get(self.tenant_claim)
        if not isinstance(tenant_id, str) or not tenant_id:
            raise InvalidToken(f"token has no {self.tenant_claim!r} claim")
        roles = claims.get("realm_access", {}).get("roles", []) or []
        scopes = set().union(*(ROLE_SCOPES.get(r, set()) for r in roles)) if roles else set()
        return UserClaims(
            subject=claims["sub"],
            username=claims.get("preferred_username") or claims["sub"],
            name=claims.get("name"),
            tenant_id=tenant_id,
            scopes=frozenset(scopes),
        )


def looks_like_jwt(token: str) -> bool:
    return token.count(".") == 2 and not token.startswith("ak_")
