FROM python:3.12-slim

ARG INSTALL_VISION=0

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 \
    ARBITRA_PACKS_DIR=/app/packs/insurers ARBITRA_STORAGE_DIR=/data/storage

WORKDIR /app/backend
COPY backend/pyproject.toml ./
COPY backend/arbitra ./arbitra
COPY backend/arbitra_api ./arbitra_api
RUN if [ "$INSTALL_VISION" = "1" ]; then \
      pip install --no-cache-dir ".[postgres,vision,ocr,worker]"; \
    else \
      pip install --no-cache-dir ".[postgres,worker]"; \
    fi

COPY backend/models ./models
COPY packs /app/packs

RUN useradd --system --uid 10001 arbitra && mkdir -p /data/storage && chown -R arbitra /data
USER arbitra
EXPOSE 8000
CMD ["uvicorn", "arbitra_api.main:app", "--host", "0.0.0.0", "--port", "8000"]
