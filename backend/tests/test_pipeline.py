"""End-to-end decisions on two fictional insurers: same engine, different contracts."""

from __future__ import annotations

import pytest

from arbitra.pipeline import run_claim
from arbitra.rag.citation_validator import build_valid_citation_lookup
from tests.conftest import estimate_lines


def _decide(make_claim, pack, **kw):
    claim, base = make_claim(**kw)
    return run_claim(claim, base, pack)


def _assert_citations_resolve(result) -> None:
    ev_ids, clause_map = build_valid_citation_lookup(result.evidence_store)
    assert result.decision.citations, "every decision must cite something"
    assert all(c in ev_ids or c in clause_map for c in result.decision.citations)


def test_covered_collision_pays_estimate_minus_deductible(make_claim, nord):
    res = _decide(make_claim, nord)
    d = res.decision
    assert (d.decision, d.route) == ("covered", "automatic")
    assert d.insurer_id == "demo-nord" and d.currency == "MAD"
    assert d.eligible_amount == pytest.approx(14400 - 3000)
    assert {"Art. 2", "Art. 5"} <= set(d.clause_citations)
    assert "MAD" in d.explanation and "EUR" not in d.explanation
    assert res.citation_preconditions_met
    _assert_citations_resolve(res)


def test_same_claim_other_insurer_uses_its_own_clauses_and_deductible(make_claim, sud):
    res = _decide(make_claim, sud, policy_id="SUD-2026-0042")
    d = res.decision
    assert (d.decision, d.route) == ("covered", "automatic")
    assert d.eligible_amount == pytest.approx(14400 - 1500)
    assert {"Art. 3.1", "Art. 3.4"} <= set(d.clause_citations)
    _assert_citations_resolve(res)


def test_excluded_peril_cites_the_exclusion_clause(make_claim, nord):
    res = _decide(
        make_claim,
        nord,
        incident_type="Panne mecanique",
        description="Panne moteur sur autoroute, aucun choc.",
        with_photo=False,
        with_estimate=False,
    )
    d = res.decision
    assert (d.decision, d.route) == ("not_covered", "automatic")
    assert "Art. 4" in d.clause_citations
    assert res.citation_preconditions_met


def test_exclusions_are_per_insurer(make_claim, nord, sud):
    kw = dict(incident_type="Grele", description="Grele sur le capot et le toit.", with_estimate=False)
    sud_res = _decide(make_claim, sud, policy_id="SUD-2026-0042", **kw)
    assert sud_res.decision.decision == "not_covered"
    assert "Art. 4.2" in sud_res.decision.clause_citations

    # Nord has no weather exclusion; the policy simply lacks the coverage.
    nord_res = _decide(make_claim, nord, **kw)
    assert nord_res.decision.decision == "not_covered"
    assert "Art. 4.2" not in nord_res.decision.clause_citations
    assert "Art. 2" in nord_res.decision.clause_citations


def test_peril_not_subscribed(make_claim, nord):
    res = _decide(make_claim, nord, policy_id="NORD-AUTO-002")
    assert res.decision.decision == "not_covered"
    assert "Art. 2" in res.decision.clause_citations


def test_incident_outside_policy_period_cites_period_clause(make_claim, nord):
    res = _decide(make_claim, nord, policy_id="NORD-AUTO-003")
    assert res.decision.decision == "not_covered"
    assert "Art. 3" in res.decision.clause_citations


def test_missing_estimate_goes_to_human_not_fraud(make_claim, nord):
    res = _decide(make_claim, nord, with_estimate=False)
    d = res.decision
    assert (d.decision, d.route) == ("undetermined", "human_review")
    assert d.fraud_risk in {"unknown", "low"}
    assert "Art. 7" in d.clause_citations
    assert d.eligible_amount == 0


def test_blurry_photo_goes_to_human(make_claim, nord):
    res = _decide(make_claim, nord, photo={"blur": True})
    assert res.decision.route == "human_review"
    assert "Art. 7" in res.decision.clause_citations


def test_contradictory_evidence_goes_to_fraud_review(make_claim, nord):
    res = _decide(
        make_claim,
        nord,
        amount=14400,
        estimate=estimate_lines(total="92 000,00 DH", date="2026-11-02", zone="pare-chocs arriere"),
    )
    d = res.decision
    assert (d.decision, d.route) == ("undetermined", "fraud_review")
    assert d.fraud_score >= nord.thresholds.fraud_review
    assert "Art. 9" in d.clause_citations
    assert d.eligible_amount == 0
    _assert_citations_resolve(res)


def test_unknown_policy_is_human_review(make_claim, nord):
    res = _decide(make_claim, nord, policy_id="DOES-NOT-EXIST")
    assert (res.decision.decision, res.decision.route) == ("undetermined", "human_review")


def test_letter_and_trace(make_claim, nord):
    res = _decide(make_claim, nord)
    assert "MAD" in res.letter_markdown
    steps = [s.step_name for s in res.trace]
    assert steps[0] == "intake" and steps[-1] == "arbiter"
    assert {"image_agent", "document_agent", "contract_rag", "fraud"} <= set(steps)


def test_estimate_in_foreign_currency_is_never_auto_paid(make_claim, nord):
    res = _decide(make_claim, nord, amount=1330, estimate=estimate_lines(total="1 330,00 EUR"))
    d = res.decision
    assert d.route == "human_review"
    assert d.eligible_amount == 0
    assert any("EUR" in issue for issue in res.evidence_store.consistency.issues)
