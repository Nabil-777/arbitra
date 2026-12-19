"""Claim file storage. Files are renamed on disk: user-supplied names never reach the filesystem."""

from __future__ import annotations

import hashlib
import re
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import BinaryIO, Protocol

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf", ".wav", ".mp3", ".m4a", ".ogg"}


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
        with target.open("wb") as out:
            while chunk := stream.read(1024 * 1024):
                size += len(chunk)
                if size > self.max_bytes:
                    out.close()
                    target.unlink(missing_ok=True)
                    raise UploadRejected(f"file too large: {original} (max {self.max_bytes} bytes)")
                digest.update(chunk)
                out.write(chunk)
        if size == 0:
            target.unlink(missing_ok=True)
            raise UploadRejected(f"empty file: {original}")
        return StoredFile(original, stored_name, size, digest.hexdigest())

    def delete_claim(self, tenant_id: str, claim_id: str) -> None:
        shutil.rmtree(self.claim_dir(tenant_id, claim_id), ignore_errors=True)
