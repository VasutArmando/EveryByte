"""Daily and monthly question limits for the chatbot: per logged-in user, per IP for anonymous
visitors, plus daily and monthly site-wide caps (protects the Gemini quota).

Limits are loaded from the `ai_config` table (singleton row id=1) so admins can tune them
at runtime without restarting the server. Usage counters are kept in memory (resets at
midnight UTC / first of the month UTC)."""
import threading
from datetime import date, datetime, time, timedelta, timezone
from typing import Literal

from pydantic import BaseModel
from sqlalchemy.orm import Session

from database.models import AIConfig

USER_DAILY_LIMIT = 20
ANON_DAILY_LIMIT = 10
SITE_DAILY_LIMIT = 500
SITE_MONTHLY_LIMIT = 10000


class Quota(BaseModel):
    remaining: int
    limit: int
    resets_at: datetime
    status: Literal["ok", "user_limit", "site_limit"]


class QuotaExceeded(Exception):
    def __init__(self, quota: Quota):
        self.quota = quota


_lock = threading.Lock()
_day: date | None = None
_month: tuple[int, int] | None = None
_counts: dict[str, int] = {}
_site_count = 0
_site_month_count = 0


def now() -> datetime:
    return datetime.now(timezone.utc)


def get_or_create_config(db: Session) -> AIConfig:
    cfg = db.get(AIConfig, 1)
    if cfg is None:
        cfg = AIConfig(
            id=1,
            user_daily_limit=USER_DAILY_LIMIT,
            anon_daily_limit=ANON_DAILY_LIMIT,
            site_daily_limit=SITE_DAILY_LIMIT,
            site_monthly_limit=SITE_MONTHLY_LIMIT,
        )
        db.add(cfg)
        db.commit()
        db.refresh(cfg)
    return cfg


def _reset_if_needed() -> None:
    global _day, _month, _counts, _site_count, _site_month_count
    today = now().date()
    cur_month = (today.year, today.month)
    if _day != today:
        _day, _counts, _site_count = today, {}, 0
    if _month != cur_month:
        _month, _site_month_count = cur_month, 0


def _resets_at() -> datetime:
    return datetime.combine(now().date() + timedelta(days=1), time.min, tzinfo=timezone.utc)


def _month_resets_at() -> datetime:
    today = now().date()
    year, month = (today.year + 1, 1) if today.month == 12 else (today.year, today.month + 1)
    return datetime(year, month, 1, 0, 0, tzinfo=timezone.utc)


def _quota(
    key: str,
    limit: int,
    *,
    site_daily_limit: int = SITE_DAILY_LIMIT,
    site_monthly_limit: int = SITE_MONTHLY_LIMIT,
) -> Quota:
    if _site_month_count >= site_monthly_limit:
        return Quota(remaining=0, limit=limit, resets_at=_month_resets_at(), status="site_limit")
    if _site_count >= site_daily_limit:
        return Quota(remaining=0, limit=limit, resets_at=_resets_at(), status="site_limit")
    remaining = max(limit - _counts.get(key, 0), 0)
    return Quota(
        remaining=remaining,
        limit=limit,
        resets_at=_resets_at(),
        status="ok" if remaining else "user_limit",
    )


def current_usage() -> tuple[int, int]:
    """Returns (site_daily_used, site_monthly_used)."""
    with _lock:
        _reset_if_needed()
        return _site_count, _site_month_count


def check(
    key: str,
    limit: int,
    *,
    site_daily_limit: int = SITE_DAILY_LIMIT,
    site_monthly_limit: int = SITE_MONTHLY_LIMIT,
) -> Quota:
    """Current quota, without using a question."""
    with _lock:
        _reset_if_needed()
        return _quota(
            key, limit,
            site_daily_limit=site_daily_limit,
            site_monthly_limit=site_monthly_limit,
        )


def consume(
    key: str,
    limit: int,
    *,
    site_daily_limit: int = SITE_DAILY_LIMIT,
    site_monthly_limit: int = SITE_MONTHLY_LIMIT,
) -> Quota:
    """Uses one question or raises QuotaExceeded."""
    global _site_count, _site_month_count
    with _lock:
        _reset_if_needed()
        current = _quota(
            key, limit,
            site_daily_limit=site_daily_limit,
            site_monthly_limit=site_monthly_limit,
        )
        if current.remaining == 0:
            raise QuotaExceeded(current)
        _counts[key] = _counts.get(key, 0) + 1
        _site_count += 1
        _site_month_count += 1
        return _quota(
            key, limit,
            site_daily_limit=site_daily_limit,
            site_monthly_limit=site_monthly_limit,
        )


def refund(
    key: str,
    limit: int,
    *,
    site_daily_limit: int = SITE_DAILY_LIMIT,
    site_monthly_limit: int = SITE_MONTHLY_LIMIT,
) -> Quota:
    """Gives the question back (the AI call failed, so it shouldn't cost the user)."""
    global _site_count, _site_month_count
    with _lock:
        if _counts.get(key, 0) > 0:
            _counts[key] -= 1
            _site_count = max(_site_count - 1, 0)
            _site_month_count = max(_site_month_count - 1, 0)
        return _quota(
            key, limit,
            site_daily_limit=site_daily_limit,
            site_monthly_limit=site_monthly_limit,
        )


def reset_all() -> None:
    """For tests."""
    global _day, _month, _counts, _site_count, _site_month_count
    with _lock:
        _day, _month, _counts, _site_count, _site_month_count = None, None, {}, 0, 0
