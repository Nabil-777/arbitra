"""Fill a running Arbitra API with demo claims for the two fictional insurers.

    python scripts/seed_demo.py --api http://localhost:8000 --nord-key ak_... --sud-key ak_...

Run from ``backend/``. Photos and estimates are generated, never downloaded.
"""

from __future__ import annotations

import argparse
import json
import sys
import tempfile
from pathlib import Path

import httpx

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from tests.conftest import PACKS_DIR, estimate_lines, make_estimate, make_photo  # noqa: E402

COLLISION = {"type": "Collision", "description": "Choc a basse vitesse sur le pare-chocs avant en stationnement."}

NORD_CASES = [
    dict(ref="NORD-26-0412", amount=14400, total="14 400,00 DH"),
    dict(ref="NORD-26-0413", amount=9800, total="9 800,00 DH", photo_seed=11),
    dict(ref="NORD-26-0414", amount=14400, total="92 000,00 DH", date="2026-11-02", zone="pare-chocs arriere", photo_seed=12),
    dict(ref="NORD-26-0415", amount=6200, estimate=False, photo_seed=13),
    dict(ref="NORD-26-0416", amount=7300, total="7 300,00 DH", blur=True, photo_seed=14),
    dict(ref="NORD-26-0417", amount=1330, total="1 330,00 EUR", photo_seed=15),
    dict(ref="NORD-26-0418", amount=14400, total="14 400,00 DH", photo_seed=0),  # reuses 0412's photo
    dict(ref="NORD-26-0419", amount=None, photo=False, estimate=False,
         incident={"type": "Panne mecanique", "description": "Panne moteur sur autoroute, aucun choc."}),
    dict(ref="NORD-26-0420", amount=11000, total="11 000,00 DH", policy="NORD-AUTO-003", photo_seed=16),
]
SUD_CASES = [
    dict(ref="SUD-26-1001", policy="SUD-2026-0042", amount=14400, total="14 400,00 DH", photo_seed=21),
    dict(ref="SUD-26-1002", policy="SUD-2026-0042", amount=8000, estimate=False, photo_seed=22,
         incident={"type": "Grele", "description": "Grele sur le capot et le toit."}),
]


def submit(client: httpx.Client, key: str, case: dict, work: Path, default_policy: str) -> None:
    files = []
    if case.get("photo", True):
        p = make_photo(work / f"{case['ref']}-front-bumper.png", seed=case.get("photo_seed", 0), blur=case.get("blur", False))
        files.append(("files", ("front-bumper.png", p.read_bytes(), "image/png")))
    if case.get("estimate", True):
        lines = estimate_lines(total=case["total"], date=case.get("date", "2026-11-18"), zone=case.get("zone", "pare-chocs avant"))
        p = make_estimate(work / f"{case['ref']}-devis.pdf", lines)
        files.append(("files", ("devis.pdf", p.read_bytes(), "application/pdf")))
    claim = {
        "external_ref": case["ref"],
        "policy_id": case.get("policy", default_policy),
        "incident": {"date": "2026-11-17", **case.get("incident", COLLISION)},
        "declared_at": "2026-11-18T09:30:00",
    }
    if case.get("amount"):
        claim["estimated_amount"] = case["amount"]
    r = client.post(
        "/v1/claims",
        data={"claim": json.dumps(claim)},
        files=files or None,
        headers={"Authorization": f"Bearer {key}", "Idempotency-Key": f"seed-{case['ref']}"},
    )
    print(f"{case['ref']}: {r.status_code}")
    r.raise_for_status()


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api", default="http://localhost:8000")
    ap.add_argument("--nord-key", required=True)
    ap.add_argument("--sud-key", required=True)
    args = ap.parse_args()
    with httpx.Client(base_url=args.api, timeout=120) as client, tempfile.TemporaryDirectory() as tmp:
        work = Path(tmp)
        for pack_id, key in (("demo-nord", args.nord_key), ("demo-sud", args.sud_key)):
            policies = json.loads((PACKS_DIR / pack_id / "policies.json").read_text(encoding="utf-8"))
            r = client.put("/v1/policies", json=policies, headers={"Authorization": f"Bearer {key}"})
            r.raise_for_status()
            print(f"{pack_id} policies: {r.json()}")
        for case in NORD_CASES:
            submit(client, args.nord_key, case, work, "NORD-AUTO-001")
        for case in SUD_CASES:
            submit(client, args.sud_key, case, work, "SUD-2026-0042")


if __name__ == "__main__":
    main()
