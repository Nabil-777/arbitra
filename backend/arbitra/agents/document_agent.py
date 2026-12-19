"""Document Agent — reads TXT/PDF (+ RapidOCR fallback) and extracts structured repair estimate evidence."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

from arbitra.intake import parse_iso_date
from arbitra.agents.money import extract_total
from arbitra.ontology import extract_zones, normalize_text
from arbitra.schemas import AttachmentKind, CanonicalAttachment, ErrorState, EvidenceItem

_DATE_LINE_RE = re.compile(
    r"(?:date(?:\s*du\s*devis)?|estimate\s*date|issued)\s*[:=：-]?\s*([0-9]{4}-[0-9]{2}-[0-9]{2}|[0-9]{2}/[0-9]{2}/[0-9]{4})",
    re.IGNORECASE,
)
_REF_RE = re.compile(r"(?:reference|ref)\s*[:=：-]?\s*([A-Z0-9-]+)", re.IGNORECASE)
_ZONE_LABELS = ("zone endommagee", "zone", "damaged area", "reparation", "partie endommagee")


def _zone_line(text: str) -> str | None:
    """Value of the first 'Zone : ...' style line (label, then ':' or '='), accent-insensitive."""
    for line in text.splitlines():
        match = re.match(r"^\s*([^:=：]{2,40}?)\s*[:=：]\s*(\S.*)$", line)
        if match and normalize_text(match.group(1)) in _ZONE_LABELS:
            return match.group(2).strip()
    return None


_RAPID_OCR_INSTANCE: object | None = None


def _get_rapid_ocr():
    global _RAPID_OCR_INSTANCE
    if _RAPID_OCR_INSTANCE is None:
        from rapidocr_onnxruntime import RapidOCR

        _RAPID_OCR_INSTANCE = RapidOCR()
    return _RAPID_OCR_INSTANCE


def _read_document_text(path: Path) -> tuple[str, str]:
    """Return (extracted_text, extraction_method) across TXT and PDF (+ RapidOCR for scans)."""
    ext = path.suffix.lower()
    if ext in {".txt", ".md"}:
        return path.read_text(encoding="utf-8").strip(), "plain_text"

    if ext == ".pdf":
        import pymupdf as fitz

        doc = fitz.open(str(path))
        pages_text = [page.get_text("text").strip() for page in doc]
        joined = "\n".join(p for p in pages_text if p).strip()
        if joined:
            doc.close()
            return joined, "pymupdf_text"

        try:
            ocr = _get_rapid_ocr()
            ocr_lines: list[str] = []
            for page in doc:
                pix = page.get_pixmap(dpi=150)
                result, _ = ocr(pix.tobytes("png"))
                if result:
                    ocr_lines.extend(line[1] for line in result if len(line) >= 2)
            doc.close()
            raw_ocr = "\n".join(ocr_lines).strip()
            normalized = raw_ocr.replace("：", ":").replace("，", ",").replace("．", ".")
            return normalized, "rapidocr"
        except Exception:
            doc.close()
            return "", "pdf_empty"

    return "", "unsupported"


def run_document_agent(
    attachments: list[CanonicalAttachment],
) -> tuple[list[EvidenceItem], list[ErrorState]]:
    """Extract structured repair estimate amount, date, and zone from document attachments."""
    evidences: list[EvidenceItem] = []
    errors: list[ErrorState] = []

    doc_atts = [a for a in attachments if a.declared_kind == AttachmentKind.PDF]
    for idx, att in enumerate(doc_atts, start=1):
        suffix = "" if idx == 1 else f"-{idx}"
        fname = Path(att.raw_path).name

        if not att.exists or att.error is not None:
            err = att.error or ErrorState.EXTRACTION_FAILED
            if err not in errors:
                errors.append(err)
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-error{suffix}",
                    source_type="pdf",
                    source_ref=fname,
                    claim=f"Piece documentaire {fname} inutilisable ({err.value}).",
                    confidence=1.0,
                    attributes={"error": err.value, "usable": False},
                )
            )
            continue

        try:
            text, method = _read_document_text(Path(att.resolved_path))
        except Exception as exc:
            if ErrorState.EXTRACTION_FAILED not in errors:
                errors.append(ErrorState.EXTRACTION_FAILED)
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-error{suffix}",
                    source_type="pdf",
                    source_ref=fname,
                    claim=f"Echec de lecture du document {fname} ({type(exc).__name__}).",
                    confidence=1.0,
                    attributes={"error": ErrorState.EXTRACTION_FAILED.value, "usable": False},
                )
            )
            continue

        if not text:
            if ErrorState.EXTRACTION_FAILED not in errors:
                errors.append(ErrorState.EXTRACTION_FAILED)
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-error{suffix}",
                    source_type="pdf",
                    source_ref=fname,
                    claim=f"Aucun texte exploitable extrait du document {fname}.",
                    confidence=1.0,
                    attributes={"error": ErrorState.EXTRACTION_FAILED.value, "usable": False},
                )
            )
            continue

        ref_match = _REF_RE.search(text)
        doc_ref = ref_match.group(1) if ref_match else None
        base_conf = 0.99 if method in {"plain_text", "pymupdf_text"} else 0.88
        try:
            doc_sha256 = hashlib.sha256(Path(att.resolved_path).read_bytes()).hexdigest()[:16]
        except OSError:
            doc_sha256 = None

        total = extract_total(text)
        amount = total.amount if total else None
        if amount is not None:
            amt_attrs = {
                "amount": amount,
                "currency": total.currency,
                "reference": doc_ref,
                "extraction_method": method,
            }
            if doc_sha256:
                amt_attrs["doc_sha256"] = doc_sha256
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-estimate-amount{suffix}",
                    source_type="pdf",
                    source_ref=f"{fname}#Montant total TTC",
                    claim=f"Le devis de réparation ({fname}) indique un montant de {amount:.2f} {total.currency or '(devise inconnue)'}.",
                    confidence=base_conf,
                    attributes=amt_attrs,
                )
            )
        else:
            if ErrorState.EXTRACTION_FAILED not in errors:
                errors.append(ErrorState.EXTRACTION_FAILED)

        date_match = _DATE_LINE_RE.search(text)
        est_date = parse_iso_date(date_match.group(1)) if date_match else None
        if est_date is not None:
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-estimate-date{suffix}",
                    source_type="pdf",
                    source_ref=f"{fname}#Date du devis",
                    claim=f"Le devis de réparation ({fname}) est daté du {est_date.isoformat()}.",
                    confidence=base_conf,
                    attributes={
                        "estimate_date": est_date.isoformat(),
                        "reference": doc_ref,
                        "extraction_method": method,
                    },
                )
            )

        zone_value = _zone_line(text)
        zone_source = zone_value or text
        zones = extract_zones(zone_source)
        if not zones and zone_value:
            zone_source = text
            zones = extract_zones(zone_source)
        if zones:
            evidences.append(
                EvidenceItem(
                    evidence_id=f"ev-pdf-repair-zone{suffix}",
                    source_type="pdf",
                    source_ref=f"{fname}#Zone",
                    claim=(
                        f"Le devis ({fname}) porte sur la zone : "
                        f"{', '.join(z.value for z in zones)}."
                    ),
                    confidence=round(base_conf - 0.02, 2),
                    attributes={
                        "zones": [z.value for z in zones],
                        "raw_zone_text": zone_source.strip()[:120],
                        "extraction_method": method,
                    },
                )
            )

    return evidences, errors
