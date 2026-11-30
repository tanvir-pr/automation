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

    # Comma-separated browser origins allowed for CORS (Vercel URL etc.)
    CORS_ORIGINS: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "http://localhost:3001,http://127.0.0.1:3001"
    )

    # Database (async for app; sync URL derived for Alembic)
    # Neon: paste the connection string; postgresql:// is rewritten to +asyncpg with SSL.
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/dokan_assistant"

    def model_post_init(self, __context: object) -> None:
        url = self.DATABASE_URL.strip()
        if url.startswith("postgres://"):
            url = "postgresql://" + url[len("postgres://") :]
        if url.startswith("postgresql://") and "+asyncpg" not in url and "+psycopg" not in url:
            url = url.replace("postgresql://", "postgresql+asyncpg://", 1)
        # Neon: asyncpg wants ssl=require; keep sslmode=require as-is for sync rewrite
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
        # psycopg3 uses sslmode=, not ssl=
        return url.replace("ssl=require", "sslmode=require")

    # Auth (wired in step 3)
    JWT_SECRET_KEY: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    DEFAULT_TRIAL_DAYS: int = 14
    REQUIRE_STRONG_JWT: bool = False
    # Comma-separated emails that can access /platform admin APIs
    PLATFORM_ADMIN_EMAILS: str = ""
    # Metered rates (BDT) used when plan overage rates are unset
    DEFAULT_SMS_RATE_BDT: float = 0.50
    DEFAULT_LLM_RATE_BDT: float = 0.20
    BILLING_DUE_DAYS: int = 5
    SSLCOMMERZ_IS_SANDBOX: bool = True

    # LLM / embedding (wired in steps 8–9)
    LLM_API_KEY: str = ""
    LLM_BASE_URL: str = ""
    LLM_MODEL: str = ""
    # gemini | mock — empty key falls back to mock
    EMBEDDING_PROVIDER: str = "gemini"
    EMBEDDING_API_KEY: str = ""  # defaults to LLM_API_KEY
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    EMBEDDING_BASE_URL: str = "https://generativelanguage.googleapis.com/v1beta"
    # Max cosine distance to accept a RAG hit (lower = closer). Mock embeddings are noisier.
    # Cosine distance threshold (0=identical). Mock vectors need a looser cutoff.
    RAG_MAX_DISTANCE: float = 0.72

    # MCP (wired in step 10)
    MCP_API_KEY: str = "change-me-mcp-key"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
