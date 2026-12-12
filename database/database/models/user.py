import enum
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, Enum, String
from sqlalchemy.orm import Mapped, mapped_column, relationship, validates

from database.base import Base, IntPKMixin, TimestampMixin

if TYPE_CHECKING:
    from database.models.adoption import AdoptionRequest


class Role(str, enum.Enum):
    CLIENT = "client"
    ADMIN = "admin"


class User(IntPKMixin, TimestampMixin, Base):
    """Single accounts table; `role` distinguishes clients from admins.
    Adopter-profile fields are only filled in by clients."""
    __tablename__ = "users"

    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(300))
    full_name: Mapped[str] = mapped_column(String(120))
    role: Mapped[Role] = mapped_column(
        Enum(Role, native_enum=False, length=20, values_callable=lambda e: [m.value for m in e]),
        default=Role.CLIENT,
        index=True,
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    phone: Mapped[str | None] = mapped_column(String(30))
    housing_type: Mapped[str | None] = mapped_column(String(30))
    has_children: Mapped[bool] = mapped_column(Boolean, default=False)
    has_other_pets: Mapped[bool] = mapped_column(Boolean, default=False)
    gdpr_consent: Mapped[bool] = mapped_column(Boolean, default=False)

    # Deleting an account (GDPR erasure) removes the person's own requests.
    adoption_requests: Mapped[list["AdoptionRequest"]] = relationship(
        back_populates="user",
        foreign_keys="AdoptionRequest.user_id",
        cascade="all, delete-orphan",
    )

    @validates("email")
    def _normalize_email(self, _key: str, value: str) -> str:
        return value.strip().lower()

    @property
    def is_admin(self) -> bool:
        return self.role is Role.ADMIN
