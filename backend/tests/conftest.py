"""Synthetic fixtures: generated photos and estimates, so tests ship no third-party media."""

from __future__ import annotations

import os
from collections.abc import Callable
from pathlib import Path
from typing import Any

import numpy as np
import pytest
from PIL import Image, ImageFilter

from arbitra.packs.models import PolicyPack, discover_packs

os.environ.setdefault("ARBITRA_VISION", "heuristic")

PACKS_DIR = Path(__file__).resolve().parents[2] / "packs" / "insurers"


@pytest.fixture(scope="session")
def packs() -> dict[str, PolicyPack]:
    return discover_packs(PACKS_DIR)


@pytest.fixture(scope="session")
def nord(packs: dict[str, PolicyPack]) -> PolicyPack:
    return packs["demo-nord"]


@pytest.fixture(scope="session")
def sud(packs: dict[str, PolicyPack]) -> PolicyPack:
    return packs["demo-sud"]


def make_photo(path: Path, *, damage: float = 0.05, blur: bool = False, seed: int = 0) -> Path:
    """Textured grey 'car body' with a red damage patch covering ``damage`` of the frame."""
    rng = np.random.default_rng(seed)
    h, w = 360, 480
    arr = rng.integers(70, 180, size=(h, w, 3), dtype=np.uint8)
    if damage > 0:
        side = int((damage * h * w) ** 0.5)
        y0, x0 = (h - side) // 2, (w - side) // 2
        arr[y0 : y0 + side, x0 : x0 + side] = (215, 40, 40)
    img = Image.fromarray(arr, "RGB")
    if blur:
        img = img.filter(ImageFilter.GaussianBlur(12))
    img.save(path)
    return path


def make_estimate(path: Path, lines: list[str]) -> Path:
    import pymupdf

    doc = pymupdf.open()
    page = doc.new_page()
    y = 72
    for line in lines:
        page.insert_text((72, y), line, fontsize=11)
        y += 18
    doc.save(str(path))
    doc.close()
    return path


def estimate_lines(*, total: str, date: str = "2026-11-18", zone: str = "pare-chocs avant") -> list[str]:
    return [
        "DEVIS DE REPARATION",
        "Garage Exemple SARL - Casablanca",
        "Reference : DV-2026-0117",
        f"Date du devis : {date}",
        f"Zone endommagee : {zone}",
        "Sous-total HT : 99 999,00 DH",
        f"Total TTC : {total}",
    ]


ClaimFactory = Callable[..., tuple[dict[str, Any], Path]]


@pytest.fixture
def make_claim(tmp_path: Path) -> ClaimFactory:
    """Build a claim dict plus its attachments in ``tmp_path``."""

    def _make(
        *,
        policy_id: str = "NORD-AUTO-001",
        incident_type: str = "Collision",
        description: str = "Choc a basse vitesse sur le pare-chocs avant en stationnement.",
        incident_date: str = "2026-11-17",
        amount: float | None = 14400,
        photo: dict[str, Any] | None = None,
        estimate: list[str] | None = None,
        with_photo: bool = True,
        with_estimate: bool = True,
    ) -> tuple[dict[str, Any], Path]:
        attachments: list[str] = []
        if with_photo:
            make_photo(tmp_path / "front-bumper.png", **(photo or {}))
            attachments.append("front-bumper.png")
        if with_estimate:
            make_estimate(tmp_path / "devis.pdf", estimate or estimate_lines(total="14 400,00 DH"))
            attachments.append("devis.pdf")
        claim: dict[str, Any] = {
            "claim_id": "CLM-TEST-001",
            "policy_id": policy_id,
            "declared_at": "2026-11-18T09:00:00",
            "incident": {"date": incident_date, "type": incident_type, "description": description},
            "attachments": attachments,
        }
        if amount is not None:
            claim["estimated_amount"] = amount
        return claim, tmp_path

    return _make
