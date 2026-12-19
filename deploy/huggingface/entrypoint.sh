#!/usr/bin/env bash
# Starts the demo: Keycloak, API (seeded with fictional claims), portal, Caddy.
# Every boot starts from a clean state with fresh secrets; nothing is persisted.
set -euo pipefail

PUBLIC_URL="${PUBLIC_URL:-https://${SPACE_HOST:?SPACE_HOST or PUBLIC_URL must be set}}"
ISSUER="$PUBLIC_URL/auth/realms/arbitra"
rand() { head -c 32 /dev/urandom | base64 | tr -d '/+=\n'; }
CLIENT_SECRET="$(rand)"
NORD=11111111-1111-4111-8111-111111111111
SUD=22222222-2222-4222-8222-222222222222

mkdir -p /opt/keycloak/data/import /data/storage
python3 /app/deploy/realm.py /app/infra/arbitra-realm.json /opt/keycloak/data/import/arbitra.json "$PUBLIC_URL" "$CLIENT_SECRET"

KC_BOOTSTRAP_ADMIN_USERNAME=admin KC_BOOTSTRAP_ADMIN_PASSWORD="$(rand)" \
  /opt/keycloak/bin/kc.sh start --optimized --import-realm \
  --http-enabled=true --http-host=127.0.0.1 --http-port=8080 \
  --hostname="$PUBLIC_URL/auth" --hostname-backchannel-dynamic=true \
  --proxy-headers=xforwarded --log-level=warn &

export ARBITRA_DATABASE_URL=sqlite:////data/arbitra.db ARBITRA_STORAGE_DIR=/data/storage \
  ARBITRA_PACKS_DIR=/app/packs/insurers ARBITRA_OIDC_ISSUER="$ISSUER" ARBITRA_OIDC_AUDIENCE=arbitra-api \
  ARBITRA_OIDC_JWKS_URL="http://127.0.0.1:8080/auth/realms/arbitra/protocol/openid-connect/certs"
cd /app/backend
uvicorn arbitra_api.main:app --host 127.0.0.1 --port 8000 --log-level warning &
until curl -sf http://127.0.0.1:8000/healthz >/dev/null; do sleep 0.5; done

key_for() { python3 -m arbitra_api.cli create-tenant --id "$1" --name "$2" --pack "$3" | sed -n 's/^api_key=//p'; }
NORD_KEY="$(key_for "$NORD" "Nord Assurances (démo)" demo-nord)"
SUD_KEY="$(key_for "$SUD" "Sud Mutuelle (démo)" demo-sud)"
python3 scripts/seed_demo.py --nord-key "$NORD_KEY" --sud-key "$SUD_KEY" >/dev/null
unset NORD_KEY SUD_KEY
echo "demo data seeded"

AUTH_URL="$PUBLIC_URL" AUTH_TRUST_HOST=true AUTH_SECRET="$(rand)" \
  AUTH_KEYCLOAK_ID=arbitra-portal AUTH_KEYCLOAK_SECRET="$CLIENT_SECRET" AUTH_KEYCLOAK_ISSUER="$ISSUER" \
  ARBITRA_API_URL=http://127.0.0.1:8000 ARBITRA_DEMO=1 HOSTNAME=127.0.0.1 PORT=3000 \
  node /app/portal/server.js &

caddy run --config /app/deploy/Caddyfile --adapter caddyfile &
echo "Arbitra demo on $PUBLIC_URL"
wait -n
echo "a demo process exited; stopping" >&2
exit 1
