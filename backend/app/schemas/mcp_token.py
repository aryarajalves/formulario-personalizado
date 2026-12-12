from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class McpToolCatalogItem(BaseModel):
    name: str
    label: str
    description: str
    group: str
    group_label: str


class McpConnectionInfoResponse(BaseModel):
    mcp_url: str
    header_key: str = "Authorization"
    header_value_example: str = "Bearer <seu token form_...>"
    public_app_url_configured: bool
    public_app_url: Optional[str] = None
    tools_catalog: List[McpToolCatalogItem]


class McpTokenCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    scopes: List[str] = Field(..., min_length=1)
    expires_in_days: Optional[int] = Field(default=None, ge=1, le=3650)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("Informe um nome com pelo menos 2 caracteres.")
        return cleaned


class McpTokenResponse(BaseModel):
    id: int
    name: str
    token_prefix: str
    scopes: List[str]
    expires_at: Optional[datetime] = None
    last_used_at: Optional[datetime] = None
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


class McpTokenCreateResponse(McpTokenResponse):
    plain_token: str
