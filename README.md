# Arbitra

**Explainable claim decisions for any insurer.** Arbitra turns an auto claim (photos, repair
estimate, declaration) into a decision draft — *covered / not covered / human review / fraud
review* — where every conclusion cites the evidence and the insurer's own contract clause behind it.

> Evolved from my HackShield 2026 hackathon entry (team project). This repository is a
> standalone rewrite by me: the decision engine was rebuilt to be insurer-agnostic.

## Why it is different

- **Multi-insurer by configuration, not code.** Each insurer ships a *policy pack*
  (`packs/insurers/<id>/pack.yaml` + its general conditions). The engine reasons in intents
  (`coverage_grant`, `evidence_required`, `fraud_investigation`, …) and the pack maps them to
  the insurer's numbering (`Art. 9`, `Art. 6.1`, …). Exclusions, required documents, thresholds
  and currency are per pack.
- **Traceable by construction.** Only modal agents read raw files; everything downstream reads a
  typed `EvidenceStore`. A citation validator rejects any decision citing something that is not
  in the store or misses its required clause.
- **Human in the loop.** The engine never pays across currencies, never treats a missing document
  as fraud, and routes every ambiguous or suspicious case to a person.

## Pipeline

```
intake ─▶ modal agents (parallel, fault-isolated) ─▶ EvidenceStore ─▶ contract RAG ─▶ consistency ─▶ fraud ─▶ arbiter ─▶ letter
          form · policy · vision · document/OCR · audio            (BM25 + char n-gram, pinned intent clauses)
```

| Component | What it does |
|---|---|
| Vision | 2 stages: COCO vehicle gate, then YOLO-seg fine-tuned on **VehiDE** (Apache 2.0, 13.9k images, 7 damage classes) |
| Document | PDF text + OCR fallback; multi-currency totals (MAD/DH/DHS/درهم, EUR/€), dates, damaged zone |
| Consistency | dates vs estimate, amount gap, zone mismatch photo↔estimate, EXIF, currency mismatch |
| Fraud | weighted explainable signals (noisy-OR) or calibrated logistic scorer |
| Arbiter | priority rules over the store; cites pack clauses by intent |

## Quick start

```bash
cd backend
uv venv && uv pip install -e ".[dev]"          # add ".[vision,ocr]" for YOLO + OCR
.venv/bin/python -m pytest -q
```

Two **fictional** insurers live in `packs/insurers/` (`demo-nord`, `demo-sud`); they have
different clause numbering, exclusions, deductibles and thresholds, and the tests run the same
claims through both.

## SaaS API

Multi-tenant REST API (FastAPI + SQLAlchemy, PostgreSQL in production). Each tenant is an
insurer bound to its policy pack; every query is scoped to the caller's tenant.

```bash
docker compose up -d --build
docker compose exec api python -m arbitra_api.cli create-tenant --name "Nord Assurances" --pack demo-nord
# -> prints an API key once (only its SHA-256 is stored)
```

| Endpoint | Scope | Purpose |
|---|---|---|
| `PUT /v1/policies` | `policies:write` | Bulk upsert insured policies; coverage labels validated against the pack |
| `POST /v1/claims` | `claims:write` | Multipart claim JSON + files → `202`, decided asynchronously. Supports `Idempotency-Key` |
| `GET /v1/claims?route=fraud_review` | `claims:read` | Review queues, paginated |
| `GET /v1/claims/{id}` · `/evidence` · `/letter` | `claims:read` | Decision, full EvidenceStore + trace, draft letter |
| `POST /v1/claims/{id}/review` | `reviews:write` | A human's final decision, audited |
| `DELETE /v1/claims/{id}` | `claims:write` | Erasure of claim, files and photo fingerprints |
| `GET /v1/pack` · `/v1/me` | any | Tenant's rules and key scopes |

Built-in safeguards: hashed API keys with scopes and revocation; foreign claim ids answer
`404`; uploads renamed on disk, type/size/count limits; reused photos detected by perceptual
hash **within a tenant only**; append-only audit trail; failed claims are kept and can be
reprocessed. Interactive docs at `/docs`.

## Roadmap

- [x] Insurer-agnostic engine, policy packs, multi-currency
- [x] SaaS API: tenants, scoped API keys, PostgreSQL, async processing, audit, erasure
- [ ] Queue worker (replace in-process background tasks), S3 storage, DB migrations (Alembic)
- [ ] Reviewer portal (Next.js) with Keycloak SSO / RBAC per insurer
- [ ] Moroccan regulatory layer (Loi 17-99, Loi 09-08 / CNDP) — rules sourced from official texts
- [ ] Evaluation dashboard: precision/recall on a labelled benchmark

## Data & models

- VehiDE — Apache 2.0 (Kaggle). Weights in `backend/models/` were trained with
  `backend/scripts/train_vehide_kaggle.ipynb`. Raw datasets are never committed.
- Demo insurers and contracts are fictional and written for this project.
