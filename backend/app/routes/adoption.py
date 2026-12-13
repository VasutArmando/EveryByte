from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import AwareDatetime
from sqlalchemy.orm import Session

from app.core.security import get_current_admin, get_current_user
from app.schemas.adoption import (AdoptionRequestCreate, AdoptionRequestListResponse,
                                  AdoptionRequestResponse, AdoptionRequestReview,
                                  VisitCreate, VisitDetailResponse, VisitStatus, VisitUpdate)
from app.services import adoption_service as svc
from database.models import AdoptionRequest, RequestStatus, User, Visit
from database.session import get_db

requests_router = APIRouter(prefix="/adoption-requests", tags=["adoption requests"])
visits_router = APIRouter(prefix="/visits", tags=["visits"])

_LOGIN = {401: {"description": "Missing, invalid or expired token"}}
_ADMIN = {**_LOGIN, 403: {"description": "Authenticated but not an admin"}}


def _http(exc: Exception) -> HTTPException:
    """Translates service errors to HTTP. Routes stay thin."""
    codes = {
        svc.NotFound: status.HTTP_404_NOT_FOUND,
        svc.Forbidden: status.HTTP_403_FORBIDDEN,
        svc.Conflict: status.HTTP_409_CONFLICT,
        svc.InvalidVisitTime: 422,
    }
    return HTTPException(codes[type(exc)], str(exc))


_SERVICE_ERRORS = (svc.NotFound, svc.Forbidden, svc.Conflict, svc.InvalidVisitTime)


# ======================================================== adoption requests
@requests_router.post(
    "",
    response_model=AdoptionRequestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Apply to adopt a dog (logged-in users)",
    responses={**_LOGIN, 404: {"description": "Dog not found"},
               409: {"description": "Dog not available, or you already applied"}},
)
def create_request(
    payload: AdoptionRequestCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> AdoptionRequest:
    """The online adoption form. `consent` must be `true` (personal data processing).
    Only dogs with status `available` accept requests."""
    try:
        return svc.create_request(db, user, payload)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)


@requests_router.get(
    "/me",
    response_model=list[AdoptionRequestResponse],
    summary="My adoption requests (logged-in users)",
    responses=_LOGIN,
)
def my_requests(
    db: Session = Depends(get_db), user: User = Depends(get_current_user),
) -> list[AdoptionRequest]:
    """Newest first, each with its dog, status and visits."""
    return svc.list_my_requests(db, user)


@requests_router.get(
    "",
    response_model=AdoptionRequestListResponse,
    summary="All adoption requests (admin only)",
    responses=_ADMIN,
)
def list_requests(
    status_: RequestStatus | None = Query(None, alias="status"),
    dog_id: int | None = None,
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> AdoptionRequestListResponse:
    """Oldest first (handle in order). Tip: `?status=pending` for the to-do list."""
    items, total = svc.list_requests(db, status=status_, dog_id=dog_id, limit=limit, offset=offset)
    return AdoptionRequestListResponse(items=items, total=total, limit=limit, offset=offset)


@requests_router.get(
    "/{request_id}",
    response_model=AdoptionRequestResponse,
    summary="One adoption request (the applicant or an admin)",
    responses={**_LOGIN, 404: {"description": "Not found (or not yours)"}},
)
def get_request(
    request_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user),
) -> AdoptionRequest:
    try:
        return svc.get_request(db, user, request_id)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)


@requests_router.patch(
    "/{request_id}",
    response_model=AdoptionRequestResponse,
    summary="Approve or reject a request (admin only)",
    responses={**_ADMIN, 404: {"description": "Request not found"},
               409: {"description": "Not pending, dog adopted, or another request approved"}},
)
def review_request(
    request_id: int,
    payload: AdoptionRequestReview,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> AdoptionRequest:
    """Only `pending` requests can be reviewed. **Approving sets the dog to `reserved`.**
    When the dog goes home, set it to `adopted` with `PATCH /dogs/{id}`."""
    try:
        return svc.review_request(db, admin, request_id, payload)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)


@requests_router.delete(
    "/{request_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Withdraw my pending request (applicant) or delete any request (admin)",
    responses={**_LOGIN, 403: {"description": "Not your request"},
               404: {"description": "Not found (or not yours)"},
               409: {"description": "Already reviewed"}},
)
def withdraw_request(
    request_id: int, db: Session = Depends(get_db), user: User = Depends(get_current_user),
) -> None:
    try:
        svc.withdraw_request(db, user, request_id)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)


@requests_router.post(
    "/{request_id}/visits",
    response_model=VisitDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Book a shelter visit for a request (the applicant or an admin)",
    responses={**_LOGIN, 404: {"description": "Request not found (or not yours)"},
               409: {"description": "Request rejected, or an upcoming visit already exists"},
               422: {"description": "Time missing a timezone, in the past, or too far ahead"}},
)
def schedule_visit(
    request_id: int,
    payload: VisitCreate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Visit:
    """Works for `pending` and `approved` requests, up to 60 days ahead. One upcoming visit
    per request at a time."""
    try:
        return svc.schedule_visit(db, user, request_id, payload)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)


# =================================================================== visits
@visits_router.get(
    "/me",
    response_model=list[VisitDetailResponse],
    summary="My visits (logged-in users)",
    responses=_LOGIN,
)
def my_visits(db: Session = Depends(get_db), user: User = Depends(get_current_user)) -> list[Visit]:
    return svc.list_my_visits(db, user)


@visits_router.get(
    "",
    response_model=list[VisitDetailResponse],
    summary="Visits calendar (admin only)",
    responses=_ADMIN,
)
def list_visits(
    date_from: AwareDatetime | None = Query(None, description="Inclusive, with timezone"),
    date_to: AwareDatetime | None = Query(None, description="Exclusive, with timezone"),
    status_: VisitStatus | None = Query(None, alias="status"),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> list[Visit]:
    """Ordered by time, each with the applicant and the dog.
    E.g. one day: `?date_from=2026-12-20T00:00:00+02:00&date_to=2026-12-21T00:00:00+02:00`."""
    return svc.list_visits(db, date_from=date_from, date_to=date_to, status=status_)


@visits_router.patch(
    "/{visit_id}",
    response_model=VisitDetailResponse,
    summary="Reschedule, complete or cancel a visit",
    responses={**_LOGIN, 403: {"description": "Applicants may only cancel"},
               404: {"description": "Visit not found (or not yours)"},
               409: {"description": "Visit already completed or cancelled"},
               422: {"description": "Invalid time"}},
)
def update_visit(
    visit_id: int,
    payload: VisitUpdate,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> Visit:
    """**Admins:** change `scheduled_at` and/or `status` (`completed`, `cancelled`).
    **Applicants:** can only send `{"status": "cancelled"}` for their own visit."""
    try:
        return svc.update_visit(db, user, visit_id, payload)
    except _SERVICE_ERRORS as exc:
        raise _http(exc)
