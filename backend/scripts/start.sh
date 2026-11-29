#!/usr/bin/env sh
set -eu
# Railway / Docker entrypoint: migrate then serve
uv run alembic upgrade head
exec uv run uvicorn app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
