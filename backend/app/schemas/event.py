from datetime import datetime
from typing import Annotated

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, StringConstraints

TitleText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
ShortOptText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)] | None


class EventCreateRequest(BaseModel):
    title: TitleText = Field(examples=["Adoptă un prieten pe viață!"])
    starts_at: AwareDatetime = Field(
        description="Event date/time with timezone, e.g. `2026-05-02T10:00:00+03:00`",
        examples=["2026-05-02T10:00:00+03:00"],
    )
    date_label: str | None = Field(
        default=None, max_length=40,
        description='Optional display label, e.g. "2026" or "2026-05-02"',
        examples=["2026-05-02"],
    )
    tag: ShortOptText = Field(default=None, examples=["Proiect de adopție"])
    location: str | None = Field(default=None, max_length=150, examples=["Cluj-Napoca"])
    description: str | None = Field(
        default=None, max_length=5000,
        description="Event details (separate paragraphs with a blank line)",
    )
    contact: str | None = Field(default=None, max_length=250)

    model_config = ConfigDict(extra="forbid")


class EventUpdateRequest(BaseModel):
    title: TitleText | None = None
    starts_at: AwareDatetime | None = None
    date_label: str | None = Field(default=None, max_length=40)
    tag: ShortOptText = None
    location: str | None = Field(default=None, max_length=150)
    description: str | None = Field(default=None, max_length=5000)
    contact: str | None = Field(default=None, max_length=250)

    model_config = ConfigDict(extra="forbid")


class EventResponse(BaseModel):
    id: int
    title: str
    starts_at: datetime
    date_label: str | None = None
    tag: str | None = None
    location: str | None = None
    description: str | None = None
    contact: str | None = None
    created_by_id: int | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class EventListResponse(BaseModel):
    items: list[EventResponse]
    total: int
    limit: int
    offset: int
