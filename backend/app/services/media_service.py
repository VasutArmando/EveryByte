"""Dog media uploads (images, GIFs, audio): validation, storage and DB access. Routes stay thin.

Files are stored by `storage`; the DB row (`DogMedia`) keeps only the relative path in `url`,
e.g. "dogs/42/3f9c...e1.jpg". Rows whose `url` is a full http(s) link (seeded / external media)
are left alone on disk operations."""
from dataclasses import dataclass

from fastapi import UploadFile
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.services.storage import is_external, storage
from database.models import Dog, DogMedia, MediaType

MB = 1024 * 1024
MAX_BYTES = {MediaType.IMAGE: 10 * MB, MediaType.GIF: 15 * MB, MediaType.AUDIO: 20 * MB}
MAX_VISUAL_PER_DOG = 10   # images + GIFs
MAX_AUDIO_PER_DOG = 3
MAX_FILES_PER_REQUEST = 10
ALLOWED_TEXT = "JPEG, PNG, WebP, GIF, MP3, WAV, OGG, M4A"
_READ_CAP = max(MAX_BYTES.values())


class DogNotFound(Exception):
    pass


class MediaNotFound(Exception):
    pass


class InvalidUpload(Exception):        # empty file, no files, too many files -> 400
    pass


class UnsupportedMediaType(Exception):  # -> 415
    pass


class MediaTooLarge(Exception):         # -> 413
    pass


class MediaLimitReached(Exception):     # dog already has too many files -> 409
    pass


@dataclass(frozen=True)
class _Format:
    media_type: MediaType
    ext: str


def detect_format(head: bytes) -> _Format | None:
    """Identifies the file from its first bytes ("magic numbers"). The client's filename and
    Content-Type are ignored because they can be anything. SVG is deliberately not allowed
    (it can carry JavaScript)."""
    if head.startswith(b"\xff\xd8\xff"):
        return _Format(MediaType.IMAGE, ".jpg")
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return _Format(MediaType.IMAGE, ".png")
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return _Format(MediaType.IMAGE, ".webp")
    if head[:6] in (b"GIF87a", b"GIF89a"):
        return _Format(MediaType.GIF, ".gif")
    if head[:4] == b"RIFF" and head[8:12] == b"WAVE":
        return _Format(MediaType.AUDIO, ".wav")
    if head.startswith(b"OggS"):
        return _Format(MediaType.AUDIO, ".ogg")
    if head[4:8] == b"ftyp" and head[8:12] in (b"M4A ", b"M4B "):
        return _Format(MediaType.AUDIO, ".m4a")
    if head.startswith(b"ID3") or (
        len(head) >= 2 and head[0] == 0xFF and head[1] & 0xE0 == 0xE0 and head[1] & 0x06
    ):  # MPEG audio frame sync, layer bits != 00
        return _Format(MediaType.AUDIO, ".mp3")
    return None


def _read_validated(upload: UploadFile) -> tuple[_Format, bytes]:
    name = upload.filename or "file"
    data = upload.file.read(_READ_CAP + 1)  # never reads more than the biggest limit + 1 byte
    if not data:
        raise InvalidUpload(f"{name}: file is empty")
    fmt = detect_format(data[:16])
    if fmt is None:
        raise UnsupportedMediaType(f"{name}: unsupported file type. Allowed: {ALLOWED_TEXT}")
    if len(data) > MAX_BYTES[fmt.media_type]:
        raise MediaTooLarge(
            f"{name}: too large, max {MAX_BYTES[fmt.media_type] // MB} MB for {fmt.media_type.value}")
    return fmt, data


def _check_limits(db: Session, dog_id: int, formats: list[_Format]) -> None:
    rows = db.execute(
        select(DogMedia.media_type, func.count())
        .where(DogMedia.dog_id == dog_id)
        .group_by(DogMedia.media_type)
    ).all()
    existing = {media_type: count for media_type, count in rows}
    visual = existing.get(MediaType.IMAGE, 0) + existing.get(MediaType.GIF, 0)
    audio = existing.get(MediaType.AUDIO, 0)
    new_audio = sum(f.media_type is MediaType.AUDIO for f in formats)
    new_visual = len(formats) - new_audio
    if visual + new_visual > MAX_VISUAL_PER_DOG:
        raise MediaLimitReached(
            f"A dog can have at most {MAX_VISUAL_PER_DOG} images/GIFs (currently {visual})")
    if audio + new_audio > MAX_AUDIO_PER_DOG:
        raise MediaLimitReached(
            f"A dog can have at most {MAX_AUDIO_PER_DOG} audio files (currently {audio})")


def add_media(db: Session, dog_id: int, uploads: list[UploadFile]) -> list[DogMedia]:
    """All-or-nothing: if any file is invalid, nothing is saved.
    New files go to the end (`sort_order`). If the dog has no primary media yet, the first
    uploaded *image* becomes primary (the profile picture)."""
    if db.get(Dog, dog_id) is None:
        raise DogNotFound(dog_id)
    if not uploads:
        raise InvalidUpload("No files were sent")
    if len(uploads) > MAX_FILES_PER_REQUEST:
        raise InvalidUpload(f"At most {MAX_FILES_PER_REQUEST} files per request")

    files = [_read_validated(u) for u in uploads]   # validate everything before writing anything
    _check_limits(db, dog_id, [fmt for fmt, _ in files])

    next_order = (db.scalar(
        select(func.max(DogMedia.sort_order)).where(DogMedia.dog_id == dog_id)) or 0) + 1
    needs_primary = db.scalar(
        select(DogMedia.id).where(DogMedia.dog_id == dog_id, DogMedia.is_primary)) is None

    saved_paths: list[str] = []
    items: list[DogMedia] = []
    try:
        for i, (fmt, data) in enumerate(files):
            path = storage.save(data, f"dogs/{dog_id}", fmt.ext)
            saved_paths.append(path)
            make_primary = needs_primary and fmt.media_type is MediaType.IMAGE
            needs_primary = needs_primary and not make_primary
            item = DogMedia(dog_id=dog_id, url=path, media_type=fmt.media_type,
                            is_primary=make_primary, sort_order=next_order + i)
            db.add(item)
            items.append(item)
        db.commit()
    except Exception:
        db.rollback()
        for path in saved_paths:   # don't leave orphan files on disk
            storage.delete(path)
        raise
    for item in items:
        db.refresh(item)  # loads id and created_at
    return items


def list_media(db: Session, dog_id: int, media_type: MediaType | None = None) -> list[DogMedia]:
    """In display order (sort_order, then id)."""
    if db.get(Dog, dog_id) is None:
        raise DogNotFound(dog_id)
    query = select(DogMedia).where(DogMedia.dog_id == dog_id)
    if media_type is not None:
        query = query.where(DogMedia.media_type == media_type)
    return list(db.scalars(query.order_by(DogMedia.sort_order, DogMedia.id)).all())


def get_media(db: Session, dog_id: int, media_id: int) -> DogMedia:
    item = db.get(DogMedia, media_id)
    if item is None or item.dog_id != dog_id:
        raise MediaNotFound(media_id)
    return item


def delete_media(db: Session, dog_id: int, media_id: int) -> None:
    """If the deleted item was the primary image, the next image (by sort_order) takes over."""
    item = db.get(DogMedia, media_id)
    if item is None or item.dog_id != dog_id:
        raise MediaNotFound(media_id)
    url, was_primary = item.url, item.is_primary
    db.delete(item)
    db.flush()  # delete first, so the "one primary per dog" index never sees two primaries
    if was_primary:
        successor = db.scalar(
            select(DogMedia)
            .where(DogMedia.dog_id == dog_id, DogMedia.media_type == MediaType.IMAGE)
            .order_by(DogMedia.sort_order, DogMedia.id)
            .limit(1))
        if successor is not None:
            successor.is_primary = True
    db.commit()
    if not is_external(url):
        storage.delete(url)  # after the commit, so a failed commit never loses the file


def delete_all_dog_files(dog_id: int) -> None:
    """Call this from a future delete-dog service, after the dog row is deleted
    (the DB cascade removes the dog_media rows)."""
    storage.delete_folder(f"dogs/{dog_id}")
