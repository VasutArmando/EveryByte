"""Auth business logic + DB access. Routes stay thin and only translate errors to HTTP."""
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import DUMMY_HASH, create_access_token, hash_password, verify_password
from app.schemas.auth import AuthResponse, RegisterRequest, UserResponse
from database.models import Role, User


class EmailAlreadyRegistered(Exception):
    pass


class InvalidCredentials(Exception):
    pass


def normalize_email(email: str) -> str:
    return email.strip().lower()


def get_user_by_email(db: Session, email: str) -> User | None:
    return db.scalar(select(User).where(User.email == normalize_email(email)))


def register_user(db: Session, data: RegisterRequest) -> User:
    email = normalize_email(data.email)
    if get_user_by_email(db, email):
        raise EmailAlreadyRegistered(email)

    user = User(
        email=email,
        password_hash=hash_password(data.password),
        full_name=data.full_name.strip(),
        phone=data.phone.strip(),
        role=Role.CLIENT,  # always; admins are created out-of-band (seed / admin tooling)
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # two simultaneous sign-ups with the same email
        db.rollback()
        raise EmailAlreadyRegistered(email)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User:
    user = get_user_by_email(db, email)
    if user is None:
        verify_password(password, DUMMY_HASH)  # equalize timing with the "wrong password" path
        raise InvalidCredentials()

    valid, new_hash = verify_password(password, user.password_hash)
    if not valid or not user.is_active:
        raise InvalidCredentials()

    if new_hash:  # transparently upgrade legacy / outdated hashes
        user.password_hash = new_hash
        db.commit()
    return user


def build_auth_response(user: User) -> AuthResponse:
    return AuthResponse(
        access_token=create_access_token(user),
        user=UserResponse.model_validate(user),
    )
