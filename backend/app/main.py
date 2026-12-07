from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text

from app.core.config import settings
from app.core.errors import register_exception_handlers
from app.core.rate_limit import RateLimitMiddleware
from app.core.security_headers import SecurityHeadersMiddleware
from app.db.session import AsyncSessionLocal
from app.mcp.http import McpApiKeyMiddleware, mcp_http_app
from app.mcp.server import mcp
from app.modules.auth.router import router as auth_router
from app.modules.automation.router import router as automation_router
from app.modules.billing.router import router as billing_router
from app.modules.branches.router import router as branches_router
from app.modules.chat.router import router as chat_router
from app.modules.commerce.router import router as commerce_router
from app.modules.commissions.router import router as commissions_router
from app.modules.customers.router import router as customers_router
from app.modules.expenses.router import router as expenses_router
from app.modules.logistics.router import router as logistics_router
from app.modules.money.router import router as money_router
from app.modules.ops.router import router as ops_router
from app.modules.platform.router import router as platform_router
from app.modules.products.router import router as products_router
from app.modules.public_api.router import router as public_router
from app.modules.reports.router import router as reports_router
from app.modules.sales.router import returns_router, router as sales_router
from app.modules.shifts.router import router as shifts_router
from app.modules.stock.router import purchases_router, stock_router
from app.modules.suppliers.router import router as suppliers_router
from app.modules.sync.router import router as sync_router

if settings.SENTRY_DSN:
    try:
        import sentry_sdk

        sentry_sdk.init(
            dsn=settings.SENTRY_DSN,
            environment=settings.ENVIRONMENT,
            traces_sample_rate=0.1,
        )
    except ImportError:
        pass


if settings.ENVIRONMENT == "production" and settings.REQUIRE_STRONG_JWT and settings.jwt_is_weak():
    raise RuntimeError("REFUSING BOOT: set a strong JWT_SECRET_KEY (24+ chars) in production")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    import os

    if settings.ENVIRONMENT == "production" and settings.jwt_is_weak():
        # Soft warn if REQUIRE_STRONG_JWT is false but still weak
        import logging

        logging.getLogger("uvicorn.error").warning(
            "JWT_SECRET_KEY looks weak — set REQUIRE_STRONG_JWT=true after rotating secrets"
        )

    if os.getenv("VERCEL") or os.getenv("SKIP_MCP_LIFESPAN") == "1":
        yield
        return
    async with mcp.session_manager.run():
        yield


_docs = None if settings.ENVIRONMENT == "production" else "/docs"
_redoc = None if settings.ENVIRONMENT == "production" else "/redoc"

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    docs_url=_docs,
    redoc_url=_redoc,
    lifespan=lifespan,
)

register_exception_handlers(app)

_cors_origins = [
    o.strip()
    for o in settings.CORS_ORIGINS.split(",")
    if o.strip() and o.strip() != "*.vercel.app"
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins or ["http://localhost:3000"],
    allow_origin_regex=r"https://.*\.vercel\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.add_middleware(RateLimitMiddleware, limit=40, window=60)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(McpApiKeyMiddleware)
app.include_router(auth_router)
app.include_router(billing_router)
app.include_router(platform_router)
app.include_router(public_router)
app.include_router(commerce_router)
app.include_router(products_router)
app.include_router(suppliers_router)
app.include_router(purchases_router)
app.include_router(stock_router)
app.include_router(expenses_router)
app.include_router(money_router)
app.include_router(customers_router)
app.include_router(sales_router)
app.include_router(returns_router)
app.include_router(shifts_router)
app.include_router(reports_router)
app.include_router(chat_router)
app.include_router(automation_router)
app.include_router(ops_router)
app.include_router(logistics_router)
app.include_router(commissions_router)
app.include_router(sync_router)
app.include_router(branches_router)
app.mount("/mcp", mcp_http_app)


@app.get("/health", tags=["system"])
async def health() -> dict[str, str]:
    db_status = "ok"
    try:
        async with AsyncSessionLocal() as session:
            await session.execute(text("SELECT 1"))
    except Exception as exc:  # noqa: BLE001
        db_status = f"error:{type(exc).__name__}"
    return {"status": "ok" if db_status == "ok" else "degraded", "app": settings.APP_NAME, "db": db_status}


@app.get("/", tags=["system"])
async def root() -> dict[str, str]:
    return {
        "message": "Dokan Assistant API",
        "docs": "/docs" if _docs else "disabled",
        "health": "/health",
        "mcp": "/mcp/",
    }
