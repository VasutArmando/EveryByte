"""Importing this package registers every model on Base.metadata (Alembic relies on that)."""
from database.base import Base
from database.models.adoption import AdoptionRequest, RequestStatus, Visit
from database.models.content import AIConfig, Event, SuccessStory
from database.models.dog import (AgeGroup, BarkingLevel, CanStayAlone, CoatType, Compatibility,
                                 Dog, DogMedia, DogSize, DogStatus, EnergyLevel, MediaType, Sex,
                                 SheddingLevel, Temperament, Trainability, Trait, YardRequirement,
                                 dog_traits)
from database.models.medical import MedicalRecord
from database.models.user import Role, User

__all__ = [
    "Base", "User", "Role",
    "Dog", "DogMedia", "DogStatus", "MediaType", "Trait", "dog_traits",
    "AgeGroup", "Sex", "DogSize", "CoatType", "SheddingLevel", "Temperament", "EnergyLevel",
    "Trainability", "BarkingLevel", "Compatibility", "CanStayAlone", "YardRequirement",
    "AdoptionRequest", "RequestStatus", "Visit",
    "MedicalRecord", "SuccessStory", "Event", "AIConfig",
]
