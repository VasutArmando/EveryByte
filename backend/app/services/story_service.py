"""Success stories business logic + DB access."""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.schemas.story import StoryCreateRequest, StoryUpdateRequest
from database.models import Dog, SuccessStory


class StoryNotFound(Exception):
    pass


class DogNotFound(Exception):
    pass


class DogAlreadyHasStory(Exception):
    pass


def _query():
    return select(SuccessStory).options(
        selectinload(SuccessStory.dog).selectinload(Dog.media)
    )


def list_stories(db: Session, *, published_only: bool = True) -> list[SuccessStory]:
    q = _query()
    if published_only:
        q = q.where(SuccessStory.published.is_(True))
    return list(db.scalars(q.order_by(SuccessStory.created_at.desc(), SuccessStory.id.desc())).all())


def get_story(db: Session, story_id: int) -> SuccessStory | None:
    return db.scalar(_query().where(SuccessStory.id == story_id))


def create_story(db: Session, data: StoryCreateRequest) -> SuccessStory:
    dog = db.get(Dog, data.dog_id)
    if dog is None:
        raise DogNotFound(data.dog_id)
    existing = db.scalar(select(SuccessStory.id).where(SuccessStory.dog_id == data.dog_id))
    if existing:
        raise DogAlreadyHasStory(data.dog_id)
    story = SuccessStory(**data.model_dump())
    db.add(story)
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise DogAlreadyHasStory(data.dog_id)
    return get_story(db, story.id)  # type: ignore[return-value]


def update_story(db: Session, story_id: int, changes: StoryUpdateRequest) -> SuccessStory:
    story = db.get(SuccessStory, story_id)
    if story is None:
        raise StoryNotFound(story_id)
    for field, value in changes.model_dump(exclude_unset=True).items():
        if value is not None:
            setattr(story, field, value)
    db.commit()
    return get_story(db, story_id)  # type: ignore[return-value]


def delete_story(db: Session, story_id: int) -> None:
    story = db.get(SuccessStory, story_id)
    if story is None:
        raise StoryNotFound(story_id)
    db.delete(story)
    db.commit()
