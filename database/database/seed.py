"""Idempotent seed data.  Run:  python -m database.seed   (after `alembic upgrade head`)

Every record is looked up by a natural key first (email, trait name, dog name + box,
media url...) and only created if missing, so running it repeatedly never duplicates
rows or raises unique-constraint errors. Existing passwords are never overwritten.
"""
import os
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from database.models import (AdoptionRequest, Dog, DogMedia, DogStatus, MediaType,
                             Role, Trait, User)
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

# Placeholder links: replace with real image / GIF URLs (or Azure Blob URLs later).
DOGS = [
    dict(name="Rex", box_number="A12", sex="male", age_months=30, size="medium", breed="mixed",
         sterilized=True, description="Friendly and energetic.", traits=["calm", "good with kids"],
         media=[("https://example.com/dogs/rex_1.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_2.jpg", MediaType.IMAGE),
                ("https://example.com/dogs/rex_play.gif", MediaType.GIF)]),
    dict(name="Luna", box_number="B07", sex="female", age_months=14, size="small", breed="terrier mix",
         sterilized=True, description="Playful and curious.", traits=["playful"],
         media=[("https://example.com/dogs/luna_1.png", MediaType.IMAGE),
                ("https://example.com/dogs/luna_wag.gif", MediaType.GIF)]),
    dict(name="Bruno", box_number="C03", sex="male", age_months=96, size="large", breed="shepherd mix",
         sterilized=True, description="Senior, gentle, loves walks.", traits=["calm", "senior"],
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
    dog = db.scalar(select(Dog).where(Dog.name == spec["name"], Dog.box_number == spec["box_number"]))
    if not dog:
        fields = {k: v for k, v in spec.items() if k not in ("traits", "media")}
        dog = Dog(status=DogStatus.AVAILABLE, intake_date=datetime.now(timezone.utc).date(), **fields)
        db.add(dog)
        db.flush()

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
