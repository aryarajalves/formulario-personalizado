from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, Response, status
from fastapi.responses import JSONResponse
from sqlalchemy.orm import Session

from app.api.v1.endpoints.users import require_superadmin
from app.core.config import settings
from app.core.database import get_db
from app.core.logger import logger
from app.models.mcp_token import McpToken
from app.models.user import User
from app.schemas.mcp_token import (
    McpConnectionInfoResponse,
    McpTokenCreate,
    McpTokenCreateResponse,
    McpTokenResponse,
    McpToolCatalogItem,
)
from app.services.mcp_catalog import MCP_TOOLS_CATALOG
from app.services.mcp_service import (
    authenticate_mcp_token,
    create_mcp_token_record,
    handle_mcp_jsonrpc,
)

router = APIRouter(prefix="/mcp-tokens", tags=["MCP & Tokens"])
mcp_server_router = APIRouter(tags=["MCP Protocol"])


def _to_token_response(rec: McpToken) -> McpTokenResponse:
    return McpTokenResponse(
        id=rec.id,
        name=rec.name,
        token_prefix=rec.token_prefix,
        scopes=list(rec.scopes_json or []),
        expires_at=rec.expires_at,
        last_used_at=rec.last_used_at,
        is_active=rec.is_active,
        created_at=rec.created_at,
    )


def _build_mcp_url(request: Request) -> str:
    forwarded_proto = request.headers.get("x-forwarded-proto")
    forwarded_host = request.headers.get("x-forwarded-host") or request.headers.get("host")
    if forwarded_host:
        proto = (forwarded_proto or request.url.scheme or "http").split(",")[0].strip()
        host = forwarded_host.split(",")[0].strip()
        return f"{proto}://{host}/mcp"
    base = str(request.base_url).rstrip("/")
    return f"{base}/mcp"


@router.get("/info", response_model=McpConnectionInfoResponse)
def get_mcp_connection_info(
    request: Request,
    current_user: User = Depends(require_superadmin),
):
    public_url = (settings.PUBLIC_APP_URL or "").strip() or None
    return McpConnectionInfoResponse(
        mcp_url=_build_mcp_url(request),
        header_key="Authorization",
        header_value_example="Bearer <seu token form_...>",
        public_app_url_configured=bool(public_url),
        public_app_url=public_url,
        tools_catalog=[
            McpToolCatalogItem(
                name=t["name"],
                label=t["label"],
                description=t["description"],
                group=t["group"],
                group_label=t["group_label"],
            )
            for t in MCP_TOOLS_CATALOG
        ],
    )


@router.get("", response_model=List[McpTokenResponse])
def list_mcp_tokens(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    tokens = db.query(McpToken).order_by(McpToken.created_at.desc(), McpToken.id.desc()).all()
    return [_to_token_response(t) for t in tokens]


@router.post("", response_model=McpTokenCreateResponse, status_code=status.HTTP_201_CREATED)
def create_mcp_token(
    payload: McpTokenCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    record, plain_token = create_mcp_token_record(
        db=db,
        name=payload.name,
        scopes=payload.scopes,
        expires_in_days=payload.expires_in_days,
        created_by_user_id=current_user.id,
    )
    base = _to_token_response(record)
    return McpTokenCreateResponse(**base.model_dump(), plain_token=plain_token)


@router.delete("/{token_id}")
def delete_mcp_token(
    token_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_superadmin),
):
    record = db.query(McpToken).filter(McpToken.id == token_id).first()
    if not record:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Token MCP não encontrado.")
    db.delete(record)
    db.commit()
    logger.info(f"[MCP TOKEN] Token id={token_id} revogado/excluído por '{current_user.email}'.")
    return {"message": "Token MCP revogado com sucesso."}


@mcp_server_router.post("/mcp")
async def mcp_streamable_http_endpoint(
    request: Request,
    authorization: Optional[str] = Header(default=None),
    db: Session = Depends(get_db),
):
    """Endpoint MCP Streamable HTTP (JSON-RPC 2.0) autenticado por Bearer Token."""
    token_record = authenticate_mcp_token(db, authorization)
    if not token_record:
        return JSONResponse(
            status_code=status.HTTP_401_UNAUTHORIZED,
            content={"detail": "Token MCP inválido, revogado ou expirado."},
        )

    try:
        body: Dict[str, Any] = await request.json()
    except Exception:
        return JSONResponse(
            status_code=status.HTTP_400_BAD_REQUEST,
            content={
                "jsonrpc": "2.0",
                "id": None,
                "error": {"code": -32700, "message": "JSON inválido."},
            },
        )

    http_status, payload = handle_mcp_jsonrpc(db, token_record, body)
    if payload is None:
        return Response(status_code=http_status)
    return JSONResponse(status_code=http_status, content=payload)
