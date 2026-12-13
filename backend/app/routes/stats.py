from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.services import adoption_service
from database.models import (AdoptionRequest, AgeGroup, Dog, DogSize, DogStatus, Event,
                             RequestStatus, User)
from database.session import get_db

router = APIRouter(prefix="/admin", tags=["admin"])

_RO_MONTHS = [
    "ian.", "feb.", "mar.", "apr.", "mai", "iun.",
    "iul.", "aug.", "sep.", "oct.", "nov.", "dec.",
]


class MonthlyActivityPoint(BaseModel):
    month: str
    label: str
    requests: int
    approved: int
    adoptions: int


class AdminStatsResponse(BaseModel):
    dogs_by_status: dict[str, int]
    dogs_by_size: dict[str, int]
    dogs_by_age_group: dict[str, int]
    total_dogs: int
    avg_stay_days: float | None
    long_stay_count: int
    requests_by_status: dict[str, int]
    total_requests: int
    approval_rate_pct: float
    adoption_conversion_rate_pct: float
    monthly_activity: list[MonthlyActivityPoint]
    total_users: int
    total_events: int


def _last_n_months(now: datetime, n: int = 6) -> list[tuple[int, int]]:
    months: list[tuple[int, int]] = []
    y, m = now.year, now.month
    for _ in range(n):
        months.append((y, m))
        m -= 1
        if m == 0:
            m = 12
            y -= 1
    months.reverse()
    return months


@router.get(
    "/stats",
    response_model=AdminStatsResponse,
    summary="Shelter & adoption analytics (admin only)",
)
def get_admin_stats(
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdminStatsResponse:
    adoption_service.expire_stale_reservations(db)
    now = datetime.now(timezone.utc)
    today = now.date()

    dogs = list(db.scalars(select(Dog)).all())
    requests = list(db.scalars(select(AdoptionRequest)).all())
    total_users = len(db.scalars(select(User.id)).all())
    total_events = len(db.scalars(select(Event.id)).all())

    dogs_by_status = {s.value: 0 for s in DogStatus}
    dogs_by_size = {s.value: 0 for s in DogSize}
    dogs_by_age_group = {a.value: 0 for a in AgeGroup}

    stay_days_list: list[int] = []
    long_stay_count = 0

    for d in dogs:
        dogs_by_status[d.status.value] = dogs_by_status.get(d.status.value, 0) + 1
        dogs_by_size[d.size.value] = dogs_by_size.get(d.size.value, 0) + 1
        dogs_by_age_group[d.age_group.value] = dogs_by_age_group.get(d.age_group.value, 0) + 1
        if d.status in (DogStatus.AVAILABLE, DogStatus.RESERVED) and d.intake_date is not None:
            days = max(0, (today - d.intake_date).days)
            stay_days_list.append(days)
            if days >= 365:
                long_stay_count += 1

    avg_stay_days = (
        round(sum(stay_days_list) / len(stay_days_list), 1)
        if stay_days_list
        else None
    )

    requests_by_status = {s.value: 0 for s in RequestStatus}
    for r in requests:
        requests_by_status[r.status.value] = requests_by_status.get(r.status.value, 0) + 1

    reviewed = requests_by_status["approved"] + requests_by_status["rejected"]
    approval_rate_pct = round((requests_by_status["approved"] / reviewed) * 100, 1) if reviewed else 0.0
    adoption_conversion_rate_pct = (
        round((dogs_by_status["adopted"] / len(dogs)) * 100, 1) if dogs else 0.0
    )

    # Monthly activity over last 6 months
    months = _last_n_months(now, 6)
    req_counts = {ym: 0 for ym in months}
    app_counts = {ym: 0 for ym in months}
    adopt_counts = {ym: 0 for ym in months}

    for r in requests:
        ym = (r.created_at.year, r.created_at.month)
        if ym in req_counts:
            req_counts[ym] += 1
        if r.status is RequestStatus.APPROVED:
            uym = (r.updated_at.year, r.updated_at.month)
            if uym in app_counts:
                app_counts[uym] += 1

    for d in dogs:
        if d.status is DogStatus.ADOPTED:
            uym = (d.updated_at.year, d.updated_at.month)
            if uym in adopt_counts:
                adopt_counts[uym] += 1

    monthly_activity = [
        MonthlyActivityPoint(
            month=f"{y}-{m:02d}",
            label=f"{_RO_MONTHS[m - 1]} {y}",
            requests=req_counts[(y, m)],
            approved=app_counts[(y, m)],
            adoptions=adopt_counts[(y, m)],
        )
        for (y, m) in months
    ]

    return AdminStatsResponse(
        dogs_by_status=dogs_by_status,
        dogs_by_size=dogs_by_size,
        dogs_by_age_group=dogs_by_age_group,
        total_dogs=len(dogs),
        avg_stay_days=avg_stay_days,
        long_stay_count=long_stay_count,
        requests_by_status=requests_by_status,
        total_requests=len(requests),
        approval_rate_pct=approval_rate_pct,
        adoption_conversion_rate_pct=adoption_conversion_rate_pct,
        monthly_activity=monthly_activity,
        total_users=total_users,
        total_events=total_events,
    )
