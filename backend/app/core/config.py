from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Dokan Assistant"
    APP_VERSION: str = "0.1.0"
    ENVIRONMENT: str = "development"
    DEBUG: bool = True

    CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:3001,http://127.0.0.1:3001"
    )

    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/dokan_assistant"

    def model_post_init(self, __context: object) -> None:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+asyncpg" not in url and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        if "neon.tech" in url:
            if "sslmode=" in url and "ssl=" not in url:
                url = url.replace("sslmode=require", "ssl=require")
            elif "ssl=" not in url and "sslmode=" not in url:
                url += ("&" if "?" in url else "?") + "ssl=require"
        object.__setattr__(self, "DATABASE_URL", url)

    @property
    def SYNC_DATABASE_URL(self) -> str:
        url = self.DATABASE_URL.replace("postgresql+asyncpg://", "postgresql+psycopg://", 1).replace(
            "postgres+asyncpg://", "postgresql+psycopg://", 1
        )
        return url.replace("ssl=require", "sslmode=require")

    JWT_SECRET_KEY: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    DEFAULT_TRIAL_DAYS: int = 30  # 1 month access on signup
    REQUIRE_STRONG_JWT: bool = False
    PLATFORM_ADMIN_EMAILS: str = ""
    DEFAULT_SMS_RATE_BDT: float = 0.50
    DEFAULT_LLM_RATE_BDT: float = 0.20
    BILLING_DUE_DAYS: int = 5
    SSLCOMMERZ_IS_SANDBOX: bool = True
    SSLCOMMERZ_STORE_ID: str = ""
    SSLCOMMERZ_STORE_PASSWORD: str = ""

    # Public URLs for payment callbacks / invite links
    API_PUBLIC_URL: str = "http://127.0.0.1:8000"
    FRONTEND_URL: str = "http://localhost:3000"
    SUPPORT_WHATSAPP: str = "https://wa.me/8801700000000"
    CRON_SECRET: str = "change-me-cron"

    # Email — resend | smtp | mock
    EMAIL_PROVIDER: str = "mock"
    EMAIL_API_KEY: str = ""
    EMAIL_FROM: str = "Dokan Assistant <noreply@example.com>"
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""

    # SMS — mock | http (generic BD gateway)
    SMS_PROVIDER: str = "mock"
    SMS_API_URL: str = ""
    SMS_API_KEY: str = ""
    SMS_SENDER_ID: str = "DOKAN"

    SENTRY_DSN: str = ""

    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    LLM_MODEL: str = ""
    EMBEDDING_PROVIDER: str = "gemini"
    EMBEDDING_API_KEY: str = ""
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_BASE_URL: str = "https://generativelanguage.googleapis.com/v1beta"
    RAG_MAX_DISTANCE: float = 0.72
    MCP_API_KEY: str = "change-me-mcp-key"

    def jwt_is_weak(self) -> bool:
        weak = {"", "change-me-in-production", "change-me", "secret", "jwt-secret"}
        return self.JWT_SECRET_KEY.strip().lower() in weak or len(self.JWT_SECRET_KEY) < 24


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
