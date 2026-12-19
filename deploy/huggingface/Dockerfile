# One-container public demo of Arbitra for Hugging Face Spaces (Docker SDK).
# Caddy on :7860 routes /auth to Keycloak and everything else to the portal;
# the API and Keycloak are only reachable inside the container.
# Build context: an export of the repository (see publish.py), not a production setup.

FROM node:22-bookworm-slim AS portal
WORKDIR /portal
COPY portal/package.json portal/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY portal/ ./
ENV NEXT_OUTPUT=standalone NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM quay.io/keycloak/keycloak:26.4 AS keycloak
COPY infra/keycloak/themes/arbitra /opt/keycloak/themes/arbitra
RUN /opt/keycloak/bin/kc.sh build --db=dev-file --http-relative-path=/auth

FROM caddy:2 AS caddy

FROM eclipse-temurin:21-jre-noble
RUN apt-get update \
 && apt-get install -y --no-install-recommends python3 python3-venv curl \
 && rm -rf /var/lib/apt/lists/*
COPY --from=node:22-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=caddy /usr/bin/caddy /usr/local/bin/caddy
COPY --from=keycloak --chown=1000:1000 /opt/keycloak /opt/keycloak

WORKDIR /app/backend
COPY backend/pyproject.toml ./
COPY backend/arbitra ./arbitra
COPY backend/arbitra_api ./arbitra_api
RUN python3 -m venv /opt/venv && /opt/venv/bin/pip install --no-cache-dir ".[dev]"
COPY backend/tests/__init__.py backend/tests/conftest.py ./tests/
COPY backend/scripts/seed_demo.py ./scripts/
COPY backend/models ./models
COPY packs /app/packs

COPY --from=portal /portal/.next/standalone /app/portal
COPY --from=portal /portal/.next/static /app/portal/.next/static

COPY infra/keycloak/arbitra-realm.json /app/infra/arbitra-realm.json
COPY deploy/huggingface/Caddyfile deploy/huggingface/entrypoint.sh deploy/huggingface/realm.py /app/deploy/

RUN mkdir -p /data && chown 1000:1000 /data
USER 1000
ENV PATH=/opt/venv/bin:$PATH PYTHONUNBUFFERED=1
EXPOSE 7860
CMD ["bash", "/app/deploy/entrypoint.sh"]
