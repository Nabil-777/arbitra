from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any

import pytest
from fastapi.testclient import TestClient

from arbitra_api.config import Settings
from arbitra_api.db import Tenant
from arbitra_api.main import create_app
from arbitra_api.security import issue_key
from tests.conftest import PACKS_DIR, estimate_lines, make_estimate, make_photo


@dataclass
class TenantCtx:
    id: str
    token: str

    @property
    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"}


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return Settings(
        database_url=f"sqlite:///{tmp_path / 'test.db'}",
        storage_dir=tmp_path / "storage",
        packs_dir=PACKS_DIR,
        max_files_per_claim=4,
        max_file_bytes=2 * 1024 * 1024,
    )


@pytest.fixture
def app(settings: Settings):
    return create_app(settings)


@pytest.fixture
def client(app) -> TestClient:
    with TestClient(app) as c:
        yield c


def _make_tenant(app, name: str, pack_id: str, scopes: list[str] | None = None) -> TenantCtx:
    with app.state.session_factory() as s:
        tenant = Tenant(name=name, pack_id=pack_id)
        s.add(tenant)
        s.flush()
        _, token = issue_key(s, tenant, "test", scopes)
        s.commit()
        return TenantCtx(tenant.id, token)


def _seed_policies(client: TestClient, ctx: TenantCtx, pack_id: str) -> None:
    policies = json.loads((PACKS_DIR / pack_id / "policies.json").read_text(encoding="utf-8"))
    r = client.put("/v1/policies", json=policies, headers=ctx.headers)
    assert r.status_code == 200, r.text


@pytest.fixture
def nord_t(app, client) -> TenantCtx:
    ctx = _make_tenant(app, "Nord", "demo-nord")
    _seed_policies(client, ctx, "demo-nord")
    return ctx


@pytest.fixture
def sud_t(app, client) -> TenantCtx:
    ctx = _make_tenant(app, "Sud", "demo-sud")
    _seed_policies(client, ctx, "demo-sud")
    return ctx


@pytest.fixture
def make_tenant(app):
    return lambda name, pack, scopes=None: _make_tenant(app, name, pack, scopes)


@pytest.fixture
def submit(client: TestClient, tmp_path: Path):
    """POST a claim with generated attachments; returns the response."""
    counter = {"n": 0}

    def _submit(
        ctx: TenantCtx,
        *,
        ref: str | None = None,
        policy_id: str = "NORD-AUTO-001",
        amount: float = 14400,
        estimate: list[str] | None = None,
        photo_seed: int = 0,
        extra_files: list[tuple[str, bytes]] | None = None,
        with_files: bool = True,
        headers: dict[str, str] | None = None,
        claim_overrides: dict[str, Any] | None = None,
    ):
        counter["n"] += 1
        work = tmp_path / f"upload-{counter['n']}"
        work.mkdir()
        files: list[tuple[str, tuple[str, bytes, str]]] = []
        if with_files:
            photo = make_photo(work / "front-bumper.png", seed=photo_seed)
            pdf = make_estimate(work / "devis.pdf", estimate or estimate_lines(total="14 400,00 DH"))
            files += [
                ("files", ("front-bumper.png", photo.read_bytes(), "image/png")),
                ("files", ("devis.pdf", pdf.read_bytes(), "application/pdf")),
            ]
        for name, data in extra_files or []:
            files.append(("files", (name, data, "application/octet-stream")))
        claim = {
            "external_ref": ref or f"CLM-{counter['n']:04d}",
            "policy_id": policy_id,
            "incident": {
                "date": "2026-11-17",
                "type": "Collision",
                "description": "Choc a basse vitesse sur le pare-chocs avant en stationnement.",
            },
            "estimated_amount": amount,
            **(claim_overrides or {}),
        }
        return client.post(
            "/v1/claims",
            data={"claim": json.dumps(claim)},
            files=files or None,
            headers={**ctx.headers, **(headers or {})},
        )

    return _submit
