from datetime import datetime, timedelta
from enum import Enum
from typing import Literal

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, computed_field

from app.schemas.dog import DogSummary
from database.models import DogStatus, RequestStatus  # "pending" | "approved" | "rejected"


class VisitStatus(str, Enum):
    """Values stored in visits.status (a plain string column in the DB)."""
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    SCHEDULED = "scheduled"
    COMPLETED = "completed"
    CANCELLED = "cancelled"


class UserBrief(BaseModel):
    id: int
    full_name: str
    email: str
    phone: str | None = None

    model_config = ConfigDict(from_attributes=True)


class DogBrief(BaseModel):
    id: int
    name: str | None = None
    box_number: str | None = None

    model_config = ConfigDict(from_attributes=True)


# ------------------------------------------------------------------ requests
class AdoptionRequestCreate(BaseModel):
    dog_id: int
    message: str | None = Field(
        default=None, max_length=2000,
        description="Why this dog, home situation, other pets, a phone number to call back...")
    consent: Literal[True] = Field(
        description="Must be `true`: the applicant agrees that the shelter processes their "
                    "personal data to handle the adoption request.")

    model_config = ConfigDict(
        extra="forbid",
        json_schema_extra={"example": {
            "dog_id": 1,
            "message": "We have a house with a fenced yard and no other pets. Phone: 07xx xxx xxx",
            "consent": True,
        }},
    )


class AdoptionRequestReview(BaseModel):
    status: Literal[RequestStatus.APPROVED, RequestStatus.REJECTED] = Field(
        description="`approved` or `rejected`")

    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {"status": "approved"}})


class VisitResponse(BaseModel):
    id: int
    request_id: int
    scheduled_at: datetime
    status: VisitStatus
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class AdoptionRequestResponse(BaseModel):
    id: int
    status: RequestStatus
    message: str | None
    created_at: datetime
    updated_at: datetime
    dog: DogSummary
    user: UserBrief
    reviewed_by_id: int | None
    visits: list[VisitResponse] = Field(default_factory=list)

    @computed_field
    @property
    def reservation_expires_at(self) -> datetime | None:
        if self.status is not RequestStatus.APPROVED or self.dog.status is not DogStatus.RESERVED:
            return None
        active_statuses = {VisitStatus.PENDING, VisitStatus.APPROVED, VisitStatus.SCHEDULED}
        if any(v.status in active_statuses for v in self.visits):
            return None
        return self.updated_at + timedelta(days=7)

    model_config = ConfigDict(from_attributes=True)


class AdoptionRequestListResponse(BaseModel):
    items: list[AdoptionRequestResponse]
    total: int
    limit: int
    offset: int


# -------------------------------------------------------------------- visits
class VisitCreate(BaseModel):
    scheduled_at: AwareDatetime = Field(
        description="Date and time **with timezone**, e.g. `2026-12-20T11:00:00+02:00` "
                    "(in JS: `new Date(value).toISOString()`). Must be in the future.")

    model_config = ConfigDict(
        extra="forbid", json_schema_extra={"example": {"scheduled_at": "2026-12-20T11:00:00+02:00"}})


class VisitUpdate(BaseModel):
    """Admins can change both fields. The applicant can only send `{"status": "cancelled"}`."""
    scheduled_at: AwareDatetime | None = None
    status: VisitStatus | None = None

    model_config = ConfigDict(extra="forbid", json_schema_extra={"example": {"status": "completed"}})


class RequestBrief(BaseModel):
    id: int
    status: RequestStatus
    dog: DogBrief
    user: UserBrief

    model_config = ConfigDict(from_attributes=True)


class VisitDetailResponse(VisitResponse):
    """A visit with who is coming and for which dog (for lists)."""
    request: RequestBrief
