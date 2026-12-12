"""Importing this package registers every model on Base.metadata (Alembic relies on that)."""
from database.base import Base
from database.models.adoption import AdoptionRequest, RequestStatus, Visit
from database.models.content import Event, SuccessStory
from database.models.dog import Dog, DogMedia, DogStatus, MediaType, Trait, dog_traits
from database.models.medical import MedicalRecord
from database.models.user import Role, User

__all__ = [
    "Base", "User", "Role",
    "Dog", "DogMedia", "DogStatus", "MediaType", "Trait", "dog_traits",
    "AdoptionRequest", "RequestStatus", "Visit",
    "MedicalRecord", "SuccessStory", "Event",
]
