from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Index, Integer, String, Text

from app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class HttpErrorLog(Base):
    __tablename__ = "http_error_logs"

    id = Column(Integer, primary_key=True, index=True)
    method = Column(String(12), nullable=False)
    path = Column(String(300), nullable=False, index=True)
    status_code = Column(Integer, nullable=False, index=True)
    detail = Column(Text, nullable=True)
    client_ip = Column(String(64), nullable=True)
    duration_ms = Column(Float, nullable=False, default=0.0)
    created_at = Column(DateTime, default=utc_now, nullable=False, index=True)

    __table_args__ = (
        Index("idx_http_error_logs_created_id", "created_at", "id"),
    )
