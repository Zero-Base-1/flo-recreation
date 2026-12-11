from datetime import date, datetime
from sqlalchemy import Boolean, Date, DateTime, Float, ForeignKey, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column
from app.db.database import Base


class AnonymousProfile(Base):
    """Decoupled anonymous account with zero PII (used in Anonymous Mode)."""
    __tablename__ = "anonymous_profiles"

    anon_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    age_band: Mapped[str | None] = mapped_column(String(32), nullable=True)
    goal: Mapped[str] = mapped_column(String(32), default="track_cycle")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class StandardUser(Base):
    """Optional standard account for cloud sync (isolated from AnonymousProfile)."""
    __tablename__ = "standard_users"

    user_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    age_band: Mapped[str | None] = mapped_column(String(32), nullable=True)
    goal: Mapped[str] = mapped_column(String(32), default="track_cycle")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class CyclePeriod(Base):
    """Logged menstrual bleeding episodes."""
    __tablename__ = "cycle_periods"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject_id: Mapped[str] = mapped_column(String(64), index=True)
    start_date: Mapped[date] = mapped_column(Date, index=True)
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    flow_intensity: Mapped[str] = mapped_column(String(16), default="medium")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)


class DailyLog(Base):
    """Daily symptoms, moods, lifestyle, and fertility biomarkers (70+ supported tags)."""
    __tablename__ = "daily_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject_id: Mapped[str] = mapped_column(String(64), index=True)
    log_date: Mapped[date] = mapped_column(Date, index=True)
    symptoms: Mapped[list[str]] = mapped_column(JSON, default=list)
    moods: Mapped[list[str]] = mapped_column(JSON, default=list)
    lifestyle: Mapped[list[str]] = mapped_column(JSON, default=list)
    flow: Mapped[str | None] = mapped_column(String(16), nullable=True)
    bbt_celsius: Mapped[float | None] = mapped_column(Float, nullable=True)
    cervical_mucus: Mapped[str | None] = mapped_column(String(32), nullable=True)
    lh_test: Mapped[str | None] = mapped_column(String(16), nullable=True)  # negative | high | peak
    water_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    sleep_hours: Mapped[float | None] = mapped_column(Float, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)


class PredictionSnapshot(Base):
    """Cached prediction output for auditing and trend comparison."""
    __tablename__ = "prediction_snapshots"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    subject_id: Mapped[str] = mapped_column(String(64), index=True)
    predicted_period_start: Mapped[date] = mapped_column(Date)
    ovulation_date: Mapped[date] = mapped_column(Date)
    predicted_cycle_length: Mapped[float] = mapped_column(Float)
    missed_log_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow)
