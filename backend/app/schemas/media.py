from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.storage import media_url
from database.models import MediaType  # "image" | "gif" | "audio"


class MediaResponse(BaseModel):
    id: int
    media_type: MediaType
    url: str = Field(examples=["/media/dogs/42/3f9c2a7e1b.jpg"])
    is_primary: bool
    sort_order: int
    alt_text: str | None = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

    @field_validator("url")
    @classmethod
    def _public_url(cls, v: str) -> str:
        # DB stores "dogs/42/x.jpg" for uploaded files; external links are returned unchanged.
        return media_url(v)
