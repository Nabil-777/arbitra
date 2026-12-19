from __future__ import annotations

import shutil
from pathlib import Path

import pytest
import yaml
from pydantic import ValidationError

from arbitra.agents.money import extract_total, parse_number
from arbitra.ontology import CoverageKey
from arbitra.packs.models import load_pack
from tests.conftest import PACKS_DIR


@pytest.mark.parametrize(
    ("text", "expected"),
    [
        ("Sous-total HT : 4 000,00 DH\nTVA 20% : 800,00 DH\nTotal TTC : 4 800,00 DH", (4800.0, "MAD")),
        ("Montant total TTC: 2400 EUR", (2400.0, "EUR")),
        ("TOTAL TTC (MAD) : 12.450,50", (12450.5, "MAD")),
        ("Net à payer : 1,550.00 MAD", (1550.0, "MAD")),
        ("Total : 8 500 Dhs", (8500.0, "MAD")),
        ("Montant TTC 3.200 درهم", (3200.0, "MAD")),
        ("Montant total TTC : 1.550 €", (1550.0, "EUR")),
        ("Total 12", None),
        ("Sous-total : 900 DH", None),
    ],
)
def test_extract_total(text, expected):
    got = extract_total(text)
    assert (got.amount, got.currency) == expected if expected else got is None


def test_ttc_beats_a_later_generic_total():
    text = "Total TTC : 4 800,00 DH\nTotal pieces : 3 000,00 DH"
    assert extract_total(text).amount == 4800.0


@pytest.mark.parametrize(
    ("raw", "value"),
    [("2400", 2400.0), ("1.550", 1550.0), ("12,5", 12.5), ("12 450,00", 12450.0), ("1,234,567.89", 1234567.89)],
)
def test_parse_number(raw, value):
    assert parse_number(raw) == pytest.approx(value)


def test_coverage_labels_are_accent_and_case_insensitive(nord):
    assert nord.normalize_coverages(["DOMMAGES COLLISION", "bris de glaces", "unknown"]) == [
        CoverageKey.COLLISION_DAMAGE,
        CoverageKey.GLASS,
    ]


def _copy_pack(tmp_path: Path, name: str = "demo-nord") -> Path:
    dst = tmp_path / name
    shutil.copytree(PACKS_DIR / name, dst)
    return dst


def _edit_yaml(pack_dir: Path, mutate) -> None:
    path = pack_dir / "pack.yaml"
    data = yaml.safe_load(path.read_text(encoding="utf-8"))
    mutate(data)
    path.write_text(yaml.safe_dump(data, allow_unicode=True), encoding="utf-8")


def test_pack_rejects_clause_missing_from_contract(tmp_path):
    pack_dir = _copy_pack(tmp_path)
    _edit_yaml(pack_dir, lambda d: d["clauses"].__setitem__("fraud_investigation", "Art. 99"))
    with pytest.raises(ValueError, match="Art. 99"):
        load_pack(pack_dir)


def test_pack_requires_mandatory_intents(tmp_path):
    pack_dir = _copy_pack(tmp_path)
    _edit_yaml(pack_dir, lambda d: d["clauses"].pop("evidence_required"))
    with pytest.raises(ValidationError, match="evidence_required"):
        load_pack(pack_dir)


def test_pack_rejects_inverted_thresholds(tmp_path):
    pack_dir = _copy_pack(tmp_path)
    _edit_yaml(pack_dir, lambda d: d["thresholds"].update(ambiguity=0.9, fraud_review=0.5))
    with pytest.raises(ValidationError, match="ambiguity"):
        load_pack(pack_dir)


def test_pack_rejects_unknown_keys(tmp_path):
    pack_dir = _copy_pack(tmp_path)
    _edit_yaml(pack_dir, lambda d: d.__setitem__("surprise", True))
    with pytest.raises(ValidationError):
        load_pack(pack_dir)
