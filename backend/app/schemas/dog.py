import re
from datetime import date, datetime, timezone
from typing import Annotated, Any

from pydantic import (BaseModel, ConfigDict, Field, StringConstraints, create_model,
                      field_validator, model_validator)

# Enums live in the shared database package (single source of truth for DB + API).
from database.models import (AgeGroup, BarkingLevel, CanStayAlone, CoatType, Compatibility,
                             DogSize, DogStatus, EnergyLevel, Sex, SheddingLevel, Temperament,
                             Trainability, YardRequirement)

from app.schemas.media import MediaResponse

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
OptionalText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)] | None
_BIRTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


class DogBase(BaseModel):
    # ---- Basic info & appearance
    name: OptionalText = Field(default=None, description="Dog's name (optional for unnamed shelter dogs)", examples=["Rex"])
    breed: ShortText = Field(description='Breed, e.g. "Labrador" or "Mixed"', examples=["Mixed"])
    age_group: AgeGroup = Field(
        description="`puppy` (< 6 months), `junior` (6 months-1 year), `young_adult` (1-3 years), "
                    "`adult` (3-7 years), `senior` (7+ years)")
    approx_birth_date: str | None = Field(
        default=None, description="Approximate birth month, format `YYYY-MM`", examples=["2024-05"])
    size: DogSize = Field(
        description="`toy` (< 5 kg / < 25 cm), `small` (5-10 kg / 25-35 cm), `medium` (10-25 kg / 35-55 cm), "
                    "`large` (25-40 kg / 55-65 cm), `giant` (> 40 kg / > 65 cm)")
    sex: Sex
    coat_type: CoatType | None = None
    shedding_level: SheddingLevel | None = None
    markings: OptionalText = Field(
        default=None, description='Colour / distinguishing marks ("Semnalmente")',
        examples=["Alb cu pete negre"])
    description: str | None = Field(
        default=None, max_length=5000, description="Free text: story, personality, needs")

    # ---- Shelter records
    identification_number: str | None = Field(
        default=None, max_length=30,
        description='Shelter registration / tag number ("Nr. identificare"). Unique.',
        examples=["T 21293"])
    box_number: str | None = Field(default=None, max_length=20, examples=["B 80"])
    intake_date: date | None = Field(default=None, description='Capture date ("Data capturării")')
    capture_location: OptionalText = Field(
        default=None, description='Where the dog was found ("Locul capturării")', examples=["Sopor"])

    # ---- Medical status & documents
    is_neutered: bool | None = None
    is_microchipped: bool | None = None
    is_vaccinated: bool | None = Field(default=None, description="Vaccination schedule is up to date")
    has_special_medical_needs: bool | None = Field(
        default=None,
        description="Medical issues, physical malformations, allergies or special diet")
    medical_status: OptionalText = Field(
        default=None, description='Vet\'s short verdict ("Starea medicală")',
        examples=["Clinic sănătos"])

    # ---- Personality & behavior
    temperament: Temperament | None = None
    energy_level: EnergyLevel | None = Field(
        default=None,
        description="`calm` (20-30 min/day), `low` (30-45), `moderate` (30-60), "
                    "`energetic` (60-90), `very_energetic` (60-120)")
    trainability: Trainability | None = None
    barking_level: BarkingLevel | None = None
    leash_trained: bool | None = None
    car_trained: bool | None = None
    food_aggression: bool | None = Field(default=None, description="Aggressive around food (towards people or other dogs)")
    prey_drive: bool | None = Field(default=None, description="Hunting instinct")
    other_behavioral_issues: bool | None = None

    # ---- Home situation & compatibility
    compatibility: Compatibility | None = Field(
        default=None,
        description="`any_family` (dogs, cats and children), `dogs_and_kids` (not tested with cats), "
                    "`dogs_only` (no cats or small children), `single_pet` (only animal in the home), "
                    "`adults_only` (calm household, no small children or other animals)")
    can_stay_alone: CanStayAlone | None = Field(
        default=None,
        description="`yes_hours`, `yes_short` (needs adjustment), `no_separation_anxiety`, `unknown`")
    yard_requirement: YardRequirement | None = None
    can_climb_stairs: bool | None = None


_DASH_OPTIONAL_FIELDS = (
    "name", "approx_birth_date", "coat_type", "shedding_level", "markings", "description",
    "identification_number", "box_number", "capture_location", "medical_status",
    "is_neutered", "is_microchipped", "is_vaccinated", "has_special_medical_needs",
    "temperament", "energy_level", "trainability", "barking_level",
    "leash_trained", "car_trained", "food_aggression", "prey_drive", "other_behavioral_issues",
    "compatibility", "can_stay_alone", "yard_requirement", "can_climb_stairs",
)


class _DogChecks(BaseModel):
    """Validation shared by create and update requests."""

    @field_validator(*_DASH_OPTIONAL_FIELDS, mode="before", check_fields=False)
    @classmethod
    def _dash_as_none(cls, v: Any) -> Any:
        # Allow "-" or blank string in API payloads to mean unknown (stored as NULL in DB).
        if isinstance(v, str) and v.strip() in ("", "-"):
            return None
        return v

    @field_validator("identification_number", "box_number", check_fields=False)
    @classmethod
    def _normalize_code(cls, v: str | None) -> str | None:
        # " t  2439 " -> "T 2439", so the same tag can't be stored twice in different spellings
        if v is None:
            return v
        v = " ".join(v.split()).upper()
        return v or None

    @field_validator("intake_date", check_fields=False)
    @classmethod
    def _intake_not_future(cls, v: date | None) -> date | None:
        if v is not None and v > datetime.now(timezone.utc).date():
            raise ValueError("cannot be in the future")
        return v

    @field_validator("approx_birth_date", check_fields=False)
    @classmethod
    def _valid_month(cls, v: str | None) -> str | None:
        if v is None:
            return v
        if not _BIRTH_RE.match(v):
            raise ValueError("must be in YYYY-MM format, e.g. 2024-05")
        year, month = int(v[:4]), int(v[5:])
        today = datetime.now(timezone.utc).date()
        if (year, month) > (today.year, today.month):
            raise ValueError("cannot be in the future")
        if year < today.year - 30:
            raise ValueError("is implausibly old for a dog")
        return v


class DogCreateRequest(_DogChecks, DogBase):
    # Reject unknown keys so typos (e.g. "breeed") fail loudly instead of being silently dropped.
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {
            "name": "Rex", "breed": "Mixed", "age_group": "young_adult", "approx_birth_date": "2024-05",
            "size": "medium", "sex": "male", "coat_type": "short", "shedding_level": "medium",
            "markings": "Alb cu pete negre",
            "description": "Gentle and curious, loves long walks.",
            "identification_number": "T 21293", "box_number": "B 80",
            "intake_date": "2021-06-18", "capture_location": "Constantin Daikovici",
            "is_neutered": True, "is_microchipped": True, "is_vaccinated": True,
            "has_special_medical_needs": False, "medical_status": "Clinic sănătos",
            "temperament": "friendly", "energy_level": "moderate", "trainability": "easy",
            "barking_level": "occasional", "leash_trained": True, "car_trained": True,
            "food_aggression": False, "prey_drive": False, "other_behavioral_issues": False,
            "compatibility": "any_family", "can_stay_alone": "yes_short",
            "yard_requirement": "preferred", "can_climb_stairs": True,
        }},
    )


class _DogUpdateBase(_DogChecks):
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {"status": "reserved", "description": "Reserved for the Pop family."}},
    )

    @model_validator(mode="after")
    def _no_null_for_required(self) -> "_DogUpdateBase":
        # Optional in the request (send only what changes), but these columns can't be emptied.
        bad = [f for f in self.model_fields_set if getattr(self, f) is None and f in _REQUIRED_DOG_FIELDS]
        if bad:
            raise ValueError(f"cannot be null: {', '.join(sorted(bad))}")
        return self


def _all_optional(model: type[BaseModel]) -> dict[str, Any]:
    """Every field of `model`, made optional with default None, keeping its constraints and docs."""
    fields: dict[str, Any] = {}
    for name, f in model.model_fields.items():
        annotation = Annotated[(f.annotation, *f.metadata)] if f.metadata else f.annotation
        fields[name] = (annotation | None,
                        Field(default=None, description=f.description, examples=f.examples))
    return fields


_REQUIRED_DOG_FIELDS = {name for name, f in DogBase.model_fields.items() if f.is_required()} | {"status"}

# PATCH body: send only the fields that change, e.g. {"status": "adopted"}.
DogUpdateRequest = create_model(
    "DogUpdateRequest",
    __base__=_DogUpdateBase,
    **_all_optional(DogBase),
    status=(DogStatus | None, Field(default=None, description="`available`, `reserved` or `adopted`")),
)


class DogResponse(DogBase):
    """Full profile, for the dog detail page."""
    id: int
    created_at: datetime
    status: DogStatus
    media: list[MediaResponse] = Field(
        default_factory=list, description="Images, GIFs and audio, in display order")

    model_config = ConfigDict(from_attributes=True)


class DogSummary(BaseModel):
    """Compact card for the dogs list page."""
    id: int
    name: str | None = None
    breed: str
    age_group: AgeGroup
    size: DogSize
    sex: Sex
    status: DogStatus
    box_number: str | None = None
    identification_number: str | None = None
    intake_date: date | None = Field(default=None, description="Use it to highlight long stays")
    capture_location: str | None = None
    medical_status: str | None = None
    markings: str | None = None
    primary_image: MediaResponse | None = Field(
        default=None, description="Profile picture: the primary image, else the first image")
    primary_gif: MediaResponse | None = Field(
        default=None, description="Animated GIF preview if available")
    primary_audio: MediaResponse | None = Field(
        default=None, description="First audio clip if available")

    model_config = ConfigDict(from_attributes=True)


class DogListResponse(BaseModel):
    items: list[DogSummary]
    total: int = Field(description="Number of dogs matching the filters (for pagination)")
    limit: int
    offset: int


class DogMatchRequest(BaseModel):
    housing: str = Field(
        description="`apartment_no_elevator`, `apartment_elevator`, or `house_yard`"
    )
    has_yard: bool
    household: str = Field(
        description="`kids_and_pets`, `kids_only`, `pets_only`, or `adults_only`"
    )
    hours_alone: str = Field(description="`short`, `few_hours`, or `most_day`")
    activity_level: str = Field(description="`calm`, `moderate`, or `active`")


class DogMatchItem(BaseModel):
    dog: DogSummary
    score: int = Field(ge=0, le=100)
    reasons: list[str]


class DogMatchResponse(BaseModel):
    items: list[DogMatchItem]
    total_evaluated: int
