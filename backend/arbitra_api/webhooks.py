"""Signed outbound webhooks (HMAC-SHA256) for tenant event notifications."""

from __future__ import annotations

import hashlib
import hmac
import ipaddress
import json
import logging
import socket
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import sessionmaker

from arbitra_api.db import Webhook, utcnow

log = logging.getLogger("arbitra.webhooks")

WEBHOOK_EVENTS = ("claim.decided", "claim.reviewed", "claim.failed")


def validate_webhook_url(url: str, *, allow_local: bool = False) -> str:
    parsed = urllib.parse.urlparse(url.strip())
    if parsed.scheme not in {"http", "https"} or not parsed.netloc or not parsed.hostname:
        raise ValueError("webhook URL must be an absolute http(s) URL")
    if not allow_local:
        host = parsed.hostname.lower()
        if host in {"localhost", "127.0.0.1", "::1"} or host.endswith(".local"):
            raise ValueError("local/private webhook URLs are not permitted")
        try:
            ip = ipaddress.ip_address(host)
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise ValueError("private IP webhook URLs are not permitted")
        except ValueError as exc:
            if "private" in str(exc):
                raise
    return url.strip()


def sign_payload(secret: str, timestamp: str, body: bytes) -> str:
    msg = f"{timestamp}.".encode("utf-8") + body
    digest = hmac.new(secret.encode("utf-8"), msg, hashlib.sha256).hexdigest()
    return f"sha256={digest}"


def _deliver_one(
    session_factory: sessionmaker,
    webhook_id: str,
    url: str,
    secret: str,
    event: str,
    body: bytes,
    allow_local: bool,
) -> None:
    # Re-check resolved IP right before connecting to guard against DNS rebinding.
    if not allow_local:
        host = urllib.parse.urlparse(url).hostname or ""
        try:
            for _, _, _, _, sockaddr in socket.getaddrinfo(host, None):
                ip = ipaddress.ip_address(sockaddr[0])
                if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                    log.warning("blocked webhook %s resolving to private IP %s", webhook_id, ip)
                    return
        except OSError:
            pass

    status_code = 0
    for delay in (0.0, 1.0, 3.0):
        if delay:
            time.sleep(delay)
        ts = str(int(time.time()))
        req = urllib.request.Request(
            url,
            data=body,
            method="POST",
            headers={
                "Content-Type": "application/json",
                "User-Agent": "Arbitra-Webhooks/1.0",
                "X-Arbitra-Event": event,
                "X-Arbitra-Timestamp": ts,
                "X-Arbitra-Signature": sign_payload(secret, ts, body),
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                status_code = int(resp.status)
        except urllib.error.HTTPError as exc:
            status_code = int(exc.code)
        except Exception as exc:  # noqa: BLE001 - best-effort delivery with retry
            status_code = 0
            log.warning("webhook %s delivery attempt failed: %s", webhook_id, exc)
        if 200 <= status_code < 500 and status_code != 429:
            break

    with session_factory() as session:
        hook = session.get(Webhook, webhook_id)
        if hook is not None:
            hook.last_status = status_code
            hook.last_triggered_at = utcnow()
            session.commit()


def dispatch_event(
    session_factory: sessionmaker,
    tenant_id: str,
    event: str,
    data: dict[str, Any],
    *,
    allow_local: bool = False,
) -> int:
    """Queue best-effort HMAC-signed HTTP deliveries for all matching tenant webhooks."""
    with session_factory() as session:
        hooks = [
            (h.id, h.url, h.secret)
            for h in session.scalars(select(Webhook).where(Webhook.tenant_id == tenant_id, Webhook.active.is_(True)))
            if event in (h.events or [])
        ]
    if not hooks:
        return 0

    body = json.dumps(
        {"event": event, "tenant_id": tenant_id, "timestamp": utcnow().isoformat(), "data": data},
        ensure_ascii=False,
    ).encode("utf-8")

    for hook_id, url, secret in hooks:
        threading.Thread(
            target=_deliver_one,
            args=(session_factory, hook_id, url, secret, event, body, allow_local),
            daemon=True,
        ).start()
    return len(hooks)
