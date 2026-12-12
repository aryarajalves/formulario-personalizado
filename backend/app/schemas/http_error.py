from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field


class HttpErrorLogItem(BaseModel):
    id: int
    method: str
    path: str
    status_code: int
    detail: Optional[str] = None
    client_ip: Optional[str] = None
    duration_ms: float
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class HttpErrorSummary(BaseModel):
    total: int
    count_5xx: int
    count_429: int
    count_4xx: int


class HttpErrorListResponse(BaseModel):
    summary: HttpErrorSummary
    items: List[HttpErrorLogItem]
    total: int
    page: int
    limit: int
    total_pages: int


class HttpErrorBulkDeleteRequest(BaseModel):
    ids: List[int] = Field(..., min_length=1, max_length=500)
