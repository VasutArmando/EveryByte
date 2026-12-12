import pytest
from sqlalchemy import event, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from database.models import Dog, DogMedia, MediaType, Role, User
from database.security import hash_password, verify_password
from database.seed import seed


def test_roles(db):
    seed(db); db.commit()
    admin = db.scalar(select(User).where(User.email == "admin@example.com"))
    client = db.scalar(select(User).where(User.email == "ana@example.com"))
    assert admin.role is Role.ADMIN and admin.is_admin
    assert client.role is Role.CLIENT and not client.is_admin
    assert verify_password("admin12345", admin.password_hash)


def test_seed_is_idempotent(db):
    def counts():
        return tuple(db.scalar(select(func.count()).select_from(m)) for m in (User, Dog, DogMedia))
    seed(db); db.commit()
    first = counts()
    seed(db); db.commit()
    seed(db); db.commit()
    assert counts() == first == (4, 3, 7)


def test_media_types_and_primary(db):
    seed(db); db.commit()
    rex = db.scalar(select(Dog).where(Dog.name == "Rex").options(selectinload(Dog.media)))
    assert len(rex.images) == 2 and len(rex.gifs) == 1
    assert all(m.media_type is MediaType.GIF for m in rex.gifs)
    assert rex.primary_image.url.endswith("rex_1.jpg")


def test_only_one_primary_per_dog(db):
    seed(db); db.commit()
    rex = db.scalar(select(Dog).where(Dog.name == "Rex"))
    db.add(DogMedia(dog_id=rex.id, url="https://example.com/x.jpg", is_primary=True))
    with pytest.raises(IntegrityError):
        db.commit()


def test_media_cascade_delete(db):
    seed(db); db.commit()
    luna = db.scalar(select(Dog).where(Dog.name == "Luna"))
    db.delete(luna); db.commit()
    assert db.scalar(select(func.count()).select_from(DogMedia).where(DogMedia.url.like("%luna%"))) == 0


def test_eager_loading_avoids_n_plus_one(db):
    seed(db); db.commit(); db.expunge_all()
    statements = []
    event.listen(db.get_bind(), "before_cursor_execute", lambda *a: statements.append(a[2]))
    dogs = db.scalars(select(Dog).options(selectinload(Dog.media))).all()
    for d in dogs:
        _ = d.images, d.gifs, d.primary_image
    assert len(statements) == 2   # 1 for dogs + 1 for ALL media, regardless of dog count


def test_password_hash_roundtrip():
    h = hash_password("secret123")
    assert verify_password("secret123", h) and not verify_password("nope", h)
