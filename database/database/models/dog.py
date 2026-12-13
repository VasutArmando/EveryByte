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
    AUDIO = "audio"   # sound clip (mp3, wav, ogg, m4a)


class AgeGroup(str, enum.Enum):
    PUPPY = "puppy"              # < 6 months
    JUNIOR = "junior"            # 6 months - 1 year
    YOUNG_ADULT = "young_adult"  # 1 - 3 years
    ADULT = "adult"              # 3 - 7 years
    SENIOR = "senior"            # 7+ years


class Sex(str, enum.Enum):
    MALE = "male"
    FEMALE = "female"


class DogSize(str, enum.Enum):
    TOY = "toy"          # < 5 kg / < 25 cm
    SMALL = "small"      # 5-10 kg / 25-35 cm
    MEDIUM = "medium"    # 10-25 kg / 35-55 cm
    LARGE = "large"      # 25-40 kg / 55-65 cm
    GIANT = "giant"      # > 40 kg / > 65 cm


class CoatType(str, enum.Enum):
    SHORT = "short"
    MEDIUM = "medium"
    LONG = "long"
    WIREHAIRED = "wirehaired"
    HAIRLESS_HYPOALLERGENIC = "hairless_hypoallergenic"


class SheddingLevel(str, enum.Enum):
    MINIMAL = "minimal"
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"


class Temperament(str, enum.Enum):
    SHY = "shy"
    CALM = "calm"
    FRIENDLY = "friendly"
    PLAYFUL = "playful"
    INDEPENDENT = "independent"


class EnergyLevel(str, enum.Enum):
    CALM = "calm"                    # 20-30 min/day
    LOW = "low"                      # 30-45 min/day
    MODERATE = "moderate"            # 30-60 min/day
    ENERGETIC = "energetic"          # 60-90 min/day
    VERY_ENERGETIC = "very_energetic"  # 60-120 min/day


class Trainability(str, enum.Enum):
    VERY_EASY = "very_easy"
    EASY = "easy"
    MODERATE = "moderate"
    HARD = "hard"
    STUBBORN = "stubborn"


class BarkingLevel(str, enum.Enum):
    QUIET = "quiet"
    OCCASIONAL = "occasional"
    MODERATE = "moderate"
    FREQUENT = "frequent"
    VERY_VOCAL = "very_vocal"


class Compatibility(str, enum.Enum):
    ANY_FAMILY = "any_family"      # dogs, cats and children
    DOGS_AND_KIDS = "dogs_and_kids"  # not tested with cats
    DOGS_ONLY = "dogs_only"        # no cats, no small children
    SINGLE_PET = "single_pet"      # only animal in the home
    ADULTS_ONLY = "adults_only"    # calm household, no small children, no other animals


class CanStayAlone(str, enum.Enum):
    YES_HOURS = "yes_hours"
    YES_SHORT = "yes_short"
    NO_SEPARATION_ANXIETY = "no_separation_anxiety"
    UNKNOWN = "unknown"


class YardRequirement(str, enum.Enum):
    REQUIRED = "required"
    PREFERRED = "preferred"
    NOT_REQUIRED = "not_required"


def _enum(enum_cls: type[enum.Enum]) -> Enum:
    """Stored as VARCHAR (not a native Postgres enum) so adding a value never needs ALTER TYPE."""
    return Enum(enum_cls, native_enum=False, length=30, values_callable=lambda e: [m.value for m in e])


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

    # --- identity / basic info ---
    name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    breed: Mapped[str] = mapped_column(String(80))
    box_number: Mapped[str | None] = mapped_column(String(20))
    # Shelter registration / tag number shown on the public site ("Nr. identificare"), e.g. "T 21293".
    identification_number: Mapped[str | None] = mapped_column(String(30), unique=True)
    description: Mapped[str | None] = mapped_column(Text)
    age_group: Mapped[AgeGroup] = mapped_column(_enum(AgeGroup))
    approx_birth_date: Mapped[str | None] = mapped_column(String(7))  # "YYYY-MM"
    size: Mapped[DogSize] = mapped_column(_enum(DogSize))
    sex: Mapped[Sex] = mapped_column(_enum(Sex))
    coat_type: Mapped[CoatType | None] = mapped_column(_enum(CoatType), nullable=True)
    shedding_level: Mapped[SheddingLevel | None] = mapped_column(_enum(SheddingLevel), nullable=True)
    # Colour / distinguishing marks ("Semnalmente"), e.g. "Alb cu pete negre".
    markings: Mapped[str | None] = mapped_column(String(120))

    # --- medical status & documents ---
    is_neutered: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    is_microchipped: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    is_vaccinated: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    has_special_medical_needs: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    # Vet's short verdict ("Starea medicală"), e.g. "Clinic sănătos".
    medical_status: Mapped[str | None] = mapped_column(String(120))

    # --- personality & behavior ---
    temperament: Mapped[Temperament | None] = mapped_column(_enum(Temperament), nullable=True)
    energy_level: Mapped[EnergyLevel | None] = mapped_column(_enum(EnergyLevel), nullable=True)
    trainability: Mapped[Trainability | None] = mapped_column(_enum(Trainability), nullable=True)
    barking_level: Mapped[BarkingLevel | None] = mapped_column(_enum(BarkingLevel), nullable=True)
    leash_trained: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    car_trained: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    food_aggression: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    prey_drive: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)
    other_behavioral_issues: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)

    # --- home situation & compatibility ---
    compatibility: Mapped[Compatibility | None] = mapped_column(_enum(Compatibility), nullable=True)
    can_stay_alone: Mapped[CanStayAlone | None] = mapped_column(_enum(CanStayAlone), nullable=True)
    yard_requirement: Mapped[YardRequirement | None] = mapped_column(_enum(YardRequirement), nullable=True)
    can_climb_stairs: Mapped[bool | None] = mapped_column(Boolean, nullable=True, default=None)

    # --- shelter workflow ---
    status: Mapped[DogStatus] = mapped_column(
        Enum(DogStatus, native_enum=False, length=20, values_callable=lambda e: [m.value for m in e]),
        default=DogStatus.AVAILABLE,
        index=True,
    )
    intake_date: Mapped[date | None] = mapped_column(Date)  # capture date ("Data capturării")
    # Where the dog was found ("Locul capturării"), e.g. "Sopor".
    capture_location: Mapped[str | None] = mapped_column(String(120))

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
    def audio(self) -> list["DogMedia"]:
        return [m for m in self.media if m.media_type is MediaType.AUDIO]

    @property
    def primary_image(self) -> "DogMedia | None":
        images = self.images
        return next((m for m in images if m.is_primary), images[0] if images else None)

    @property
    def primary_gif(self) -> "DogMedia | None":
        gifs = self.gifs
        return next((m for m in gifs if m.is_primary), gifs[0] if gifs else None)

    @property
    def primary_audio(self) -> "DogMedia | None":
        audio = self.audio
        return audio[0] if audio else None


class DogMedia(IntPKMixin, TimestampMixin, Base):
    """A reference (URL or file path) to an image, GIF or audio clip. Never the binary itself."""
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
