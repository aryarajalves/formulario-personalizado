from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.core.ssrf import is_ssrf_safe_url


def _validate_optional_webhook(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = v.strip()
    if not cleaned:
        return None
    is_safe, reason = is_ssrf_safe_url(cleaned)
    if not is_safe:
        raise ValueError(f"URL de Webhook inválida ou bloqueada: {reason}")
    return cleaned


class InfrastructureAlertConfigResponse(BaseModel):
    pool_alert_enabled: bool = True
    pool_alert_threshold: int = 75
    ram_alert_enabled: bool = True
    ram_alert_threshold: int = 80
    cpu_alert_enabled: bool = True
    cpu_alert_threshold: int = 85
    cooldown_minutes: int = 15
    webhook_url: Optional[str] = None
    is_active: bool = False

    model_config = ConfigDict(from_attributes=True)


class InfrastructureAlertConfigUpdate(BaseModel):
    pool_alert_enabled: bool = True
    pool_alert_threshold: int = Field(default=75, ge=20, le=95)
    ram_alert_enabled: bool = True
    ram_alert_threshold: int = Field(default=80, ge=50, le=95)
    cpu_alert_enabled: bool = True
    cpu_alert_threshold: int = Field(default=85, ge=50, le=95)
    cooldown_minutes: int = Field(default=15, ge=1, le=1440)
    webhook_url: Optional[str] = Field(default=None, max_length=500)

    @field_validator("webhook_url")
    @classmethod
    def validate_webhook_url(cls, v: Optional[str]) -> Optional[str]:
        return _validate_optional_webhook(v)


class TestWebhookRequest(BaseModel):
    webhook_url: str = Field(..., min_length=8, max_length=500)

    @field_validator("webhook_url")
    @classmethod
    def validate_webhook_url(cls, v: str) -> str:
        cleaned = _validate_optional_webhook(v)
        if not cleaned:
            raise ValueError("Informe uma URL de Webhook válida.")
        return cleaned


class TestWebhookResponse(BaseModel):
    success: bool
    status_code: Optional[int] = None
    message: str


class RamMetrics(BaseModel):
    used_gb: float
    total_gb: float
    free_gb: float
    percent: float
    api_container_mb: float
    status: str


class CpuMetrics(BaseModel):
    percent: float
    vcpus: int
    status: str


class DailyPeaksMetrics(BaseModel):
    peak_date: str
    max_ram_percent: float
    max_ram_used_gb: float
    max_ram_at: Optional[str] = None
    max_cpu_percent: float
    max_cpu_at: Optional[str] = None
    max_pool_used: int
    max_pool_capacity: int
    max_pool_percent: float
    max_pool_at: Optional[str] = None


class DatabasePoolMetrics(BaseModel):
    in_use: int
    standby: int
    open_in_project: int
    max_capacity: int
    percent: float
    status: str
    uvicorn_workers: int
    pool_base_per_worker: int
    overflow_per_worker: int
    global_total_connections: int
    global_active_queries: int
    global_idle_connections: int
    database_name: str
    database_size_mb: float
    cluster_size_mb: float


class InfrastructureMetricsResponse(BaseModel):
    collected_at_brt: str
    ram: RamMetrics
    cpu: CpuMetrics
    peaks: DailyPeaksMetrics
    database: DatabasePoolMetrics
    alerts: InfrastructureAlertConfigResponse
