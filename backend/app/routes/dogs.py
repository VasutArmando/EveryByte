from datetime import date, datetime
from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.security import get_current_admin
from app.schemas.dog import (DogCreateRequest, DogListResponse, DogMatchItem, DogMatchRequest,
                             DogMatchResponse, DogResponse, DogUpdateRequest)
from app.schemas.media import MediaResponse
from app.services import chat_service, dog_service, media_service
from app.services.dog_service import DogSort
from database.models import (AgeGroup, CanStayAlone, CoatType, Compatibility, DogMedia, DogSize,
                             DogStatus, EnergyLevel, MediaType, MedicalRecord, Sex, Temperament,
                             User, YardRequirement)
from database.session import get_db

router = APIRouter(prefix="/dogs", tags=["dogs"])

_AUTH_RESPONSES = {
    401: {"description": "Missing, invalid or expired token"},
    403: {"description": "Authenticated but not an admin"},
}


@router.get(
    "",
    response_model=DogListResponse,
    summary="List dogs (public)",
)
def list_dogs(
    status_: list[DogStatus] | None = Query(
        None, alias="status",
        description="Repeat to combine, e.g. `?status=available&status=reserved`. "
                    "Default: available + reserved (adopted dogs are hidden)."),
    size: DogSize | None = None,
    sex: Sex | None = None,
    age_group: AgeGroup | None = None,
    temperament: Temperament | None = None,
    energy_level: EnergyLevel | None = None,
    compatibility: Compatibility | None = None,
    can_stay_alone: CanStayAlone | None = None,
    coat_type: CoatType | None = Query(
        None, description="`hairless_hypoallergenic` for allergy-friendly dogs"),
    yard_requirement: YardRequirement | None = None,
    q: str | None = Query(
        None, max_length=80, description="Search in name, breed, identification and box number"),
    sort: DogSort = Query(
        DogSort.NEWEST,
        description="`newest`, `oldest`, `name`, or `longest_stay` (earliest capture date first; "
                    "use it to highlight dogs waiting the longest)"),
    limit: int = Query(20, ge=1, le=100),
    offset: int = Query(0, ge=0),
    db: Session = Depends(get_db),
) -> DogListResponse:
    """Compact cards for the browse page, each with its `primary_image`. All filters are
    optional and combine with AND. Use `total`, `limit` and `offset` for pagination."""
    statuses = status_ or [DogStatus.AVAILABLE, DogStatus.RESERVED]
    dogs, total = dog_service.list_dogs(
        db, statuses=statuses, size=size, sex=sex, age_group=age_group, temperament=temperament,
        energy_level=energy_level, compatibility=compatibility, can_stay_alone=can_stay_alone,
        coat_type=coat_type, yard_requirement=yard_requirement, q=q, sort=sort,
        limit=limit, offset=offset)
    return DogListResponse(items=dogs, total=total, limit=limit, offset=offset)


@router.post(
    "/match",
    response_model=DogMatchResponse,
    summary="Match available dogs to adopter lifestyle quiz (public)",
)
def match_dogs(
    payload: DogMatchRequest,
    limit: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
) -> DogMatchResponse:
    """Scores and ranks available dogs based on the 5-question compatibility quiz."""
    ranked, total = dog_service.match_dogs(db, payload, limit=limit)
    return DogMatchResponse(
        items=[DogMatchItem(dog=dog, score=score, reasons=reasons) for dog, score, reasons in ranked],
        total_evaluated=total,
    )


@router.get(
    "/{dog_id}",
    response_model=DogResponse,
    summary="Get one dog with all its media (public)",
    responses={404: {"description": "Dog not found"}},
)
def get_dog(dog_id: int, db: Session = Depends(get_db)) -> DogResponse:
    """Full profile for the detail page. `media` holds every image, GIF and audio clip in
    display order; filter by `media_type` on the frontend (e.g. a gallery and an audio player)."""
    dog = dog_service.get_dog(db, dog_id)
    if dog is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    return dog


@router.post(
    "",
    response_model=DogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a dog (admin only)",
    responses={**_AUTH_RESPONSES,
               409: {"description": "A dog with this identification_number already exists"}},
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
    try:
        return dog_service.create_dog(db, payload)
    except dog_service.DuplicateIdentificationNumber:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "A dog with this identification number already exists")


@router.patch(
    "/{dog_id}",
    response_model=DogResponse,
    summary="Update a dog / change its status (admin only)",
    responses={
        **_AUTH_RESPONSES,
        404: {"description": "Dog not found"},
        409: {"description": "Another dog already has this identification_number"},
    },
)
def update_dog(
    dog_id: int,
    payload: DogUpdateRequest,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> DogResponse:
    """Send **only the fields that change**, e.g. `{"status": "adopted"}` or
    `{"description": "...", "box_number": "B 12"}`. Same validation as creating a dog.
    Optional fields (description, markings, ...) can be cleared with `null`;
    required ones (name, breed, enums, booleans, status) can't."""
    try:
        return dog_service.update_dog(db, dog_id, payload)
    except dog_service.DogNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    except dog_service.DuplicateIdentificationNumber:
        raise HTTPException(
            status.HTTP_409_CONFLICT, "A dog with this identification number already exists")


@router.delete(
    "/{dog_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a dog (admin only)",
    responses={
        **_AUTH_RESPONSES,
        404: {"description": "Dog not found"},
        409: {"description": "Dog has adoption history; set its status to adopted instead"},
    },
)
def delete_dog(
    dog_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> None:
    """Permanently deletes the dog together with its media (database rows **and** uploaded
    files), medical records and success story. Meant for dogs added by mistake.

    Dogs with adoption requests can't be deleted (**409**): keep the history and mark the
    dog as `adopted` instead."""
    try:
        dog_service.delete_dog(db, dog_id)
    except dog_service.DogNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    except dog_service.DogHasAdoptionHistory:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "This dog has adoption history and can't be deleted. Mark it as adopted instead.")


@router.get(
    "/{dog_id}/media",
    response_model=list[MediaResponse],
    summary="List a dog's media (public)",
    responses={404: {"description": "Dog not found"}},
)
def list_dog_media(
    dog_id: int,
    media_type: MediaType | None = Query(
        None, description="Only `image`, `gif` or `audio`. Omit for all."),
    db: Session = Depends(get_db),
) -> list[DogMedia]:
    """In display order. Each item's `url` can be used directly in `<img>` / `<audio>`
    (prefix it with the API address if it starts with `/`)."""
    try:
        return media_service.list_media(db, dog_id, media_type)
    except media_service.DogNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")


@router.get(
    "/{dog_id}/media/{media_id}",
    response_model=MediaResponse,
    summary="Get one media item (public)",
    responses={404: {"description": "Media not found for this dog"}},
)
def get_dog_media(dog_id: int, media_id: int, db: Session = Depends(get_db)) -> DogMedia:
    try:
        return media_service.get_media(db, dog_id, media_id)
    except media_service.MediaNotFound:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Media not found for this dog")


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


class SocialCaptionResponse(BaseModel):
    caption: str
    source: str


@router.post(
    "/{dog_id}/social-caption",
    response_model=SocialCaptionResponse,
    summary="Generate a Romanian Facebook/Instagram adoption caption (admin only)",
    responses={**_AUTH_RESPONSES, 404: {"description": "Dog not found"}},
)
def generate_social_caption(
    dog_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> SocialCaptionResponse:
    dog = dog_service.get_dog(db, dog_id)
    if dog is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    caption, source = chat_service.generate_social_caption(dog)
    return SocialCaptionResponse(caption=caption, source=source)


# ============================================================ medical records
class MedicalRecordCreate(BaseModel):
    record_date: date
    type: str = Field(min_length=1, max_length=50, examples=["Vaccinare"])
    notes: str | None = Field(default=None, max_length=2000)

    model_config = ConfigDict(extra="forbid")


class MedicalRecordResponse(BaseModel):
    id: int
    dog_id: int
    record_date: date
    type: str
    notes: str | None = None
    recorded_by_id: int | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


@router.get(
    "/{dog_id}/medical-records",
    response_model=list[MedicalRecordResponse],
    summary="List a dog's medical history (public)",
    responses={404: {"description": "Dog not found"}},
)
def list_medical_records(dog_id: int, db: Session = Depends(get_db)) -> list[MedicalRecord]:
    dog = dog_service.get_dog(db, dog_id)
    if dog is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    return list(db.scalars(
        select(MedicalRecord)
        .where(MedicalRecord.dog_id == dog_id)
        .order_by(MedicalRecord.record_date.desc(), MedicalRecord.id.desc())
    ).all())


@router.post(
    "/{dog_id}/medical-records",
    response_model=MedicalRecordResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Add a medical record entry for a dog (admin only)",
    responses={**_AUTH_RESPONSES, 404: {"description": "Dog not found"}},
)
def create_medical_record(
    dog_id: int,
    payload: MedicalRecordCreate,
    db: Session = Depends(get_db),
    admin: User = Depends(get_current_admin),
) -> MedicalRecord:
    dog = dog_service.get_dog(db, dog_id)
    if dog is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Dog not found")
    rec = MedicalRecord(
        dog_id=dog_id,
        recorded_by_id=admin.id,
        record_date=payload.record_date,
        type=payload.type.strip(),
        notes=(payload.notes or "").strip() or None,
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return rec


@router.delete(
    "/{dog_id}/medical-records/{record_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a medical record entry (admin only)",
    responses={**_AUTH_RESPONSES, 404: {"description": "Medical record not found"}},
)
def delete_medical_record(
    dog_id: int,
    record_id: int,
    db: Session = Depends(get_db),
    _admin: User = Depends(get_current_admin),
) -> None:
    rec = db.scalar(
        select(MedicalRecord).where(
            MedicalRecord.id == record_id, MedicalRecord.dog_id == dog_id
        )
    )
    if rec is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Înregistrarea medicală nu a fost găsită.")
    db.delete(rec)
    db.commit()
