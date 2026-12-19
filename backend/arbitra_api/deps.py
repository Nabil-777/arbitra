"""Request-scoped dependencies: DB session, authenticated principal, scope checks."""

from __future__ import annotations

from collections.abc import Callable, Iterator

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from arbitra.packs.models import PolicyPack
from arbitra_api.db import Tenant
from arbitra_api.oidc import InvalidToken, looks_like_jwt
from arbitra_api.security import Principal, Scope, authenticate

_bearer = HTTPBearer(
    auto_error=False,
    description="API key (`ak_...`) for integrations, or an OIDC access token for portal users",
)


def get_session(request: Request) -> Iterator[Session]:
    with request.app.state.session_factory() as session:
        yield session


def _unauthorized(detail: str) -> HTTPException:
    return HTTPException(status.HTTP_401_UNAUTHORIZED, detail, headers={"WWW-Authenticate": "Bearer"})


def _user_principal(request: Request, session: Session, token: str) -> Principal:
    verifier = request.app.state.oidc
    if verifier is None:
        raise _unauthorized("user tokens are not enabled on this server")
    try:
        user = verifier.verify(token)
    except InvalidToken as exc:
        raise _unauthorized("invalid token") from exc
    tenant = session.get(Tenant, user.tenant_id)
    if tenant is None or not tenant.active:
        raise _unauthorized("unknown or inactive tenant")
    return Principal(
        tenant=tenant, kind="user", name=user.username, scopes=user.scopes, display_name=user.name
    )


def get_principal(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    session: Session = Depends(get_session),
) -> Principal:
    if creds is None:
        raise _unauthorized("missing credentials")
    token = creds.credentials
    if looks_like_jwt(token):
        return _user_principal(request, session, token)
    principal = authenticate(session, token)
    if principal is None:
        raise _unauthorized("invalid or missing API key")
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
