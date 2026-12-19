from __future__ import annotations

import time

import jwt
import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from fastapi.testclient import TestClient

from arbitra_api.db import AuditEvent
from arbitra_api.main import create_app
from arbitra_api.oidc import OidcVerifier
from tests.api.conftest import _make_tenant, _seed_policies
from tests.conftest import estimate_lines

ISSUER = "http://idp.test/realms/arbitra"
AUDIENCE = "arbitra-api"
_KEY = rsa.generate_private_key(public_exponent=65537, key_size=2048)
_PUBLIC = _KEY.public_key()


def mint(tenant_id: str | None, roles: list[str], **overrides) -> str:
    now = int(time.time())
    claims = {
        "iss": ISSUER,
        "aud": AUDIENCE,
        "sub": "user-1",
        "preferred_username": "k.alaoui",
        "name": "Karima Alaoui",
        "iat": now,
        "exp": now + 300,
        "realm_access": {"roles": roles},
        **({"tenant_id": tenant_id} if tenant_id else {}),
        **overrides,
    }
    return jwt.encode(claims, _KEY, algorithm="RS256")


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture
def app(settings):
    return create_app(settings, oidc=OidcVerifier(ISSUER, AUDIENCE, key_resolver=lambda _t: _PUBLIC))


@pytest.fixture
def client(app) -> TestClient:
    with TestClient(app) as c:
        yield c


@pytest.fixture
def nord_t(app, client):
    ctx = _make_tenant(app, "Nord", "demo-nord")
    _seed_policies(client, ctx, "demo-nord")
    return ctx


def test_reviewer_token_reads_and_reviews_as_themself(app, client, nord_t, submit):
    claim = submit(nord_t, estimate=estimate_lines(total="92 000,00 DH", date="2026-11-02")).json()
    token = mint(nord_t.id, ["arbitra-reviewer"])

    me = client.get("/v1/me", headers=bearer(token)).json()
    assert (me["kind"], me["name"], me["tenant_id"]) == ("user", "k.alaoui", nord_t.id)

    body = {"reviewer": "someone-else", "final_decision": "not_covered", "comment": "Devis anterieur au sinistre."}
    r = client.post(f"/v1/claims/{claim['id']}/review", json=body, headers=bearer(token))
    assert r.status_code == 200
    assert r.json()["reviews"][0]["reviewer"] == "Karima Alaoui"  # from the token, not the body
    with app.state.session_factory() as s:
        actors = [e.actor for e in s.query(AuditEvent).filter_by(action="claim.reviewed")]
    assert actors == ["user:k.alaoui"]


def test_viewer_cannot_review_or_submit(client, nord_t, submit):
    claim = submit(nord_t).json()
    token = mint(nord_t.id, ["arbitra-viewer"])
    assert client.get(f"/v1/claims/{claim['id']}", headers=bearer(token)).status_code == 200
    body = {"final_decision": "not_covered", "comment": "non"}
    assert client.post(f"/v1/claims/{claim['id']}/review", json=body, headers=bearer(token)).status_code == 403
    assert client.post("/v1/claims", data={"claim": "{}"}, headers=bearer(token)).status_code == 403


def test_user_is_confined_to_token_tenant(app, client, nord_t, submit):
    claim = submit(nord_t).json()
    other = _make_tenant(app, "Sud", "demo-sud")
    token = mint(other.id, ["arbitra-admin"])
    assert client.get(f"/v1/claims/{claim['id']}", headers=bearer(token)).status_code == 404
    assert client.get("/v1/claims", headers=bearer(token)).json()["total"] == 0


def test_api_key_review_still_requires_reviewer_name(client, nord_t, submit):
    claim = submit(nord_t).json()
    body = {"final_decision": "not_covered", "comment": "non"}
    assert client.post(f"/v1/claims/{claim['id']}/review", json=body, headers=nord_t.headers).status_code == 422


@pytest.mark.parametrize(
    "make_token",
    [
        lambda t: mint(t, ["arbitra-admin"], exp=int(time.time()) - 120),
        lambda t: mint(t, ["arbitra-admin"], aud="another-app"),
        lambda t: mint(t, ["arbitra-admin"], iss="http://evil.test/realms/arbitra"),
        lambda t: mint(None, ["arbitra-admin"]),
        lambda t: mint("00000000-0000-0000-0000-000000000000", ["arbitra-admin"]),
        lambda t: jwt.encode({"iss": ISSUER, "aud": AUDIENCE, "sub": "x", "tenant_id": t}, key=None, algorithm="none"),
        # Key-confusion attempt: HS256 signed with the RSA *public* key bytes.
        lambda t: jwt.encode(
            {"iss": ISSUER, "aud": AUDIENCE, "sub": "x", "tenant_id": t, "iat": 1, "exp": 4102444800},
            _PUBLIC.public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo).hex(),
            algorithm="HS256",
        ),
    ],
    ids=["expired", "wrong-aud", "wrong-iss", "no-tenant", "unknown-tenant", "alg-none", "hs256-confusion"],
)
def test_bad_tokens_are_rejected(client, nord_t, make_token):
    assert client.get("/v1/claims", headers=bearer(make_token(nord_t.id))).status_code == 401


def test_tokens_rejected_when_oidc_disabled(settings, nord_t):
    plain = create_app(settings)
    with TestClient(plain) as c:
        assert c.get("/v1/me", headers=bearer(mint(nord_t.id, ["arbitra-admin"]))).status_code == 401


def test_file_download_is_scoped_and_typed(app, client, nord_t, submit):
    claim = submit(nord_t).json()
    files = {f["original_name"]: f["id"] for f in claim["files"]}
    r = client.get(f"/v1/claims/{claim['id']}/files/{files['front-bumper.png']}", headers=nord_t.headers)
    assert r.status_code == 200 and r.headers["content-type"] == "image/png"
    assert r.headers["x-content-type-options"] == "nosniff"
    assert r.content[:8] == b"\x89PNG\r\n\x1a\n"

    other = _make_tenant(app, "Sud", "demo-sud")
    url = f"/v1/claims/{claim['id']}/files/{files['devis.pdf']}"
    assert client.get(url, headers=other.headers).status_code == 404
    assert client.get(f"/v1/claims/{claim['id']}/files/nope", headers=nord_t.headers).status_code == 404


def test_queue_stats(client, nord_t, submit):
    submit(nord_t)
    submit(nord_t, estimate=estimate_lines(total="92 000,00 DH", date="2026-11-02", zone="pare-chocs arriere"))
    submit(nord_t, with_files=False)
    stats = client.get("/v1/claims/stats", headers=nord_t.headers).json()
    assert stats == {
        "fraud_review": 1,
        "human_review": 1,
        "automatic": 1,
        "reviewed": 0,
        "in_progress": 0,
        "failed": 0,
    }
