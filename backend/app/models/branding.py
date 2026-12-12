from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Integer, String

from app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class BrandingSettings(Base):
    __tablename__ = "branding_settings"

    id = Column(Integer, primary_key=True, index=True)
    app_name = Column(String(80), nullable=False, default="Formulario")
    logo_filename = Column(String(255), nullable=True)
    login_image_filename = Column(String(255), nullable=True)
    updated_at = Column(DateTime, default=utc_now, onupdate=utc_now)
