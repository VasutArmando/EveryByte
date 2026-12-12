"""Backend settings. Reads the repo-root .env (same file the database package uses);
real environment variables override it."""
from pathlib import Path

from pydantic import ValidationError, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# backend/app/core/config.py -> parents[3] is the repo root
ROOT_ENV = Path(__file__).resolve().parents[3] / ".env"
# backend/app/core/config.py -> parents[2] is backend/
BACKEND_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=ROOT_ENV, env_file_encoding="utf-8", extra="ignore")

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    # JSON list in .env, e.g. CORS_ORIGINS=["http://localhost:5173"]
    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:3000"]

    # ---- Uploaded media (dog photos, GIFs, audio)
    MEDIA_ROOT: Path = BACKEND_DIR / "media"   # folder on disk
    MEDIA_URL: str = "/media"                  # URL prefix the folder is served at
    # Prepended to media URLs. Empty -> relative URLs ("/media/..."); set e.g.
    # PUBLIC_BASE_URL=http://localhost:8000 if the frontend wants absolute URLs.
    PUBLIC_BASE_URL: str = ""

    # ---- Chatbot (Google Gemini). Optional, so the app still starts without a key.
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-3.5-flash-lite"

    @field_validator("SECRET_KEY")
    @classmethod
    def _secret_long_enough(cls, v: str) -> str:
        if len(v) < 32:
            raise ValueError("SECRET_KEY must be at least 32 characters")
        return v


try:
    settings = Settings()
except ValidationError as exc:  # friendlier than a raw pydantic traceback
    raise RuntimeError(
        "Invalid or missing SECRET_KEY. Add a line like this to the repo-root .env:\n"
        "  SECRET_KEY=<random string, 32+ chars>\n"
        'Generate one with:  python -c "import secrets; print(secrets.token_urlsafe(48))"'
    ) from exc
