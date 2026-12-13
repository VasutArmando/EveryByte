from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints

from database.models import Role  # "client" | "admin" (single source of truth)

NonEmptyName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=2, max_length=120)]
NonEmptyPhone = Annotated[str, StringConstraints(strip_whitespace=True, min_length=7, max_length=30)]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: NonEmptyName
    phone: NonEmptyPhone
    # NOTE: no `role` field on purpose. Public sign-up can only ever create clients.

    model_config = ConfigDict(
        json_schema_extra={"example": {
            "email": "ana@example.com",
            "password": "parola1234",
            "full_name": "Ana Pop",
            "phone": "0740 123 456",
        }}
    )


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)

    model_config = ConfigDict(
        json_schema_extra={"example": {"email": "admin@example.com", "password": "admin12345"}}
    )


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    phone: str | None = None
    role: Role

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserResponse
