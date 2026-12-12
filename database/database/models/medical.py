from datetime import date

from sqlalchemy import Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from database.base import Base, IntPKMixin, TimestampMixin
from database.models.dog import Dog
from database.models.user import User


class MedicalRecord(IntPKMixin, TimestampMixin, Base):
    __tablename__ = "medical_records"

    dog_id: Mapped[int] = mapped_column(ForeignKey("dogs.id", ondelete="CASCADE"), index=True)
    recorded_by_id: Mapped[int | None] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"))
    record_date: Mapped[date] = mapped_column(Date)
    type: Mapped[str] = mapped_column(String(50))
    notes: Mapped[str | None] = mapped_column(Text)

    dog: Mapped[Dog] = relationship(back_populates="medical_records")
    recorded_by: Mapped[User | None] = relationship()
