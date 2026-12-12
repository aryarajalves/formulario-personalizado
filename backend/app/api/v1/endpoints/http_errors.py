import math
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import case, func, or_
from sqlalchemy.orm import Session

from app.api.v1.endpoints.users import require_superadmin
from app.core.database import get_db
from app.core.logger import logger
from app.models.http_error import HttpErrorLog
from app.models.user import User
from app.schemas.http_error import (
    HttpErrorBulkDeleteRequest,
    HttpErrorListResponse,
    HttpErrorSummary,
)

router = APIRouter(prefix="/http-errors", tags=["HTTP Errors"])


@router.get("", response_model=HttpErrorListResponse)
def list_http_errors(
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=20, ge=1, le=100),
    search: Optional[str] = Query(default=None, max_length=200),
    status_filter: str = Query(default="all", max_length=20),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    # Resumo global agregado direto no banco (COUNT / CASE)
    agg = db.query(
        func.count(HttpErrorLog.id).label("total"),
        func.coalesce(
            func.sum(case((HttpErrorLog.status_code >= 500, 1), else_=0)), 0
        ).label("count_5xx"),
        func.coalesce(
            func.sum(case((HttpErrorLog.status_code == 429, 1), else_=0)), 0
        ).label("count_429"),
        func.coalesce(
            func.sum(
                case(
                    ((HttpErrorLog.status_code >= 400) & (HttpErrorLog.status_code < 500), 1),
                    else_=0,
                )
            ),
            0,
        ).label("count_4xx"),
    ).first()

    summary = HttpErrorSummary(
        total=int(agg.total or 0),
        count_5xx=int(agg.count_5xx or 0),
        count_429=int(agg.count_429 or 0),
        count_4xx=int(agg.count_4xx or 0),
    )

    q = db.query(HttpErrorLog)

    sf = (status_filter or "all").strip().lower()
    if sf == "5xx":
        q = q.filter(HttpErrorLog.status_code >= 500)
    elif sf == "4xx":
        q = q.filter(HttpErrorLog.status_code >= 400, HttpErrorLog.status_code < 500)
    elif sf == "429":
        q = q.filter(HttpErrorLog.status_code == 429)
    elif sf.isdigit():
        q = q.filter(HttpErrorLog.status_code == int(sf))

    cleaned_search = (search or "").strip()
    if cleaned_search:
        like_term = f"%{cleaned_search}%"
        q = q.filter(
            or_(
                HttpErrorLog.path.ilike(like_term),
                HttpErrorLog.detail.ilike(like_term),
                HttpErrorLog.client_ip.ilike(like_term),
                HttpErrorLog.method.ilike(like_term),
            )
        )

    total = q.count()
    total_pages = max(1, math.ceil(total / limit)) if total > 0 else 1
    offset = (page - 1) * limit

    items = (
        q.order_by(HttpErrorLog.created_at.desc(), HttpErrorLog.id.desc())
        .offset(offset)
        .limit(limit)
        .all()
    )

    return HttpErrorListResponse(
        summary=summary,
        items=items,
        total=total,
        page=page,
        limit=limit,
        total_pages=total_pages,
    )


@router.delete("/{error_id}")
def delete_http_error(
    error_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    record = db.query(HttpErrorLog).filter(HttpErrorLog.id == error_id).first()
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Registro de erro HTTP não encontrado.",
        )
    db.delete(record)
    db.commit()
    return {"message": "Erro HTTP removido com sucesso."}


@router.post("/bulk-delete")
def bulk_delete_http_errors(
    payload: HttpErrorBulkDeleteRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    deleted = (
        db.query(HttpErrorLog)
        .filter(HttpErrorLog.id.in_(payload.ids))
        .delete(synchronize_session=False)
    )
    db.commit()
    logger.info(f"[HTTP ERRORS] {deleted} erro(s) excluído(s) em lote por '{current_user.email}'.")
    return {"message": f"{deleted} erro(s) excluído(s) com sucesso.", "deleted_count": deleted}


@router.delete("")
def clear_all_http_errors(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    deleted = db.query(HttpErrorLog).delete(synchronize_session=False)
    db.commit()
    logger.info(f"[HTTP ERRORS] Histórico limpo ({deleted} registro(s)) por '{current_user.email}'.")
    return {"message": f"{deleted} erro(s) HTTP removidos com sucesso.", "deleted_count": deleted}
