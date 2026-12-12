from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.schemas.dog import DogCreateRequest, DogResponse
from app.services import dog_service
from database.models import User
from database.session import get_db

router = APIRouter(prefix="/dogs", tags=["dogs"])


@router.post(
    "",
    response_model=DogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a dog (admin only)",
    responses={
        401: {"description": "Missing, invalid or expired token"},
        403: {"description": "Authenticated but not an admin"},
    },
)
def create_dog(
    payload: DogCreateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> DogResponse:
    """Creates a dog with its full profile. Requires an **admin** bearer token.

    Invalid enum values, a malformed `approx_birth_date` or missing required fields
    return **422** with the offending field named in `detail`."""
    return dog_service.create_dog(db, payload)
