from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.schemas.event import (EventCreateRequest, EventListResponse, EventResponse,
                               EventUpdateRequest)
from app.services import event_service
from database.models import Event, User
from database.session import get_db

router = APIRouter(prefix="/events", tags=["events"])

_ADMIN_RESPONSES = {
    401: {"description": "Missing, invalid or expired token"},
    403: {"description": "Authenticated but not an admin"},
}


@router.get(
    "",
    response_model=EventListResponse,
    summary="List shelter events and campaigns (public)",
)
def list_events(
    tag: str | None = Query(None, max_length=80, description="Optional tag filter"),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> EventListResponse:
    items, total = event_service.list_events(db, tag=tag, limit=limit, offset=offset)
    return EventListResponse(items=items, total=total, limit=limit, offset=offset)


@router.get(
    "/{event_id}",
    response_model=EventResponse,
    summary="Get one event (public)",
    responses={404: {"description": "Event not found"}},
)
def get_event(event_id: int, db: Session = Depends(get_db)) -> Event:
    event = event_service.get_event(db, event_id)
    if event is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
    return event


@router.post(
    "",
    response_model=EventResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create an event or campaign (admin only)",
    responses=_ADMIN_RESPONSES,
)
def create_event(
    payload: EventCreateRequest,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> Event:
    return event_service.create_event(db, admin, payload)


@router.patch(
    "/{event_id}",
    response_model=EventResponse,
    summary="Update an event or campaign (admin only)",
    responses={**_ADMIN_RESPONSES, 404: {"description": "Event not found"}},
)
def update_event(
    event_id: int,
    payload: EventUpdateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> Event:
    try:
        return event_service.update_event(db, event_id, payload)
    except event_service.EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")


@router.delete(
    "/{event_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an event or campaign (admin only)",
    responses={**_ADMIN_RESPONSES, 404: {"description": "Event not found"}},
)
def delete_event(
    event_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> None:
    try:
        event_service.delete_event(db, event_id)
    except event_service.EventNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Event not found")
