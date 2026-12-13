from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database.base import Base, IntPKMixin, TimestampMixin
from database.models.dog import Dog
from database.models.user import User


class SuccessStory(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "success_stories"

    dog_id: Mapped[int] = mapped_column(ForeignKey("dogs.id", ondelete="CASCADE"), unique=True)
    title: Mapped[str] = mapped_column(String(150))
    body: Mapped[str] = mapped_column(Text)
    published: Mapped[bool] = mapped_column(Boolean, default=False)

    dog: Mapped[Dog] = relationship(back_populates="success_story")


class Event(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "events"

    created_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    title: Mapped[str] = mapped_column(String(200))
    starts_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    date_label: Mapped[str | None] = mapped_column(String(40), nullable=True)
    tag: Mapped[str | None] = mapped_column(String(80), nullable=True)
    location: Mapped[str | None] = mapped_column(String(150))
    description: Mapped[str | None] = mapped_column(Text, nullable=True)
    contact: Mapped[str | None] = mapped_column(String(250), nullable=True)

    created_by: Mapped[User | None] = relationship()


class AIConfig(IntPKMixin, TimestampMixin, Base):
    """Singleton row (id=1) storing admin-configurable AI chatbot limits."""
    __tablename__ = "ai_config"

    user_daily_limit: Mapped[int] = mapped_column(Integer, default=20)
    anon_daily_limit: Mapped[int] = mapped_column(Integer, default=10)
    site_daily_limit: Mapped[int] = mapped_column(Integer, default=500)
    site_monthly_limit: Mapped[int] = mapped_column(Integer, default=10000)
