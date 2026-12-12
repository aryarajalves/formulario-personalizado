from datetime import datetime
from typing import Any, Dict, List, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field


class AuditIssueItem(BaseModel):
    severity: Literal["error", "warning"]
    category: str = Field(..., min_length=1, max_length=80)
    section: str = Field(..., min_length=1, max_length=160)
    message: str = Field(..., min_length=1, max_length=1000)
    recommendation: str = Field(..., min_length=1, max_length=1000)
    entity_id: Optional[str] = Field(default=None, max_length=80)
    entity_title: Optional[str] = Field(default=None, max_length=160)


class UiAuditSectionError(BaseModel):
    kind: Literal["api", "console", "runtime", "blank_screen"] = "runtime"
    message: str = Field(..., min_length=1, max_length=600)
    status_code: Optional[int] = None
    url: Optional[str] = Field(default=None, max_length=300)


class UiAuditSectionResult(BaseModel):
    id: str = Field(..., min_length=1, max_length=120)
    label: str = Field(..., min_length=1, max_length=160)
    status: Literal["ok", "error"]
    buttons_tested: int = Field(default=0, ge=0, le=500)
    duration_ms: int = Field(default=0, ge=0)
    errors: List[UiAuditSectionError] = Field(default_factory=list)
    entity_id: Optional[str] = Field(default=None, max_length=80)
    entity_title: Optional[str] = Field(default=None, max_length=160)


class UiAuditReportPayload(BaseModel):
    duration_ms: int = Field(default=0, ge=0)
    total_sections: int = Field(default=0, ge=0, le=200)
    total_buttons_tested: int = Field(default=0, ge=0, le=5000)
    sections: List[UiAuditSectionResult] = Field(default_factory=list)


class SystemHealthAuditResponse(BaseModel):
    id: int
    trigger_type: str
    status: str
    triggered_by_user_id: Optional[int] = None
    duration_ms: int
    error_count: int
    warning_count: int
    avg_db_query_ms: float
    max_db_query_ms: float
    total_sql_queries: int
    issues_json: List[Dict[str, Any]]
    perf_metrics_json: Dict[str, Any]
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class SystemHealthAuditHistoryResponse(BaseModel):
    items: List[SystemHealthAuditResponse]
    total: int
    page: int
    limit: int
    total_pages: int
