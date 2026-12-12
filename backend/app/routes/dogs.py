from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.schemas.dog import DogCreateRequest, DogResponse
from app.schemas.media import MediaResponse
from app.services import dog_service, media_service
from database.models import DogMedia, User
from database.session import get_db

router = APIRouter(prefix="/dogs", tags=["dogs"])

_AUTH_RESPONSES = {
    401: {"description": "Missing, invalid or expired token"},
    403: {"description": "Authenticated but not an admin"},
}


@router.post(
    "",
    response_model=DogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a dog (admin only)",
    responses=_AUTH_RESPONSES,
)
def create_dog(
    payload: DogCreateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> DogResponse:
    """Creates a dog with its full profile. Requires an **admin** bearer token.

    Invalid enum values, a malformed `approx_birth_date` or missing required fields
    return **422** with the offending field named in `detail`.

    To add photos, GIFs or audio, call `POST /dogs/{dog_id}/media` with the returned `id`."""
    return dog_service.create_dog(db, payload)


@router.post(
    "/{dog_id}/media",
    response_model=list[MediaResponse],
    status_code=status.HTTP_201_CREATED,
    summary="Upload images, GIFs or audio for a dog (admin only)",
    responses={
        **_AUTH_RESPONSES,
        400: {"description": "No files, an empty file, or too many files in one request"},
        404: {"description": "Dog not found"},
        409: {"description": "The dog already has the maximum number of files"},
        413: {"description": "A file is too large"},
        415: {"description": "Unsupported file type"},
    },
)
def upload_dog_media(
    dog_id: int,
    files: list[UploadFile] = File(
        description="One or more files (`multipart/form-data`, field name `files`). "
                    "Images: JPEG/PNG/WebP up to 10 MB. GIF up to 15 MB. "
                    "Audio: MP3/WAV/OGG/M4A up to 20 MB."),
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> list[DogMedia]:
    """The file type is detected from the file's content, not its name. Max 10 images/GIFs
    and 3 audio files per dog. If any file is rejected, **none** of them are saved.
    If the dog has no primary image yet, the first uploaded image becomes primary."""
    try:
        return media_service.add_media(db, dog_id, files)
    except media_service.DogNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    except media_service.InvalidUpload as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc))
    except media_service.UnsupportedMediaType as exc:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, str(exc))
    except media_service.MediaTooLarge as exc:
        raise HTTPException(413, str(exc))
    except media_service.MediaLimitReached as exc:
        raise HTTPException(status.HTTP_409_CONFLICT, str(exc))


@router.delete(
    "/{dog_id}/media/{media_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete one media file of a dog (admin only)",
    responses={**_AUTH_RESPONSES, 404: {"description": "Media not found for this dog"}},
)
def delete_dog_media(
    dog_id: int,
    media_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> None:
    try:
        media_service.delete_media(db, dog_id, media_id)
    except media_service.MediaNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Media not found for this dog")
