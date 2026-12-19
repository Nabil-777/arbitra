"""Claim file storage. Files are renamed on disk: user-supplied names never reach the filesystem."""

from __future__ import annotations

import hashlib
import re
import shutil
from dataclasses import dataclass
from pathlib import Path
from typing import Any, BinaryIO, Protocol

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


class S3Storage(LocalStorage):
    """Durable S3 / MinIO storage with local working cache for modal agents.

    Files are validated and saved locally first, then mirrored to ``s3://<bucket>/<prefix>/<tenant>/<claim>/<file>``.
    Requires ``pip install -e ".[s3]"`` (boto3).
    """

    def __init__(
        self,
        cache_root: Path,
        max_bytes: int,
        *,
        bucket: str,
        prefix: str = "claims",
        endpoint_url: str | None = None,
        region_name: str | None = None,
        client: Any | None = None,
    ) -> None:
        super().__init__(cache_root, max_bytes)
        self.bucket = bucket
        self.prefix = prefix.strip("/")
        if client is not None:
            self._s3 = client
        else:
            import boto3  # type: ignore[import-not-found]

            self._s3 = boto3.client("s3", endpoint_url=endpoint_url, region_name=region_name)

    def _key(self, tenant_id: str, claim_id: str, filename: str) -> str:
        prefix = f"{self.prefix}/" if self.prefix else ""
        return f"{prefix}{tenant_id}/{claim_id}/{filename}"

    def save(self, tenant_id: str, claim_id: str, index: int, name: str, stream: BinaryIO) -> StoredFile:
        stored = super().save(tenant_id, claim_id, index, name, stream)
        local_path = self.claim_dir(tenant_id, claim_id) / stored.stored_name
        self._s3.upload_file(str(local_path), self.bucket, self._key(tenant_id, claim_id, stored.stored_name))
        return stored

    def delete_claim(self, tenant_id: str, claim_id: str) -> None:
        super().delete_claim(tenant_id, claim_id)
        prefix = self._key(tenant_id, claim_id, "")
        resp = self._s3.list_objects_v2(Bucket=self.bucket, Prefix=prefix)
        keys = [{"Key": obj["Key"]} for obj in resp.get("Contents", [])]
        if keys:
            self._s3.delete_objects(Bucket=self.bucket, Delete={"Objects": keys})
