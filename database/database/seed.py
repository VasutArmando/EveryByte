"""Idempotent seed data.  Run:  python -m database.seed   (after `alembic upgrade head`)

Every record is looked up by a natural key first (email, trait name, dog name + box,
media url...) and only created if missing, so running it repeatedly never duplicates
rows or raises unique-constraint errors. Existing passwords are never overwritten.
"""
import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from database.models import (AdoptionRequest, AgeGroup, BarkingLevel, CanStayAlone, CoatType,
                             Compatibility, Dog, DogMedia, DogSize, DogStatus, EnergyLevel,
                             MediaType, Role, Sex, SheddingLevel, Temperament, Trainability,
                             Trait, User, YardRequirement)
from database.security import hash_password

ADMIN_PASSWORD = os.getenv("SEED_ADMIN_PASSWORD", "admin12345")
CLIENT_PASSWORD = os.getenv("SEED_CLIENT_PASSWORD", "client12345")

USERS = [
    dict(email="admin@example.com", full_name="Admin Demo", role=Role.ADMIN, password=ADMIN_PASSWORD),
    dict(email="staff@example.com", full_name="Staff Demo", role=Role.ADMIN, password=ADMIN_PASSWORD),
    dict(email="ana@example.com", full_name="Ana Pop", role=Role.CLIENT, password=CLIENT_PASSWORD,
         housing_type="apartment", has_children=True, gdpr_consent=True),
    dict(email="mihai@example.com", full_name="Mihai Ionescu", role=Role.CLIENT, password=CLIENT_PASSWORD,
         housing_type="house", has_other_pets=True, gdpr_consent=True),
]

# Shared defaults; each dog below overrides what differs.
_PROFILE = dict(
    is_microchipped=True, is_vaccinated=True, has_special_medical_needs=False,
    leash_trained=True, car_trained=True, food_aggression=False, prey_drive=False,
    other_behavioral_issues=False, can_climb_stairs=True,
    shedding_level=SheddingLevel.MEDIUM, trainability=Trainability.MODERATE,
    barking_level=BarkingLevel.OCCASIONAL, yard_requirement=YardRequirement.PREFERRED,
    can_stay_alone=CanStayAlone.YES_SHORT,
)

def _dog(**overrides) -> dict:
    return {**_PROFILE, **overrides}


# Placeholder links: replace with real image / GIF URLs (or Azure Blob URLs later).
DOGS = [
    _dog(name="Rex", breed="Mixed", box_number="A12", sex=Sex.MALE,
         age_group=AgeGroup.YOUNG_ADULT, approx_birth_date="2024-06", size=DogSize.MEDIUM,
         coat_type=CoatType.SHORT, is_neutered=True, temperament=Temperament.FRIENDLY,
         energy_level=EnergyLevel.MODERATE, compatibility=Compatibility.ANY_FAMILY,
         description="Friendly and energetic.", traits=["calm", "good with kids"],
         media=[("https://example.com/dogs/rex_1.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_2.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_play.gif", MediaType.GIF)]),
    _dog(prey_drive=True, barking_level=BarkingLevel.FREQUENT,
         name="Luna", breed="Terrier mix", box_number="B07", sex=Sex.FEMALE,
         age_group=AgeGroup.JUNIOR, approx_birth_date="2025-10", size=DogSize.SMALL,
         coat_type=CoatType.WIREHAIRED, is_neutered=True, temperament=Temperament.PLAYFUL,
         energy_level=EnergyLevel.ENERGETIC, trainability=Trainability.EASY,
         compatibility=Compatibility.DOGS_AND_KIDS, can_stay_alone=CanStayAlone.YES_SHORT,
         description="Playful and curious.", traits=["playful"],
         media=[("https://example.com/dogs/luna_1.png", MediaType.IMAGE),
                ("https://example.com/dogs/luna_wag.gif", MediaType.GIF)]),
    _dog(has_special_medical_needs=True, can_climb_stairs=False,
         shedding_level=SheddingLevel.HIGH, barking_level=BarkingLevel.QUIET,
         name="Bruno", breed="Shepherd mix", box_number="C03", sex=Sex.MALE,
         age_group=AgeGroup.SENIOR, approx_birth_date="2018-12", size=DogSize.LARGE,
         coat_type=CoatType.MEDIUM, is_neutered=True, temperament=Temperament.CALM,
         energy_level=EnergyLevel.LOW, trainability=Trainability.EASY,
         compatibility=Compatibility.DOGS_ONLY, can_stay_alone=CanStayAlone.YES_HOURS,
         yard_requirement=YardRequirement.NOT_REQUIRED,
         description="Senior, gentle, loves walks.", traits=["calm", "senior"],
         media=[("https://example.com/dogs/bruno_1.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/bruno_walk.gif", MediaType.GIF)]),
]


def _get_or_create_user(db: Session, data: dict) -> User:
    data = dict(data)
    email = data["email"].lower()
    user = db.scalar(select(User).where(User.email == email))
    if user:
        return user
    password = data.pop("password")
    user = User(password_hash=hash_password(password), **data)
    db.add(user)
    return user


def _get_or_create_trait(db: Session, name: str) -> Trait:
    trait = db.scalar(select(Trait).where(Trait.name == name))
    if not trait:
        trait = Trait(name=name, category="behavior")
        db.add(trait)
        db.flush()
    return trait


def _get_or_create_dog(db: Session, spec: dict) -> Dog:
    fields = {k: v for k, v in spec.items() if k not in ("traits", "media")}
    dog = db.scalar(select(Dog).where(Dog.name == spec["name"], Dog.box_number == spec["box_number"]))
    if not dog:
        dog = Dog(status=DogStatus.AVAILABLE, intake_date=datetime.now(timezone.utc).date(), **fields)
        db.add(dog)
        db.flush()
    else:  # re-sync the demo dogs' profile (also refreshes rows left over from older schemas)
        for key, value in fields.items():
            setattr(dog, key, value)

    existing_traits = {t.name for t in dog.traits}
    for name in spec["traits"]:
        if name not in existing_traits:
            dog.traits.append(_get_or_create_trait(db, name))

    existing_urls = {m.url for m in dog.media}
    has_primary = any(m.is_primary for m in dog.media)
    for order, (url, media_type) in enumerate(spec["media"]):
        if url in existing_urls:
            continue
        make_primary = (not has_primary) and media_type is MediaType.IMAGE
        dog.media.append(DogMedia(url=url, media_type=media_type, sort_order=order, is_primary=make_primary))
        has_primary = has_primary or make_primary
    return dog


def seed(db: Session) -> None:
    users = {u["email"]: _get_or_create_user(db, u) for u in USERS}
    dogs = {spec["name"]: _get_or_create_dog(db, spec) for spec in DOGS}
    db.flush()

    ana, rex = users["ana@example.com"], dogs["Rex"]
    if not db.scalar(select(AdoptionRequest).where(
            AdoptionRequest.user_id == ana.id, AdoptionRequest.dog_id == rex.id)):
        db.add(AdoptionRequest(user_id=ana.id, dog_id=rex.id, message="We'd love to meet Rex."))
    db.flush()


def main() -> None:
    from database.session import session_scope

    with session_scope() as db:
        seed(db)
    print("Seed complete (safe to re-run).")
    print(f"  admin  -> admin@example.com / {ADMIN_PASSWORD}")
    print(f"  client -> ana@example.com   / {CLIENT_PASSWORD}")


if __name__ == "__main__":
    main()
