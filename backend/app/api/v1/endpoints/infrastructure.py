from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.v1.endpoints.users import require_superadmin
from app.core.database import get_db
from app.core.logger import logger
from app.models.user import User
from app.schemas.infrastructure import (
    InfrastructureAlertConfigResponse,
    InfrastructureAlertConfigUpdate,
    InfrastructureMetricsResponse,
    TestWebhookRequest,
    TestWebhookResponse,
)
from app.services.infrastructure_service import (
    collect_infrastructure_metrics,
    get_or_create_alert_config,
    send_test_infra_webhook,
)

router = APIRouter(prefix="/infrastructure", tags=["Infrastructure"])


@router.get("/metrics", response_model=InfrastructureMetricsResponse)
def get_infrastructure_metrics(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    return collect_infrastructure_metrics(db)


@router.get("/alerts", response_model=InfrastructureAlertConfigResponse)
def get_infrastructure_alerts(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    config = get_or_create_alert_config(db)
    is_active = bool(
        (config.webhook_url or "").strip()
        and (config.pool_alert_enabled or config.ram_alert_enabled or config.cpu_alert_enabled)
    )
    return InfrastructureAlertConfigResponse(
        pool_alert_enabled=config.pool_alert_enabled,
        pool_alert_threshold=config.pool_alert_threshold,
        ram_alert_enabled=config.ram_alert_enabled,
        ram_alert_threshold=config.ram_alert_threshold,
        cpu_alert_enabled=config.cpu_alert_enabled,
        cpu_alert_threshold=config.cpu_alert_threshold,
        cooldown_minutes=config.cooldown_minutes,
        webhook_url=config.webhook_url,
        is_active=is_active,
    )


@router.put("/alerts", response_model=InfrastructureAlertConfigResponse)
def update_infrastructure_alerts(
    payload: InfrastructureAlertConfigUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    config = get_or_create_alert_config(db)
    config.pool_alert_enabled = payload.pool_alert_enabled
    config.pool_alert_threshold = payload.pool_alert_threshold
    config.ram_alert_enabled = payload.ram_alert_enabled
    config.ram_alert_threshold = payload.ram_alert_threshold
    config.cpu_alert_enabled = payload.cpu_alert_enabled
    config.cpu_alert_threshold = payload.cpu_alert_threshold
    config.cooldown_minutes = payload.cooldown_minutes
    config.webhook_url = payload.webhook_url
    db.commit()
    db.refresh(config)

    logger.info(
        f"Configurações de alertas de infraestrutura atualizadas por '{current_user.email}' "
        f"(RAM={config.ram_alert_threshold}%, CPU={config.cpu_alert_threshold}%, "
        f"Pool={config.pool_alert_threshold}%, Cooldown={config.cooldown_minutes}min)."
    )

    is_active = bool(
        (config.webhook_url or "").strip()
        and (config.pool_alert_enabled or config.ram_alert_enabled or config.cpu_alert_enabled)
    )
    return InfrastructureAlertConfigResponse(
        pool_alert_enabled=config.pool_alert_enabled,
        pool_alert_threshold=config.pool_alert_threshold,
        ram_alert_enabled=config.ram_alert_enabled,
        ram_alert_threshold=config.ram_alert_threshold,
        cpu_alert_enabled=config.cpu_alert_enabled,
        cpu_alert_threshold=config.cpu_alert_threshold,
        cooldown_minutes=config.cooldown_minutes,
        webhook_url=config.webhook_url,
        is_active=is_active,
    )


@router.post("/alerts/test-webhook", response_model=TestWebhookResponse)
def test_infrastructure_webhook(
    payload: TestWebhookRequest,
    current_user: User = Depends(require_superadmin),
):
    ok, status_code, message = send_test_infra_webhook(payload.webhook_url)
    if not ok:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=message,
        )
    logger.info(
        f"Webhook de teste de infraestrutura disparado com sucesso por '{current_user.email}' "
        f"(HTTP {status_code})."
    )
    return TestWebhookResponse(success=True, status_code=status_code, message=message)
