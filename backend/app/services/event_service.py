"""Events & campaigns business logic + DB access."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.schemas.event import EventCreateRequest, EventUpdateRequest
from database.models import Event, User


class EventNotFound(Exception):
    pass


def list_events(
    db: Session,
    *,
    tag: str | None = None,
    limit: int = 50,
    offset: int = 0,
) -> tuple[list[Event], int]:
    filters = []
    if tag and tag.strip():
        filters.append(Event.tag.ilike(tag.strip()))

    total = db.scalar(select(func.count()).select_from(Event).where(*filters)) or 0
    events = db.scalars(
        select(Event)
        .where(*filters)
        .order_by(Event.starts_at.desc(), Event.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return list(events), total


def get_event(db: Session, event_id: int) -> Event | None:
    return db.get(Event, event_id)


def create_event(db: Session, admin: User, data: EventCreateRequest) -> Event:
    event = Event(created_by_id=admin.id, **data.model_dump())
    db.add(event)
    db.commit()
    db.refresh(event)
    return event


def update_event(db: Session, event_id: int, changes: EventUpdateRequest) -> Event:
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFound(event_id)
    for field, value in changes.model_dump(exclude_unset=True).items():
        if field in ("title", "starts_at") and value is None:
            continue
        setattr(event, field, value)
    db.commit()
    db.refresh(event)
    return event


def delete_event(db: Session, event_id: int) -> None:
    event = db.get(Event, event_id)
    if event is None:
        raise EventNotFound(event_id)
    db.delete(event)
    db.commit()
