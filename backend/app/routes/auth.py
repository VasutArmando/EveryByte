from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.security import get_current_user
from app.schemas.auth import AuthResponse, LoginRequest, RegisterRequest, UserResponse
from app.services import auth_service
from database.models import User
from database.session import get_db

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a client account",
    responses={409: {"description": "Email already registered"}},
)
def register(payload: RegisterRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Creates a **client** account and logs the user in (returns a JWT + user)."""
    try:
        user = auth_service.register_user(db, payload)
    except auth_service.EmailAlreadyRegistered:
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    return auth_service.build_auth_response(user)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Log in with email and password",
    responses={401: {"description": "Incorrect email or password"}},
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> AuthResponse:
    """Returns `access_token` (send as `Authorization: Bearer <token>`) and the `user`
    object including `role` (`client` or `admin`) for route protection in the frontend."""
    try:
        user = auth_service.authenticate_user(db, payload.email, payload.password)
    except auth_service.InvalidCredentials:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Incorrect email or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return auth_service.build_auth_response(user)


@router.get(
    "/me",
    response_model=UserResponse,
    summary="Current user (from the bearer token)",
    responses={401: {"description": "Missing, invalid or expired token"}},
)
def me(current_user: User = Depends(get_current_user)) -> User:
    return current_user
