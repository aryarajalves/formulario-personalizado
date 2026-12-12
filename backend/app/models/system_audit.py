from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, Index, Integer, JSON, String

from app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class SystemHealthAudit(Base):
    __tablename__ = "system_health_audits"

    id = Column(Integer, primary_key=True, index=True)
    trigger_type = Column(String(20), nullable=False, default="manual")  # 'manual' | 'scheduled'
    status = Column(String(20), nullable=False, default="ok")  # 'ok' | 'warning' | 'critical'
    triggered_by_user_id = Column(Integer, nullable=True, index=True)
    duration_ms = Column(Integer, nullable=False, default=0)
    error_count = Column(Integer, nullable=False, default=0)
    warning_count = Column(Integer, nullable=False, default=0)
    avg_db_query_ms = Column(Float, nullable=False, default=0.0)
    max_db_query_ms = Column(Float, nullable=False, default=0.0)
    total_sql_queries = Column(Integer, nullable=False, default=0)
    issues_json = Column(JSON, nullable=False, default=list)
    perf_metrics_json = Column(JSON, nullable=False, default=dict)
    created_at = Column(DateTime, default=utc_now, nullable=False, index=True)

    __table_args__ = (
        Index("idx_system_health_audits_created_id", "created_at", "id"),
    )
