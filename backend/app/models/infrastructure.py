from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String

from app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class InfrastructureAlertConfig(Base):
    __tablename__ = "infrastructure_alert_configs"

    id = Column(Integer, primary_key=True, index=True)
    pool_alert_enabled = Column(Boolean, default=True, nullable=False)
    pool_alert_threshold = Column(Integer, default=75, nullable=False)
    ram_alert_enabled = Column(Boolean, default=True, nullable=False)
    ram_alert_threshold = Column(Integer, default=80, nullable=False)
    cpu_alert_enabled = Column(Boolean, default=True, nullable=False)
    cpu_alert_threshold = Column(Integer, default=85, nullable=False)
    cooldown_minutes = Column(Integer, default=15, nullable=False)
    webhook_url = Column(String(500), nullable=True)
    last_pool_alert_at = Column(DateTime, nullable=True)
    last_ram_alert_at = Column(DateTime, nullable=True)
    last_cpu_alert_at = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)


class InfrastructureDailyPeak(Base):
    __tablename__ = "infrastructure_daily_peaks"

    id = Column(Integer, primary_key=True, index=True)
    peak_date = Column(String(10), unique=True, index=True, nullable=False)
    max_ram_percent = Column(Float, default=0.0, nullable=False)
    max_ram_used_gb = Column(Float, default=0.0, nullable=False)
    max_ram_at = Column(String(30), nullable=True)
    max_cpu_percent = Column(Float, default=0.0, nullable=False)
    max_cpu_at = Column(String(30), nullable=True)
    max_pool_used = Column(Integer, default=0, nullable=False)
    max_pool_capacity = Column(Integer, default=50, nullable=False)
    max_pool_percent = Column(Float, default=0.0, nullable=False)
    max_pool_at = Column(String(30), nullable=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)
