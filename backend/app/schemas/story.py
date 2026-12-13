from datetime import datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.schemas.dog import DogSummary

StoryTitle = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=150)]
StoryBody = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)]


class StoryCreateRequest(BaseModel):
    dog_id: int
    title: StoryTitle = Field(examples=["Bruno și-a găsit familia!"])
    body: StoryBody = Field(examples=["După luni petrecute în adăpost, Bruno se bucură acum de plimbări zilnice."])
    published: bool = True

    model_config = ConfigDict(extra="forbid")


class StoryUpdateRequest(BaseModel):
    title: StoryTitle | None = None
    body: StoryBody | None = None
    published: bool | None = None

    model_config = ConfigDict(extra="forbid")


class StoryResponse(BaseModel):
    id: int
    dog_id: int
    title: str
    body: str
    published: bool
    created_at: datetime
    dog: DogSummary

    model_config = ConfigDict(from_attributes=True)


class StoryListResponse(BaseModel):
    items: list[StoryResponse]
    total: int
