"""Daily question limits for the chatbot: per logged-in user, per IP for anonymous visitors,
plus one cap for the whole site (protects the Gemini quota).

Kept in memory: fine for one server process (`fastapi dev` / one worker). Counts reset at
midnight UTC (02:00 in Romania) and when the server restarts. With several workers, move the
counters to the database or Redis."""
import threading
from datetime import date, datetime, time, timedelta, timezone
from typing import Literal

from pydantic import BaseModel

USER_DAILY_LIMIT = 20   # logged-in users
ANON_DAILY_LIMIT = 10   # anonymous visitors, per IP
SITE_DAILY_LIMIT = 500  # all visitors together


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
_counts: dict[str, int] = {}
_site_count = 0


def now() -> datetime:
    return datetime.now(timezone.utc)


def _reset_if_new_day() -> None:
    global _day, _counts, _site_count
    today = now().date()
    if _day != today:
        _day, _counts, _site_count = today, {}, 0


def _resets_at() -> datetime:
    return datetime.combine(now().date() + timedelta(days=1), time.min, tzinfo=timezone.utc)


def _quota(key: str, limit: int) -> Quota:
    if _site_count >= SITE_DAILY_LIMIT:
        return Quota(remaining=0, limit=limit, resets_at=_resets_at(), status="site_limit")
    remaining = max(limit - _counts.get(key, 0), 0)
    return Quota(remaining=remaining, limit=limit, resets_at=_resets_at(),
                 status="ok" if remaining else "user_limit")


def check(key: str, limit: int) -> Quota:
    """Current quota, without using a question."""
    with _lock:
        _reset_if_new_day()
        return _quota(key, limit)


def consume(key: str, limit: int) -> Quota:
    """Uses one question or raises QuotaExceeded. Call BEFORE the AI call (so parallel
    requests can't slip past the limit), and `refund` if the AI call fails."""
    global _site_count
    with _lock:
        _reset_if_new_day()
        if _quota(key, limit).remaining == 0:
            raise QuotaExceeded(_quota(key, limit))
        _counts[key] = _counts.get(key, 0) + 1
        _site_count += 1
        return _quota(key, limit)


def refund(key: str, limit: int) -> Quota:
    """Gives the question back (the AI call failed, so it shouldn't cost the user)."""
    global _site_count
    with _lock:
        if _counts.get(key, 0) > 0:
            _counts[key] -= 1
            _site_count = max(_site_count - 1, 0)
        return _quota(key, limit)


def reset_all() -> None:
    """For tests."""
    global _day, _counts, _site_count
    with _lock:
        _day, _counts, _site_count = None, {}, 0
