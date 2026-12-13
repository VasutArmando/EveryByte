"""Adoption requests and shelter visits: business rules + DB access. Routes stay thin.

Rules
- Any logged-in user can apply for an *available* dog, once per dog while a request is open.
- Only `pending` requests can be reviewed. Approving reserves the dog; a dog can have only one
  approved request at a time. Rejected/approved requests are kept as history.
- The applicant can withdraw a request while it is still pending (it is deleted).
- Visits belong to a request that is pending or approved, must be in the future, and a request
  has at most one upcoming scheduled visit."""
from datetime import datetime, timedelta, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.schemas.adoption import (AdoptionRequestCreate, AdoptionRequestReview, VisitCreate,
                                  VisitStatus, VisitUpdate)
from database.models import AdoptionRequest, Dog, DogStatus, RequestStatus, Role, User, Visit

MAX_DAYS_AHEAD = 60
RESERVATION_EXPIRY_DAYS = 7


class NotFound(Exception):          # -> 404 (also used when the user may not see the item)
    pass


class Forbidden(Exception):         # -> 403
    pass


class Conflict(Exception):          # -> 409, message is shown to the user
    pass


class InvalidVisitTime(Exception):  # -> 422
    pass


def _is_admin(user: User) -> bool:
    return user.role is Role.ADMIN


def _now() -> datetime:
    return datetime.now(timezone.utc)


def _request_query():
    return select(AdoptionRequest).options(
        selectinload(AdoptionRequest.dog).selectinload(Dog.media),
        selectinload(AdoptionRequest.user),
        selectinload(AdoptionRequest.visits),
    )


_ACTIVE_VISIT_STATUSES = (
    VisitStatus.PENDING.value,
    VisitStatus.APPROVED.value,
    VisitStatus.SCHEDULED.value,
)


def expire_stale_reservations(db: Session) -> int:
    """Releases dogs whose approved adoption request has not been completed within
    RESERVATION_EXPIRY_DAYS (7 days) AND has no active upcoming visit reservation."""
    now = _now()
    cutoff = now - timedelta(days=RESERVATION_EXPIRY_DAYS)
    stale = db.scalars(
        select(AdoptionRequest)
        .join(AdoptionRequest.dog)
        .where(
            AdoptionRequest.status == RequestStatus.APPROVED,
            Dog.status == DogStatus.RESERVED,
            AdoptionRequest.updated_at <= cutoff,
        )
        .options(selectinload(AdoptionRequest.dog), selectinload(AdoptionRequest.visits))
    ).all()
    if not stale:
        return 0
    expired = 0
    for req in stale:
        has_active_visit = any(
            v.status in _ACTIVE_VISIT_STATUSES and v.scheduled_at > now
            for v in req.visits
        )
        if has_active_visit:
            continue
        req.status = RequestStatus.REJECTED
        req.dog.status = DogStatus.AVAILABLE
        expired += 1
    if expired:
        db.commit()
    return expired


# ------------------------------------------------------------------ requests
def create_request(db: Session, user: User, data: AdoptionRequestCreate) -> AdoptionRequest:
    expire_stale_reservations(db)
    dog = db.get(Dog, data.dog_id)
    if dog is None:
        raise NotFound("Dog not found")
    if dog.status is not DogStatus.AVAILABLE:
        raise Conflict(f"This dog is {dog.status.value} and can't receive new requests")
    already = db.scalar(select(AdoptionRequest.id).where(
        AdoptionRequest.dog_id == dog.id,
        AdoptionRequest.user_id == user.id,
        AdoptionRequest.status.in_([RequestStatus.PENDING, RequestStatus.APPROVED]),
    ))
    if already:
        raise Conflict("You already have an open request for this dog")

    message = (data.message or "").strip() or None
    request = AdoptionRequest(dog_id=dog.id, user_id=user.id, message=message)
    db.add(request)
    db.commit()
    return get_request(db, user, request.id)


def get_request(db: Session, user: User, request_id: int) -> AdoptionRequest:
    expire_stale_reservations(db)
    request = db.scalar(_request_query().where(AdoptionRequest.id == request_id))
    if request is None or (request.user_id != user.id and not _is_admin(user)):
        raise NotFound("Adoption request not found")  # 404, not 403: don't reveal others' requests
    return request


def list_my_requests(db: Session, user: User) -> list[AdoptionRequest]:
    expire_stale_reservations(db)
    return list(db.scalars(
        _request_query()
        .join(AdoptionRequest.dog)
        .where(
            AdoptionRequest.user_id == user.id,
            Dog.status != DogStatus.ADOPTED,
        )
        .order_by(AdoptionRequest.created_at.desc(), AdoptionRequest.id.desc())
    ).all())


def list_requests(
    db: Session, *, status: RequestStatus | None = None, dog_id: int | None = None,
    limit: int = 20, offset: int = 0,
) -> tuple[list[AdoptionRequest], int]:
    expire_stale_reservations(db)
    filters = []
    if status is not None:
        filters.append(AdoptionRequest.status == status)
    if dog_id is not None:
        filters.append(AdoptionRequest.dog_id == dog_id)
    total = db.scalar(select(func.count()).select_from(AdoptionRequest).where(*filters)) or 0
    items = db.scalars(
        _request_query()
        .where(*filters)
        .order_by(AdoptionRequest.created_at.asc(), AdoptionRequest.id.asc())  # oldest first: FIFO
        .limit(limit)
        .offset(offset)
    ).all()
    return list(items), total


def review_request(
    db: Session, admin: User, request_id: int, data: AdoptionRequestReview,
) -> AdoptionRequest:
    request = get_request(db, admin, request_id)
    if request.status is not RequestStatus.PENDING:
        raise Conflict(f"Only pending requests can be reviewed (this one is {request.status.value})")

    if data.status is RequestStatus.APPROVED:
        dog = request.dog
        if dog.status is DogStatus.ADOPTED:
            raise Conflict("This dog is already adopted")
        other_approved = db.scalar(select(AdoptionRequest.id).where(
            AdoptionRequest.dog_id == dog.id,
            AdoptionRequest.status == RequestStatus.APPROVED,
            AdoptionRequest.id != request.id,
        ))
        if other_approved:
            raise Conflict("Another request for this dog is already approved")
        dog.status = DogStatus.RESERVED  # mark it adopted with PATCH /dogs/{id} once it goes home

    request.status = data.status
    request.reviewed_by_id = admin.id
    request.updated_at = _now()
    db.commit()
    return get_request(db, admin, request_id)


def withdraw_request(db: Session, user: User, request_id: int) -> None:
    request = get_request(db, user, request_id)
    if _is_admin(user):
        # Admins can delete any request; if it was holding a dog reserved, release the dog.
        if request.status is RequestStatus.APPROVED and request.dog.status is DogStatus.RESERVED:
            request.dog.status = DogStatus.AVAILABLE
        db.delete(request)
        db.commit()
        return

    if request.user_id != user.id:
        raise Forbidden("Only the applicant can withdraw a request")
    if request.status is not RequestStatus.PENDING:
        raise Conflict("Only pending requests can be withdrawn")
    db.delete(request)  # its visits are deleted too (cascade)
    db.commit()


# -------------------------------------------------------------------- visits
def _check_time(when: datetime) -> datetime:
    when = when.astimezone(timezone.utc)
    now = _now()
    if when <= now:
        raise InvalidVisitTime("scheduled_at must be in the future")
    if when > now + timedelta(days=MAX_DAYS_AHEAD):
        raise InvalidVisitTime(f"scheduled_at can be at most {MAX_DAYS_AHEAD} days ahead")
    return when


def schedule_visit(db: Session, user: User, request_id: int, data: VisitCreate) -> Visit:
    request = get_request(db, user, request_id)
    if request.user_id != user.id and not _is_admin(user):
        raise Forbidden("Only the applicant or an admin can schedule a visit")
    if request.status is RequestStatus.REJECTED:
        raise Conflict("Can't schedule a visit for a rejected request")
    when = _check_time(data.scheduled_at)
    upcoming = db.scalar(select(Visit.id).where(
        Visit.request_id == request.id,
        Visit.status.in_(_ACTIVE_VISIT_STATUSES),
        Visit.scheduled_at > _now(),
    ))
    if upcoming:
        raise Conflict("This request already has an upcoming visit; reschedule or cancel it first")
    initial_status = VisitStatus.APPROVED.value if _is_admin(user) else VisitStatus.PENDING.value
    visit = Visit(request_id=request.id, scheduled_at=when, status=initial_status)
    db.add(visit)
    db.commit()
    return _get_visit(db, visit.id)


def _visit_query():
    return select(Visit).options(
        selectinload(Visit.request).selectinload(AdoptionRequest.dog),
        selectinload(Visit.request).selectinload(AdoptionRequest.user),
    )


def _get_visit(db: Session, visit_id: int) -> Visit:
    visit = db.scalar(_visit_query().where(Visit.id == visit_id))
    if visit is None:
        raise NotFound("Visit not found")
    return visit


def list_my_visits(db: Session, user: User) -> list[Visit]:
    return list(db.scalars(
        _visit_query()
        .join(Visit.request)
        .where(AdoptionRequest.user_id == user.id)
        .order_by(Visit.scheduled_at.desc())
    ).all())


def list_visits(
    db: Session, *, date_from: datetime | None = None, date_to: datetime | None = None,
    status: VisitStatus | None = None,
) -> list[Visit]:
    query = _visit_query()
    if date_from is not None:
        query = query.where(Visit.scheduled_at >= date_from)
    if date_to is not None:
        query = query.where(Visit.scheduled_at < date_to)
    if status is not None:
        query = query.where(Visit.status == status.value)
    return list(db.scalars(query.order_by(Visit.scheduled_at.asc())).all())


def update_visit(db: Session, user: User, visit_id: int, data: VisitUpdate) -> Visit:
    visit = _get_visit(db, visit_id)
    is_owner = visit.request.user_id == user.id
    if not (is_owner or _is_admin(user)):
        raise NotFound("Visit not found")
    changes = data.model_dump(exclude_unset=True)
    if not _is_admin(user) and changes != {"status": VisitStatus.CANCELLED}:
        raise Forbidden('Applicants can only cancel a visit: send {"status": "cancelled"}')
    if visit.status not in _ACTIVE_VISIT_STATUSES:
        raise Conflict(f"This visit is already {visit.status}")
    if changes.get("scheduled_at") is not None:
        visit.scheduled_at = _check_time(changes["scheduled_at"])
    if changes.get("status") is not None:
        visit.status = changes["status"].value
    db.commit()
    return _get_visit(db, visit_id)
