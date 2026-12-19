from __future__ import annotations

import pytest

from arbitra_api.db import ApiKey, AuditEvent, Claim, utcnow
from arbitra_api.main import create_app
from fastapi.testclient import TestClient
from tests.conftest import estimate_lines

# ---- auth ----------------------------------------------------------------------------


def test_health_is_public(client):
    r = client.get("/healthz")
    assert r.status_code == 200 and "demo-nord" in r.json()["packs"]


@pytest.mark.parametrize("header", [None, "Bearer nope", "Bearer ak_abcd_wrong", "Basic xyz"])
def test_rejects_missing_or_bad_keys(client, header):
    headers = {"Authorization": header} if header else {}
    assert client.get("/v1/claims", headers=headers).status_code == 401


def test_revoked_key_is_rejected(app, client, nord_t):
    assert client.get("/v1/me", headers=nord_t.headers).status_code == 200
    with app.state.session_factory() as s:
        for key in s.query(ApiKey).filter_by(tenant_id=nord_t.id):
            key.revoked_at = utcnow()
        s.commit()
    assert client.get("/v1/me", headers=nord_t.headers).status_code == 401


def test_scopes_are_enforced(client, make_tenant, submit):
    reader = make_tenant("ReadOnly", "demo-nord", ["claims:read"])
    assert client.get("/v1/claims", headers=reader.headers).status_code == 200
    assert submit(reader).status_code == 403
    assert client.put("/v1/policies", json=[], headers=reader.headers).status_code == 403


# ---- happy path ----------------------------------------------------------------------


def test_submit_then_decided_with_tenant_clauses(client, nord_t, submit):
    r = submit(nord_t, ref="NORD-2026-1")
    assert r.status_code == 202, r.text
    assert r.headers["Location"] == f"/v1/claims/{r.json()['id']}"
    assert len(r.json()["files"]) == 2

    claim = client.get(r.headers["Location"], headers=nord_t.headers).json()
    assert claim["status"] == "decided"
    assert (claim["decision"], claim["route"]) == ("covered", "automatic")
    assert claim["eligible_amount"] == pytest.approx(11400) and claim["currency"] == "MAD"
    assert {"Art. 2", "Art. 5"} <= set(claim["result"]["clause_citations"])

    ev = client.get(f"/v1/claims/{claim['id']}/evidence", headers=nord_t.headers).json()
    assert ev["evidence_store"]["insurer_id"] == "demo-nord"
    assert [s["step_name"] for s in ev["trace"]][-1] == "arbiter"

    letter = client.get(f"/v1/claims/{claim['id']}/letter", headers=nord_t.headers)
    assert letter.status_code == 200 and "MAD" in letter.text


def test_each_tenant_gets_its_own_pack(client, nord_t, sud_t, submit):
    claim = submit(sud_t, policy_id="SUD-2026-0042").json()
    got = client.get(f"/v1/claims/{claim['id']}", headers=sud_t.headers).json()
    assert got["eligible_amount"] == pytest.approx(14400 - 1500)
    assert "Art. 3.1" in got["result"]["clause_citations"]
    assert client.get("/v1/pack", headers=sud_t.headers).json()["clauses"]["coverage_grant"] == "Art. 3.1"
    assert client.get("/v1/pack", headers=nord_t.headers).json()["clauses"]["coverage_grant"] == "Art. 2"


# ---- tenant isolation ----------------------------------------------------------------


def test_tenants_cannot_see_each_other(client, nord_t, sud_t, submit):
    nord_claim = submit(nord_t).json()["id"]
    for path in ("", "/evidence", "/letter"):
        assert client.get(f"/v1/claims/{nord_claim}{path}", headers=sud_t.headers).status_code == 404
    assert client.delete(f"/v1/claims/{nord_claim}", headers=sud_t.headers).status_code == 404
    assert client.get("/v1/claims", headers=sud_t.headers).json()["total"] == 0
    assert client.get("/v1/claims", headers=nord_t.headers).json()["total"] == 1


def test_policies_are_per_tenant(client, nord_t, sud_t, submit):
    # A Nord policy id means nothing to Sud: unknown policy -> human review.
    claim = submit(sud_t, policy_id="NORD-AUTO-001").json()
    got = client.get(f"/v1/claims/{claim['id']}", headers=sud_t.headers).json()
    assert got["route"] == "human_review"


# ---- idempotency & duplicates --------------------------------------------------------


def test_idempotency_key_returns_same_claim(client, nord_t, submit):
    first = submit(nord_t, ref="R-1", headers={"Idempotency-Key": "k-1"})
    again = submit(nord_t, ref="R-1", headers={"Idempotency-Key": "k-1"})
    assert (first.status_code, again.status_code) == (202, 200)
    assert first.json()["id"] == again.json()["id"]
    assert submit(nord_t, ref="R-2", headers={"Idempotency-Key": "k-1"}).status_code == 409
    assert client.get("/v1/claims", headers=nord_t.headers).json()["total"] == 1


def test_duplicate_external_ref_conflicts(nord_t, submit):
    assert submit(nord_t, ref="SAME").status_code == 202
    assert submit(nord_t, ref="SAME").status_code == 409


def test_reused_photo_across_claims_is_flagged_within_tenant_only(client, nord_t, sud_t, submit):
    submit(nord_t, ref="FIRST", photo_seed=7)
    second = submit(nord_t, ref="SECOND", photo_seed=7).json()
    got = client.get(f"/v1/claims/{second['id']}/evidence", headers=nord_t.headers).json()
    images = [e for e in got["evidence_store"]["evidences"] if e["source_type"] == "image"]
    assert images[0]["attributes"].get("duplicate_of_claim_id") == "FIRST"

    # Same photo at another insurer: no cross-tenant matching.
    other = submit(sud_t, ref="ELSEWHERE", policy_id="SUD-2026-0042", photo_seed=7).json()
    got = client.get(f"/v1/claims/{other['id']}/evidence", headers=sud_t.headers).json()
    images = [e for e in got["evidence_store"]["evidences"] if e["source_type"] == "image"]
    assert "duplicate_of_claim_id" not in images[0]["attributes"]


# ---- upload validation ---------------------------------------------------------------


def test_rejects_disallowed_file_type_and_cleans_up(client, nord_t, submit, settings):
    r = submit(nord_t, extra_files=[("payload.exe", b"MZ...")])
    assert r.status_code == 400
    assert client.get("/v1/claims", headers=nord_t.headers).json()["total"] == 0
    tenant_dir = settings.storage_dir / nord_t.id
    assert not tenant_dir.exists() or not any(tenant_dir.iterdir())


def test_rejects_spoofed_magic_bytes_and_cleans_up(client, nord_t, submit, settings):
    r = submit(nord_t, extra_files=[("fake.jpg", b"not actually a jpeg image")])
    assert r.status_code == 400
    assert client.get("/v1/claims", headers=nord_t.headers).json()["total"] == 0
    tenant_dir = settings.storage_dir / nord_t.id
    assert not tenant_dir.exists() or not any(tenant_dir.iterdir())


def test_rejects_oversized_file(nord_t, submit, settings):
    big = b"%PDF-1.4\n" + b"0" * (settings.max_file_bytes + 1)
    assert submit(nord_t, extra_files=[("huge.pdf", big)]).status_code == 413


def test_rejects_too_many_files(nord_t, submit):
    extra = [(f"p{i}.png", b"x") for i in range(3)]
    assert submit(nord_t, extra_files=extra).status_code == 413


def test_path_like_filenames_are_neutralised(app, client, nord_t, submit):
    r = submit(nord_t, extra_files=[("../../etc/evil.pdf", b"%PDF-1.4 x")])
    assert r.status_code == 202
    names = [f["original_name"] for f in r.json()["files"]]
    assert "evil.pdf" in names and not any("/" in n for n in names)


@pytest.mark.parametrize(
    "override",
    [
        {"external_ref": "has space"},
        {"incident": {"date": "not-a-date", "type": "Collision"}},
        {"estimated_amount": -5},
        {"unexpected": True},
    ],
)
def test_invalid_claim_json_is_422(nord_t, submit, override):
    assert submit(nord_t, claim_overrides=override).status_code == 422


# ---- review workflow -----------------------------------------------------------------


def _fraud_claim(submit, ctx):
    return submit(
        ctx,
        estimate=estimate_lines(total="92 000,00 DH", date="2026-11-02", zone="pare-chocs arriere"),
    ).json()


def test_fraud_review_then_human_decision_is_audited(app, client, nord_t, submit):
    claim = _fraud_claim(submit, nord_t)
    got = client.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).json()
    assert got["route"] == "fraud_review" and got["eligible_amount"] == 0
    assert "Art. 9" in got["result"]["clause_citations"]

    queue = client.get("/v1/claims", params={"route": "fraud_review"}, headers=nord_t.headers).json()
    assert [c["id"] for c in queue["items"]] == [claim["id"]]

    bad = {"reviewer": "agent.k", "final_decision": "covered", "comment": "ok"}
    assert client.post(f"/v1/claims/{claim['id']}/review", json=bad, headers=nord_t.headers).status_code == 422

    body = {"reviewer": "agent.k", "final_decision": "not_covered", "comment": "Devis anterieur au sinistre confirme."}
    r = client.post(f"/v1/claims/{claim['id']}/review", json=body, headers=nord_t.headers)
    assert r.status_code == 200
    assert r.json()["status"] == "reviewed" and r.json()["reviews"][0]["final_decision"] == "not_covered"

    with app.state.session_factory() as s:
        actions = [e.action for e in s.query(AuditEvent).filter_by(claim_id=claim["id"]).order_by(AuditEvent.id)]
    assert actions == ["claim.submitted", "claim.decided", "claim.reviewed"]


# ---- erasure -------------------------------------------------------------------------


def test_delete_erases_claim_files_and_fingerprints(app, client, nord_t, submit, settings):
    claim = submit(nord_t, ref="TO-ERASE", photo_seed=3).json()
    claim_dir = settings.storage_dir / nord_t.id / claim["id"]
    assert claim_dir.exists()

    assert client.delete(f"/v1/claims/{claim['id']}", headers=nord_t.headers).status_code == 204
    assert client.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).status_code == 404
    assert not claim_dir.exists()

    # The erased photo no longer flags new claims as duplicates.
    again = submit(nord_t, ref="AFTER", photo_seed=3).json()
    ev = client.get(f"/v1/claims/{again['id']}/evidence", headers=nord_t.headers).json()
    images = [e for e in ev["evidence_store"]["evidences"] if e["source_type"] == "image"]
    assert "duplicate_of_claim_id" not in images[0]["attributes"]


# ---- failure & reprocess -------------------------------------------------------------


def test_failed_claim_is_recorded_and_can_be_reprocessed(app, client, nord_t, submit):
    pack = app.state.packs.pop("demo-nord")
    app.state.processor.packs.pop("demo-nord", None)
    try:
        claim = submit(nord_t).json()
        got = client.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).json()
        assert got["status"] == "failed" and "no policy pack" in got["error"]
    finally:
        app.state.packs["demo-nord"] = pack
        app.state.processor.packs["demo-nord"] = pack

    r = client.post(f"/v1/claims/{claim['id']}/reprocess", headers=nord_t.headers)
    assert r.status_code == 202
    got = client.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).json()
    assert got["status"] == "decided"


def test_startup_recovers_interrupted_processing_claims(app, client, nord_t, submit, settings):
    claim = submit(nord_t, ref="STUCK-1").json()
    with app.state.session_factory() as s:
        row = s.get(Claim, claim["id"])
        row.status = "processing"
        s.commit()

    # Simulating a restart recovers stuck processing claims so they can be reprocessed.
    restarted = create_app(settings)
    with TestClient(restarted) as c2:
        got = c2.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).json()
        assert got["status"] == "failed" and "restart" in (got["error"] or "").lower()
        r = c2.post(f"/v1/claims/{claim['id']}/reprocess", headers=nord_t.headers)
        assert r.status_code == 202
        decided = c2.get(f"/v1/claims/{claim['id']}", headers=nord_t.headers).json()
        assert decided["status"] == "decided"


# ---- policies ------------------------------------------------------------------------


def test_policy_upsert_validates_labels_against_pack(client, nord_t):
    good = {
        "policy_id": "NEW-1",
        "effective_from": "2026-01-01",
        "effective_to": "2026-12-31",
        "coverage": ["Dommages collision"],
    }
    assert client.put("/v1/policies", json=[good], headers=nord_t.headers).json() == {"created": 1, "updated": 0}
    assert client.put("/v1/policies", json=[good], headers=nord_t.headers).json() == {"created": 0, "updated": 1}

    bad = {**good, "policy_id": "NEW-2", "coverage": ["Assurance licorne"]}
    r = client.put("/v1/policies", json=[bad], headers=nord_t.headers)
    assert r.status_code == 422 and "licorne" in r.text

    inverted = {**good, "policy_id": "NEW-3", "effective_to": "2025-01-01"}
    assert client.put("/v1/policies", json=[inverted], headers=nord_t.headers).status_code == 422
