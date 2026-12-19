"""Money extraction from repair estimates: multi-currency (MAD first), FR/EN number formats.

Strategy: scan every "<label> ... <number> [<currency>]" occurrence, then prefer the
strongest label (total TTC > net à payer > total > montant). A "sous-total" never wins.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

# Currency tokens -> ISO code. Order matters for the alternation (longest first).
_CURRENCY_TOKENS: dict[str, str] = {
    "dirhams": "MAD",
    "dirham": "MAD",
    "درهم": "MAD",
    "mad": "MAD",
    "dhs": "MAD",
    "dh": "MAD",
    "euros": "EUR",
    "euro": "EUR",
    "eur": "EUR",
    "€": "EUR",
}
_CUR_ALT = "|".join(re.escape(t) for t in sorted(_CURRENCY_TOKENS, key=len, reverse=True))

# A number: digits with optional thousands groups (space, nbsp, narrow nbsp, dot, comma) and decimals.
_NUM = r"\d{1,3}(?:[ \u00a0\u202f.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?"

# (priority, label regex). Lower priority number wins.
_LABELS: list[tuple[int, str]] = [
    (0, r"(?:montant\s+)?total\s+ttc|montant\s+ttc|total\s+toutes\s+taxes"),
    (1, r"net\s+[àa]\s+payer|total\s+[àa]\s+payer|amount\s+due"),
    (2, r"montant\s+total|grand\s+total|total"),
    (3, r"montant|amount|estimate"),
]

_SUBTOTAL_RE = re.compile(r"sous[-\s]?total|subtotal|total\s+ht\b|montant\s+ht\b", re.IGNORECASE)


@dataclass(frozen=True)
class MoneyMatch:
    amount: float
    currency: str | None
    label_priority: int
    position: int


def parse_number(raw: str) -> float | None:
    """Parse '12 450,00' / '12.450,00' / '12,450.00' / '1.550' / '2400' into a positive float."""
    s = re.sub(r"[ \u00a0\u202f]", "", raw.strip())
    if not s:
        return None
    last_dot, last_comma = s.rfind("."), s.rfind(",")
    if last_dot >= 0 and last_comma >= 0:
        dec = "," if last_comma > last_dot else "."
        thousands = "." if dec == "," else ","
        s = s.replace(thousands, "").replace(dec, ".")
    elif last_dot >= 0 or last_comma >= 0:
        sep = "." if last_dot >= 0 else ","
        tail = s.rsplit(sep, 1)[1]
        # One separator followed by exactly 3 digits, or several separators: thousands grouping.
        if s.count(sep) > 1 or len(tail) == 3:
            s = s.replace(sep, "")
        else:
            s = s.replace(sep, ".")
    try:
        value = float(s)
    except ValueError:
        return None
    return value if value > 0 else None


def _scan(text: str) -> list[MoneyMatch]:
    found: list[MoneyMatch] = []
    for priority, label in _LABELS:
        pattern = re.compile(
            rf"(?P<label>\b(?:{label}))\b[^\S\r\n]*(?:\((?:{_CUR_ALT})\))?[^\S\r\n]*[:=：-]?[^\S\r\n]*"
            rf"(?P<pre>{_CUR_ALT})?[^\S\r\n]*(?P<num>{_NUM})[^\S\r\n]*(?P<post>{_CUR_ALT})?(?![\w])",
            re.IGNORECASE,
        )
        for m in pattern.finditer(text):
            line_start = text.rfind("\n", 0, m.start()) + 1
            if _SUBTOTAL_RE.search(text[line_start:m.end()]):
                continue
            amount = parse_number(m.group("num"))
            if amount is None:
                continue
            token = (m.group("post") or m.group("pre") or "").lower()
            # A currency in the label, e.g. "Total TTC (MAD) : 4 800"
            if not token:
                in_label = re.search(rf"\(({_CUR_ALT})\)", m.group(0), re.IGNORECASE)
                token = in_label.group(1).lower() if in_label else ""
            found.append(MoneyMatch(amount, _CURRENCY_TOKENS.get(token), priority, m.start()))
    return found


def detect_document_currency(text: str) -> str | None:
    """Most frequent currency token in the document, or None."""
    counts: dict[str, int] = {}
    for m in re.finditer(rf"(?<![\w])({_CUR_ALT})(?![\w])", text, re.IGNORECASE):
        code = _CURRENCY_TOKENS[m.group(1).lower()]
        counts[code] = counts.get(code, 0) + 1
    return max(counts, key=lambda k: counts[k]) if counts else None


def extract_total(text: str) -> MoneyMatch | None:
    """Best total amount in an estimate. Bare numbers need a strong label (TTC / net à payer)."""
    doc_currency = detect_document_currency(text)
    candidates = []
    for m in _scan(text):
        currency = m.currency or doc_currency
        if currency is None and m.label_priority > 1:
            continue  # "Total 12" with no currency anywhere is too weak to trust
        candidates.append(MoneyMatch(m.amount, currency, m.label_priority, m.position))
    if not candidates:
        return None
    # Strongest label first; among equals, the last occurrence (totals sit at the bottom).
    return min(candidates, key=lambda c: (c.label_priority, -c.position))
