from __future__ import annotations

import io
from pathlib import Path
from types import SimpleNamespace

import pytest

from arbitra_api.queue import RedisQueue
from arbitra_api.storage import S3Storage
from arbitra_api.webhooks import sign_payload, validate_webhook_url
from arbitra_api.worker import run_once
from tests.conftest import estimate_lines


def test_analytics_and_regulatory_pack(client, nord_t, submit):
    submit(nord_t, ref="AN-AUTO")
    fraud = submit(
        nord_t,
        ref="AN-FRAUD",
        estimate=estimate_lines(total="92 000,00 DH", date="2026-11-02", zone="pare-chocs arriere"),
    ).json()
    client.post(
        f"/v1/claims/{fraud['id']}/review",
        json={"reviewer": "agent.k", "final_decision": "not_covered", "comment": "Devis antérieur confirmé."},
        headers=nord_t.headers,
    )

    r = client.get("/v1/analytics", headers=nord_t.headers)
    assert r.status_code == 200
    data = r.json()
    assert data["total_claims"] == 2
    assert data["routes"]["automatic"] == 1
    assert data["routes"]["fraud_review"] == 1
    assert data["reviewed_claims"] == 1
    assert data["currency"] == "MAD"
    assert data["avg_duration_ms"] is not None
    assert data["regulatory"]["id"] == "ma"
    assert any(t["code"] == "Loi 17-99" for t in data["regulatory"]["texts"])
    assert data["model_metrics"] is None or "box_mAP50" in data["model_metrics"]

    pack = client.get("/v1/pack", headers=nord_t.headers).json()
    assert pack["regulatory"]["id"] == "ma"


def test_list_policies_and_audit_trail(client, nord_t, sud_t, submit):
    policies = client.get("/v1/policies", headers=nord_t.headers)
    assert policies.status_code == 200
    assert any(p["policy_id"] == "NORD-AUTO-001" for p in policies.json())

    submit(nord_t, ref="AUD-1")
    audit = client.get("/v1/audit", headers=nord_t.headers)
    assert audit.status_code == 200
    actions = [e["action"] for e in audit.json()["items"]]
    assert "claim.submitted" in actions and "claim.decided" in actions

    # Tenant isolation on audit trail
    sud_audit = client.get("/v1/audit", headers=sud_t.headers).json()
    assert all(e["action"] != "claim.submitted" for e in sud_audit["items"])


def test_api_keys_management_and_isolation(client, nord_t, sud_t):
    created = client.post(
        "/v1/keys",
        json={"name": "portal-integration", "scopes": ["claims:read"]},
        headers=nord_t.headers,
    )
    assert created.status_code == 201
    key_data = created.json()
    assert key_data["token"].startswith("ak_")
    assert key_data["scopes"] == ["claims:read"]

    # New key authenticates properly
    me = client.get("/v1/me", headers={"Authorization": f"Bearer {key_data['token']}"})
    assert me.status_code == 200 and me.json()["name"] == "portal-integration"

    # Sud cannot see or revoke Nord's key
    assert client.delete(f"/v1/keys/{key_data['id']}", headers=sud_t.headers).status_code == 404

    # Nord lists and revokes key
    listed = client.get("/v1/keys", headers=nord_t.headers).json()
    assert any(k["id"] == key_data["id"] for k in listed)
    assert client.delete(f"/v1/keys/{key_data['id']}", headers=nord_t.headers).status_code == 204
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {key_data['token']}"}).status_code == 401


def test_webhooks_crud_ssrf_guard_and_hmac(client, nord_t, sud_t):
    # Private/local URLs rejected by default
    bad = client.post(
        "/v1/webhooks",
        json={"url": "http://127.0.0.1:9999/hook", "events": ["claim.decided"]},
        headers=nord_t.headers,
    )
    assert bad.status_code == 422

    ok = client.post(
        "/v1/webhooks",
        json={"url": "https://hooks.insurer.example/arbitra", "events": ["claim.decided", "claim.reviewed"]},
        headers=nord_t.headers,
    )
    assert ok.status_code == 201
    hook = ok.json()
    assert hook["secret"].startswith("whsec_")
    assert set(hook["events"]) == {"claim.decided", "claim.reviewed"}

    # Listing does not expose secret
    listed = client.get("/v1/webhooks", headers=nord_t.headers).json()
    assert len(listed) == 1 and "secret" not in listed[0]

    # Tenant isolation
    assert client.delete(f"/v1/webhooks/{hook['id']}", headers=sud_t.headers).status_code == 404
    assert client.delete(f"/v1/webhooks/{hook['id']}", headers=nord_t.headers).status_code == 204

    # HMAC signature helper & URL guard
    sig = sign_payload("whsec_test", "1700000000", b'{"ok":true}')
    assert sig.startswith("sha256=") and len(sig) == 7 + 64
    with pytest.raises(ValueError):
        validate_webhook_url("http://169.254.169.254/latest/meta-data")


def test_s3_storage_adapter_with_fake_client(tmp_path: Path):
    objects: dict[tuple[str, str], bytes] = {}
    deleted: list[list[dict[str, str]]] = []

    class FakeS3:
        def upload_file(self, filename: str, bucket: str, key: str) -> None:
            objects[(bucket, key)] = Path(filename).read_bytes()

        def download_file(self, bucket: str, key: str, filename: str) -> None:
            Path(filename).write_bytes(objects[(bucket, key)])

        def list_objects_v2(self, Bucket: str, Prefix: str) -> dict:
            return {"Contents": [{"Key": k} for (b, k) in objects if b == Bucket and k.startswith(Prefix)]}

        def delete_objects(self, Bucket: str, Delete: dict) -> None:
            deleted.append(Delete["Objects"])
            for obj in Delete["Objects"]:
                objects.pop((Bucket, obj["Key"]), None)

    store = S3Storage(tmp_path / "api_cache", max_bytes=1024 * 1024, bucket="arbitra-bucket", client=FakeS3())
    tid = "11111111-1111-4111-8111-111111111111"
    cid = "22222222-2222-4222-8222-222222222222"
    saved = store.save(tid, cid, 1, "estimate.pdf", io.BytesIO(b"%PDF-1.4 sample"))
    expected_key = f"claims/{tid}/{cid}/{saved.stored_name}"
    assert ("arbitra-bucket", expected_key) in objects

    # A separate worker node without local cache hydrates the file from S3.
    worker_store = S3Storage(tmp_path / "worker_cache", max_bytes=1024 * 1024, bucket="arbitra-bucket", client=store._s3)
    worker_dir = worker_store.ensure_local(tid, cid, [saved.stored_name])
    assert (worker_dir / saved.stored_name).read_bytes() == b"%PDF-1.4 sample"

    store.delete_claim(tid, cid)
    assert deleted and deleted[0][0]["Key"] == expected_key


def test_audit_hides_admin_events_from_non_admin_callers(client, nord_t, submit):
    submit(nord_t, ref="RBAC-AUD-1")
    created_key = client.post(
        "/v1/keys",
        json={"name": "readonly-reader", "scopes": ["claims:read"]},
        headers=nord_t.headers,
    ).json()
    client.post(
        "/v1/webhooks",
        json={"url": "https://hooks.internal.example/secret-path", "events": ["claim.decided"]},
        headers=nord_t.headers,
    )

    # Admin sees all events including api_key.created and webhook.created.
    admin_actions = {e["action"] for e in client.get("/v1/audit", headers=nord_t.headers).json()["items"]}
    assert {"claim.submitted", "api_key.created", "webhook.created"} <= admin_actions

    # Non-admin (claims:read only) sees claim events, never admin key/webhook/policy events.
    reader_headers = {"Authorization": f"Bearer {created_key['token']}"}
    reader_actions = {e["action"] for e in client.get("/v1/audit", headers=reader_headers).json()["items"]}
    assert "claim.submitted" in reader_actions
    assert not (reader_actions & {"api_key.created", "api_key.revoked", "webhook.created", "webhook.deleted", "policies.upserted"})


def test_redis_queue_and_worker_run_once():
    items: list[str] = []

    class FakeRedis:
        def rpush(self, _key: str, val: str) -> None:
            items.append(val)

        def blpop(self, _key: str, timeout: int = 5):
            return ("q", items.pop(0)) if items else None

        def llen(self, _key: str) -> int:
            return len(items)

    q = RedisQueue("redis://fake", queue_key="arbitra:test", client=FakeRedis())
    processed: list[str] = []
    q.enqueue("claim-123")
    assert q.length() == 1
    got = run_once(q, processed.append, timeout=1)  # type: ignore[arg-type]
    assert got == "claim-123" and processed == ["claim-123"] and q.length() == 0
    assert run_once(q, processed.append, timeout=1) is None  # type: ignore[arg-type]
