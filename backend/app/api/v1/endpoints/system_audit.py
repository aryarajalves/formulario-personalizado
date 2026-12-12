import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.v1.endpoints.users import require_superadmin
from app.core.database import get_db
from app.core.logger import logger
from app.models.system_audit import SystemHealthAudit
from app.models.user import User
from app.schemas.system_audit import (
    SystemHealthAuditHistoryResponse,
    SystemHealthAuditResponse,
    UiAuditReportPayload,
)
from app.services.system_health_audit_service import (
    attach_ui_audit_report,
    run_backend_system_audit,
)

router = APIRouter(prefix="/system-audit", tags=["System Audit"])


@router.post("/run", response_model=SystemHealthAuditResponse, status_code=status.HTTP_201_CREATED)
def run_system_audit(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    return run_backend_system_audit(
        db=db,
        triggered_by_user_id=current_user.id,
        trigger_type="manual",
    )


@router.patch("/history/{audit_id}/ui-audit", response_model=SystemHealthAuditResponse)
def patch_ui_audit_report(
    audit_id: int,
    payload: UiAuditReportPayload,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    updated = attach_ui_audit_report(db, audit_id, payload)
    if not updated:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registro de auditoria não encontrado.",
        )
    return updated


@router.get("/history", response_model=SystemHealthAuditHistoryResponse)
def get_system_audit_history(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    total = db.query(SystemHealthAudit).count()
    total_pages = max(1, math.ceil(total / limit)) if total > 0 else 1
    offset = (page - 1) * limit

    items = (
        db.query(SystemHealthAudit)
        .order_by(SystemHealthAudit.created_at.desc(), SystemHealthAudit.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )
    return SystemHealthAuditHistoryResponse(
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.delete("/history/{audit_id}")
def delete_system_audit_record(
    audit_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    record = db.query(SystemHealthAudit).filter(SystemHealthAudit.id == audit_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registro de auditoria não encontrado.",
        )
    db.delete(record)
    db.commit()
    logger.info(f"[SYSTEM AUDIT] Registro id={audit_id} excluído por '{current_user.email}'.")
    return {"message": "Registro de auditoria excluído com sucesso."}
