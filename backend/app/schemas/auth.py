from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field

from database.models import Role  # "client" | "admin" (single source of truth)


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str | None = Field(default=None, max_length=120)
    # NOTE: no `role` field on purpose. Public sign-up can only ever create clients.

    model_config = ConfigDict(
        json_schema_extra={"example": {
            "email": "ana@example.com", "password": "parola1234", "full_name": "Ana Pop"}}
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
    role: Role

    model_config = ConfigDict(from_attributes=True)


class AuthResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserResponse
