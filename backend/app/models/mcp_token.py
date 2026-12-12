from datetime import datetime, timezone

from sqlalchemy import Boolean, Column, DateTime, Integer, JSON, String

from app.core.database import Base


def utc_now():
    return datetime.now(timezone.utc)


class McpToken(Base):
    __tablename__ = "mcp_tokens"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), nullable=False)
    token_prefix = Column(String(24), nullable=False, index=True)
    token_hash = Column(String(64), unique=True, nullable=False, index=True)
    scopes_json = Column(JSON, nullable=False, default=list)
    expires_at = Column(DateTime, nullable=True)
    last_used_at = Column(DateTime, nullable=True)
    is_active = Column(Boolean, default=True, nullable=False)
    created_by_user_id = Column(Integer, nullable=True)
    created_at = Column(DateTime, default=utc_now, nullable=False)
