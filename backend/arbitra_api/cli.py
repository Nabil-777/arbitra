"""Operator CLI (tenant onboarding is deliberately not exposed over HTTP).

    python -m arbitra_api.cli create-tenant --name "Nord Assurances" --pack demo-nord
    python -m arbitra_api.cli issue-key --tenant <id> --name ci --scopes claims:read,claims:write
    python -m arbitra_api.cli revoke-key --key <key-id>
    python -m arbitra_api.cli list-tenants
"""

from __future__ import annotations

import argparse
import sys

from sqlalchemy import select

from arbitra.packs.models import discover_packs
from arbitra_api.config import get_settings
from arbitra_api.db import ApiKey, AuditEvent, Base, Tenant, make_engine, make_session_factory, utcnow
from arbitra_api.security import ALL_SCOPES, issue_key


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="arbitra-admin")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("create-tenant")
    p.add_argument("--name", required=True)
    p.add_argument("--pack", required=True, help="insurer id of a policy pack")
    p.add_argument("--id", help="fixed tenant UUID (to match an identity-provider attribute)")

    p = sub.add_parser("issue-key")
    p.add_argument("--tenant", required=True)
    p.add_argument("--name", required=True)
    p.add_argument("--scopes", default=",".join(ALL_SCOPES))

    p = sub.add_parser("revoke-key")
    p.add_argument("--key", required=True)

    sub.add_parser("list-tenants")
    args = parser.parse_args(argv)

    settings = get_settings()
    engine = make_engine(settings.database_url)
    Base.metadata.create_all(engine)
    with make_session_factory(engine)() as session:
        if args.cmd == "create-tenant":
            packs = discover_packs(settings.packs_dir)
            if args.pack not in packs:
                print(f"unknown pack {args.pack!r}; available: {', '.join(sorted(packs))}", file=sys.stderr)
                return 2
            if args.id and session.get(Tenant, args.id) is not None:
                print(f"tenant {args.id} already exists", file=sys.stderr)
                return 2
            tenant = Tenant(name=args.name, pack_id=args.pack, **({"id": args.id} if args.id else {}))
            session.add(tenant)
            session.flush()
            key, token = issue_key(session, tenant, "admin")
            session.add(AuditEvent(tenant_id=tenant.id, actor="cli", action="tenant.created"))
            session.commit()
            print(f"tenant_id={tenant.id}\nkey_id={key.id}\napi_key={token}\n(store the key now: it is not shown again)")

        elif args.cmd == "issue-key":
            tenant = session.get(Tenant, args.tenant)
            if tenant is None:
                print("tenant not found", file=sys.stderr)
                return 2
            scopes = [s.strip() for s in args.scopes.split(",") if s.strip()]
            key, token = issue_key(session, tenant, args.name, scopes)
            session.add(AuditEvent(tenant_id=tenant.id, actor="cli", action="key.issued", detail={"key_id": key.id}))
            session.commit()
            print(f"key_id={key.id}\napi_key={token}")

        elif args.cmd == "revoke-key":
            key = session.get(ApiKey, args.key)
            if key is None:
                print("key not found", file=sys.stderr)
                return 2
            key.revoked_at = utcnow()
            session.add(AuditEvent(tenant_id=key.tenant_id, actor="cli", action="key.revoked", detail={"key_id": key.id}))
            session.commit()
            print(f"revoked {key.id}")

        elif args.cmd == "list-tenants":
            for t in session.scalars(select(Tenant).order_by(Tenant.created_at)):
                print(f"{t.id}  {t.pack_id:<12} {'active' if t.active else 'inactive'}  {t.name}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
