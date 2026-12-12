import enum
from datetime import date
from typing import TYPE_CHECKING

from sqlalchemy import (Boolean, Column, Date, Enum, ForeignKey, Index, Integer,
                        String, Table, Text, UniqueConstraint, text)
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from database.base import Base, IntPKMixin, TimestampMixin

if TYPE_CHECKING:
    from database.models.adoption import AdoptionRequest
    from database.models.content import SuccessStory
    from database.models.medical import MedicalRecord


class DogStatus(str, enum.Enum):
    AVAILABLE = "available"
    RESERVED = "reserved"
    ADOPTED = "adopted"


class MediaType(str, enum.Enum):
    IMAGE = "image"   # static picture (jpg, png, webp...)
    GIF = "gif"       # animated


dog_traits = Table(
    "dog_traits",
    Base.metadata,
    Column("dog_id", ForeignKey("dogs.id", ondelete="CASCADE"), primary_key=True),
    Column("trait_id", ForeignKey("traits.id", ondelete="CASCADE"), primary_key=True),
)


class Trait(IntPKMixin, Base):
    __tablename__ = "traits"
    name: Mapped[str] = mapped_column(String(50), unique=True)
    category: Mapped[str | None] = mapped_column(String(50))
    dogs: Mapped[list["Dog"]] = relationship(secondary=dog_traits, back_populates="traits")


class Dog(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "dogs"

    box_number: Mapped[str] = mapped_column(String(20))
    name: Mapped[str] = mapped_column(String(80))
    sex: Mapped[str] = mapped_column(String(10))
    age_months: Mapped[int | None] = mapped_column(Integer)
    size: Mapped[str | None] = mapped_column(String(20))
    breed: Mapped[str | None] = mapped_column(String(80))
    status: Mapped[DogStatus] = mapped_column(
        Enum(DogStatus, native_enum=False, length=20, values_callable=lambda e: [m.value for m in e]),
        default=DogStatus.AVAILABLE,
        index=True,
    )
    sterilized: Mapped[bool] = mapped_column(Boolean, default=False)
    intake_date: Mapped[date | None] = mapped_column(Date)
    description: Mapped[str | None] = mapped_column(Text)

    # Children owned by the dog: removing a dog (or an item from the list) deletes them.
    media: Mapped[list["DogMedia"]] = relationship(
        back_populates="dog",
        cascade="all, delete-orphan",
        order_by="DogMedia.sort_order, DogMedia.id",
    )
    medical_records: Mapped[list["MedicalRecord"]] = relationship(
        back_populates="dog", cascade="all, delete-orphan"
    )
    success_story: Mapped["SuccessStory | None"] = relationship(
        back_populates="dog", cascade="all, delete-orphan", uselist=False
    )
    traits: Mapped[list[Trait]] = relationship(secondary=dog_traits, back_populates="dogs")
    # No delete cascade: a dog with adoption history can't be hard-deleted; mark it ADOPTED instead.
    adoption_requests: Mapped[list["AdoptionRequest"]] = relationship(back_populates="dog")

    # Convenience views over the already-loaded `media` list (no extra queries).
    @property
    def images(self) -> list["DogMedia"]:
        return [m for m in self.media if m.media_type is MediaType.IMAGE]

    @property
    def gifs(self) -> list["DogMedia"]:
        return [m for m in self.media if m.media_type is MediaType.GIF]

    @property
    def primary_image(self) -> "DogMedia | None":
        images = self.images
        return next((m for m in images if m.is_primary), images[0] if images else None)


class DogMedia(IntPKMixin, TimestampMixin, Base):
    """A reference (URL or file path) to an image or GIF. Never the binary itself."""
    __tablename__ = "dog_media"
    __table_args__ = (
        UniqueConstraint("dog_id", "url", name="uq_dog_media_dog_url"),
        # at most one primary media row per dog
        Index(
            "uq_dog_media_one_primary",
            "dog_id",
            unique=True,
            postgresql_where=text("is_primary"),
            sqlite_where=text("is_primary"),
        ),
    )

    dog_id: Mapped[int] = mapped_column(ForeignKey("dogs.id", ondelete="CASCADE"), index=True)
    url: Mapped[str] = mapped_column(String(500))
    media_type: Mapped[MediaType] = mapped_column(
        Enum(MediaType, native_enum=False, length=10, values_callable=lambda e: [m.value for m in e]),
        default=MediaType.IMAGE,
    )
    is_primary: Mapped[bool] = mapped_column(Boolean, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    alt_text: Mapped[str | None] = mapped_column(String(200))

    dog: Mapped[Dog] = relationship(back_populates="media")

    @validates("url")
    def _clean_url(self, _key: str, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Media url cannot be empty")
        return value
