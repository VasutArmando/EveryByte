import re
from datetime import datetime, timezone
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

# Enums live in the shared database package (single source of truth for DB + API).
from database.models import (AgeGroup, BarkingLevel, CanStayAlone, CoatType, Compatibility,
                             DogSize, EnergyLevel, Sex, SheddingLevel, Temperament, Trainability,
                             YardRequirement)

from app.schemas.media import MediaResponse

ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
_BIRTH_RE = re.compile(r"^\d{4}-(0[1-9]|1[0-2])$")


class DogBase(BaseModel):
    # ---- Basic info & appearance
    name: ShortText = Field(description="Dog's name", examples=["Rex"])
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
    coat_type: CoatType
    shedding_level: SheddingLevel

    # ---- Medical status & documents
    is_neutered: bool
    is_microchipped: bool
    is_vaccinated: bool = Field(description="Vaccination schedule is up to date")
    has_special_medical_needs: bool = Field(
        description="Medical issues, physical malformations, allergies or special diet")

    # ---- Personality & behavior
    temperament: Temperament
    energy_level: EnergyLevel = Field(
        description="`calm` (20-30 min/day), `low` (30-45), `moderate` (30-60), "
                    "`energetic` (60-90), `very_energetic` (60-120)")
    trainability: Trainability
    barking_level: BarkingLevel
    leash_trained: bool
    car_trained: bool
    food_aggression: bool = Field(description="Aggressive around food (towards people or other dogs)")
    prey_drive: bool = Field(description="Hunting instinct")
    other_behavioral_issues: bool

    # ---- Home situation & compatibility
    compatibility: Compatibility = Field(
        description="`any_family` (dogs, cats and children), `dogs_and_kids` (not tested with cats), "
                    "`dogs_only` (no cats or small children), `single_pet` (only animal in the home), "
                    "`adults_only` (calm household, no small children or other animals)")
    can_stay_alone: CanStayAlone = Field(
        description="`yes_hours`, `yes_short` (needs adjustment), `no_separation_anxiety`, `unknown`")
    yard_requirement: YardRequirement
    can_climb_stairs: bool


class DogCreateRequest(DogBase):
    # Reject unknown keys so typos (e.g. "breeed") fail loudly instead of being silently dropped.
    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {
            "name": "Rex", "breed": "Mixed", "age_group": "young_adult", "approx_birth_date": "2024-05",
            "size": "medium", "sex": "male", "coat_type": "short", "shedding_level": "medium",
            "is_neutered": True, "is_microchipped": True, "is_vaccinated": True,
            "has_special_medical_needs": False,
            "temperament": "friendly", "energy_level": "moderate", "trainability": "easy",
            "barking_level": "occasional", "leash_trained": True, "car_trained": True,
            "food_aggression": False, "prey_drive": False, "other_behavioral_issues": False,
            "compatibility": "any_family", "can_stay_alone": "yes_short",
            "yard_requirement": "preferred", "can_climb_stairs": True,
        }},
    )

    @field_validator("approx_birth_date")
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


class DogResponse(DogBase):
    id: int
    created_at: datetime
    media: list[MediaResponse] = Field(default_factory=list)

    model_config = ConfigDict(from_attributes=True)
