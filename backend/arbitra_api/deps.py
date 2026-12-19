"""Request-scoped dependencies: DB session, authenticated principal, scope checks."""

from __future__ import annotations

from collections.abc import Callable, Iterator

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from arbitra.packs.models import PolicyPack
from arbitra_api.security import Principal, Scope, authenticate

_bearer = HTTPBearer(auto_error=False, description="API key: `Authorization: Bearer ak_...`")


def get_session(request: Request) -> Iterator[Session]:
    with request.app.state.session_factory() as session:
        yield session


def get_principal(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    session: Session = Depends(get_session),
) -> Principal:
    principal = authenticate(session, creds.credentials) if creds else None
    if principal is None:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED,
            "invalid or missing API key",
            headers={"WWW-Authenticate": "Bearer"},
        )
    session.commit()  # persist last_used_at
    return principal


def require(scope: Scope) -> Callable[[Principal], Principal]:
    def _check(principal: Principal = Depends(get_principal)) -> Principal:
        if scope.value not in principal.scopes:
            raise HTTPException(status.HTTP_403_FORBIDDEN, f"missing scope: {scope.value}")
        return principal

    return _check


def get_pack(request: Request, principal: Principal = Depends(get_principal)) -> PolicyPack:
    pack = request.app.state.packs.get(principal.tenant.pack_id)
    if pack is None:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "policy pack not loaded for this tenant")
    return pack
