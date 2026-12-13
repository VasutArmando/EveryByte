from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.core.security import get_current_admin, get_optional_user
from app.schemas.story import (StoryCreateRequest, StoryListResponse, StoryResponse,
                               StoryUpdateRequest)
from app.services import story_service
from database.models import Role, SuccessStory, User
from database.session import get_db

router = APIRouter(prefix="/stories", tags=["success stories"])

_ADMIN_RESPONSES = {
    401: {"description": "Missing, invalid or expired token"},
    403: {"description": "Authenticated but not an admin"},
}


@router.get(
    "",
    response_model=StoryListResponse,
    summary="List success stories (public: published only; admins may pass include_unpublished=true)",
)
def list_stories(
    include_unpublished: bool = Query(False),
    db: Session = Depends(get_db),
    user: User | None = Depends(get_optional_user),
) -> StoryListResponse:
    is_admin = user is not None and user.role is Role.ADMIN
    items = story_service.list_stories(db, published_only=not (include_unpublished and is_admin))
    return StoryListResponse(items=items, total=len(items))


@router.post(
    "",
    response_model=StoryResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a success story for a dog (admin only)",
    responses={**_ADMIN_RESPONSES, 404: {"description": "Dog not found"},
               409: {"description": "This dog already has a success story"}},
)
def create_story(
    payload: StoryCreateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> SuccessStory:
    try:
        return story_service.create_story(db, payload)
    except story_service.DogNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    except story_service.DogAlreadyHasStory:
        raise HTTPException(status.HTTP_409_CONFLICT, "Acest câine are deja o poveste de succes.")


@router.patch(
    "/{story_id}",
    response_model=StoryResponse,
    summary="Update a success story (admin only)",
    responses={**_ADMIN_RESPONSES, 404: {"description": "Story not found"}},
)
def update_story(
    story_id: int,
    payload: StoryUpdateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> SuccessStory:
    try:
        return story_service.update_story(db, story_id, payload)
    except story_service.StoryNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Povestea de succes nu a fost găsită.")


@router.delete(
    "/{story_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a success story (admin only)",
    responses={**_ADMIN_RESPONSES, 404: {"description": "Story not found"}},
)
def delete_story(
    story_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> None:
    try:
        story_service.delete_story(db, story_id)
    except story_service.StoryNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Povestea de succes nu a fost găsită.")
