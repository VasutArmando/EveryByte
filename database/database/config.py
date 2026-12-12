"""Reads DATABASE_URL from the environment / the repo-root .env. No SQLAlchemy imports here."""
import os
from pathlib import Path

from dotenv import load_dotenv


def _find_env_file() -> Path | None:
    """Nearest .env walking up from this package (editable install => repo root),
    then up from the current working directory (works for non-editable installs)."""
    for start in (Path(__file__).resolve().parent, Path.cwd().resolve()):
        for folder in (start, *start.parents):
            candidate = folder / ".env"
            if candidate.is_file():
                return candidate
    return None


def _anchor_sqlite_path(url: str, base: Path) -> str:
    """sqlite:///./dev.db would otherwise resolve against whatever folder the process
    was started from (backend/, database/...). Anchor it to the .env location instead."""
    prefix = "sqlite:///"
    if not url.startswith(prefix):
        return url
    raw = url[len(prefix):]
    if not raw or raw.startswith(":memory:") or Path(raw).is_absolute() or raw.startswith("/"):
        return url
    return prefix + str((base / raw).resolve())


def get_database_url() -> str:
    env_file = _find_env_file()
    if env_file:
        load_dotenv(env_file, override=False)  # real environment variables win over .env
    url = os.getenv("DATABASE_URL")
    if not url:
        raise RuntimeError(
            "DATABASE_URL is not set. Put it in the repo-root .env file, e.g.\n"
            "DATABASE_URL=postgresql+psycopg://user:password@127.0.0.1:5432/adopt"
        )
    url = _anchor_sqlite_path(url, env_file.parent if env_file else Path.cwd())
    # Hosting providers (Azure, Heroku...) often hand out plain postgres:// URLs.
    for prefix in ("postgres://", "postgresql://"):
        if url.startswith(prefix):
            url = "postgresql+psycopg://" + url[len(prefix):]
    return url
