import enum
from datetime import datetime

from sqlalchemy import DateTime, Enum, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database.base import Base, IntPKMixin, TimestampMixin
from database.models.dog import Dog
from database.models.user import User


class RequestStatus(str, enum.Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"


class AdoptionRequest(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "adoption_requests"

    dog_id: Mapped[int] = mapped_column(ForeignKey("dogs.id"), index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    reviewed_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    status: Mapped[RequestStatus] = mapped_column(
        Enum(RequestStatus, native_enum=False, length=20, values_callable=lambda e: [m.value for m in e]),
        default=RequestStatus.PENDING,
        index=True,
    )
    message: Mapped[str | None] = mapped_column(Text)

    dog: Mapped[Dog] = relationship(back_populates="adoption_requests")
    user: Mapped[User] = relationship(back_populates="adoption_requests", foreign_keys=[user_id])
    reviewed_by: Mapped[User | None] = relationship(foreign_keys=[reviewed_by_id])
    visits: Mapped[list["Visit"]] = relationship(
        back_populates="request", cascade="all, delete-orphan"
    )


class Visit(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "visits"

    request_id: Mapped[int] = mapped_column(
        ForeignKey("adoption_requests.id", ondelete="CASCADE"), index=True
    )
    scheduled_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(20), default="scheduled")

    request: Mapped[AdoptionRequest] = relationship(back_populates="visits")
