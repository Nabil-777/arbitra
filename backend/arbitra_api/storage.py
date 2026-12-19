"""Claim file storage. Files are renamed on disk: user-supplied names never reach the filesystem."""

from __future__ import annotations

import hashlib
import re
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO, Protocol

import filetype

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".wav", ".mp3", ".m4a", ".ogg"}
_IMAGE_MIMES = {
    ".jpg": {"image/jpeg"},
    ".jpeg": {"image/jpeg"},
    ".png": {"image/png"},
    ".webp": {"image/webp"},
}
_AUDIO_MIMES = {
    ".mp3": {"audio/mpeg", "audio/mp3"},
    ".m4a": {"audio/mp4", "audio/x-m4a", "video/mp4"},
    ".ogg": {"audio/ogg", "application/ogg"},
}


def _validate_header(ext: str, header: bytes, original: str) -> None:
    if ext == ".pdf":
        if not header.lstrip().startswith(b"%PDF-"):
            raise UploadRejected(f"file content is not a valid PDF: {original}")
        return
    if ext == ".wav":
        if len(header) < 12 or header[:4] != b"RIFF" or header[8:12] != b"WAVE":
            raise UploadRejected(f"file content is not a valid WAV audio: {original}")
        return
    guessed = filetype.guess(header)
    mime = guessed.mime if guessed else None
    if ext in _IMAGE_MIMES:
        if mime not in _IMAGE_MIMES[ext]:
            raise UploadRejected(f"file content does not match {ext}: {original}")
        return
    if ext in _AUDIO_MIMES:
        if mime not in _AUDIO_MIMES[ext]:
            raise UploadRejected(f"file content does not match {ext}: {original}")


class UploadRejected(ValueError):
    pass


@dataclass(frozen=True)
class StoredFile:
    original_name: str
    stored_name: str
    size_bytes: int
    sha256: str


class Storage(Protocol):
    def claim_dir(self, tenant_id: str, claim_id: str) -> Path: ...

    def save(self, tenant_id: str, claim_id: str, index: int, name: str, stream: BinaryIO) -> StoredFile: ...

    def delete_claim(self, tenant_id: str, claim_id: str) -> None: ...


def _safe_original(name: str) -> str:
    base = Path(name.replace("\\", "/")).name
    return re.sub(r"[^\w.\- ]", "_", base)[:200] or "file"


class LocalStorage:
    """``<root>/<tenant>/<claim>/<nn>-<slug>.<ext>``; swap for an S3 implementation in production."""

    def __init__(self, root: Path, max_bytes: int) -> None:
        self.root = root
        self.max_bytes = max_bytes

    def claim_dir(self, tenant_id: str, claim_id: str) -> Path:
        for part in (tenant_id, claim_id):
            if not re.fullmatch(r"[0-9a-f-]{36}", part):
                raise ValueError("invalid identifier")
        return self.root / tenant_id / claim_id

    def save(self, tenant_id: str, claim_id: str, index: int, name: str, stream: BinaryIO) -> StoredFile:
        original = _safe_original(name)
        ext = Path(original).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise UploadRejected(f"file type not allowed: {original}")
        # Keep a readable stem: the vision agent reads damage-zone hints from it.
        stem = re.sub(r"[^a-z0-9-]+", "-", Path(original).stem.lower()).strip("-")[:60] or "file"
        stored_name = f"{index:02d}-{stem}{ext}"
        target_dir = self.claim_dir(tenant_id, claim_id)
        target_dir.mkdir(parents=True, exist_ok=True)
        target = target_dir / stored_name

        digest, size = hashlib.sha256(), 0
        header = bytearray()
        with target.open("wb") as out:
            while chunk := stream.read(1024 * 1024):
                size += len(chunk)
                if size > self.max_bytes:
                    out.close()
                    target.unlink(missing_ok=True)
                    raise UploadRejected(f"file too large: {original} (max {self.max_bytes} bytes)")
                if len(header) < 4096:
                    header.extend(chunk[: 4096 - len(header)])
                digest.update(chunk)
                out.write(chunk)
        if size == 0:
            target.unlink(missing_ok=True)
            raise UploadRejected(f"empty file: {original}")
        try:
            _validate_header(ext, bytes(header), original)
        except UploadRejected:
            target.unlink(missing_ok=True)
            raise
        return StoredFile(original, stored_name, size, digest.hexdigest())

    def delete_claim(self, tenant_id: str, claim_id: str) -> None:
        shutil.rmtree(self.claim_dir(tenant_id, claim_id), ignore_errors=True)
