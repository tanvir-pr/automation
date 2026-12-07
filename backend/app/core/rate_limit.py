"""Simple in-process rate limiter (best-effort on serverless)."""

from __future__ import annotations

import time
from collections import defaultdict, deque

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse, Response


class RateLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, *, limit: int = 30, window: int = 60) -> None:
        super().__init__(app)
        self.limit = limit
        self.window = window
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._paths = (
            "/api/v1/auth/login",
            "/api/v1/auth/signup-shop",
            "/api/v1/auth/accept-invite",
            "/api/v1/chat",
            "/api/v1/billing/sslcommerz/ipn",
        )

    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path.rstrip("/") or "/"
        limited = (
            path in self._paths
            or path.startswith("/api/v1/chat")
            or path.startswith("/api/v1/public/")
        )
        if not limited:
            return await call_next(request)

        client = request.client.host if request.client else "unknown"
        key = f"{client}:{path}"
        now = time.time()
        bucket = self._hits[key]
        while bucket and now - bucket[0] > self.window:
            bucket.popleft()
        if len(bucket) >= self.limit:
            return JSONResponse(
                {"detail": "Too many requests. Try again shortly.", "code": "rate_limited"},
                status_code=429,
            )
        bucket.append(now)
        return await call_next(request)
