"""
Serviço de Tokens MCP e Execução de Ferramentas (Streamable HTTP JSON-RPC 2.0).
"""
import hashlib
import json
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import httpx
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logger import logger
from app.core.security import get_password_hash
from app.core.ssrf import is_ssrf_safe_url
from app.models.form import Form, FormResponseData, ScheduledWebhook, WebhookDeliveryLog
from app.models.mcp_token import McpToken
from app.models.user import Invite, PasswordResetToken, User
from app.schemas.user import UserManualCreate
from app.services.branding_service import get_or_create_branding
from app.services.docker_logs_service import fetch_container_logs
from app.services.mcp_catalog import MCP_TOOL_BY_NAME, MCP_TOOL_NAMES, MCP_TOOLS_CATALOG
from app.services.system_health_audit_service import run_backend_system_audit

MCP_PROTOCOL_VERSION = "2025-03-26"


def _hash_token(plain_token: str) -> str:
    return hashlib.sha256(plain_token.encode("utf-8")).hexdigest()


def _public_url(path: str) -> str:
    base = (settings.PUBLIC_APP_URL or "").strip().rstrip("/")
    if not base:
        return path
    return f"{base}{path}"


def create_mcp_token_record(
    db: Session,
    name: str,
    scopes: List[str],
    expires_in_days: Optional[int],
    created_by_user_id: int,
) -> Tuple[McpToken, str]:
    valid_scopes = sorted({s for s in scopes if s in MCP_TOOL_NAMES})
    if not valid_scopes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selecione ao menos uma ferramenta válida do catálogo MCP.",
        )

    raw_secret = secrets.token_hex(24)
    plain_token = f"form_{raw_secret}"
    token_prefix = f"{plain_token[:13]}..."
    token_hash = _hash_token(plain_token)

    expires_at = None
    if expires_in_days is not None:
        expires_at = datetime.now(timezone.utc) + timedelta(days=expires_in_days)

    record = McpToken(
        name=name.strip(),
        token_prefix=token_prefix,
        token_hash=token_hash,
        scopes_json=valid_scopes,
        expires_at=expires_at,
        is_active=True,
        created_by_user_id=created_by_user_id,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    logger.info(
        f"[MCP TOKEN] Token '{record.name}' (id={record.id}, escopos={len(valid_scopes)}) "
        f"criado pelo usuário id={created_by_user_id}."
    )
    return record, plain_token


def authenticate_mcp_token(db: Session, authorization: Optional[str]) -> Optional[McpToken]:
    if not authorization or not authorization.startswith("Bearer "):
        return None
    plain = authorization.split(" ", 1)[1].strip()
    if not plain.startswith("form_"):
        return None

    token_hash = _hash_token(plain)
    record = db.query(McpToken).filter(McpToken.token_hash == token_hash, McpToken.is_active == True).first()  # noqa: E712
    if not record:
        return None

    if record.expires_at is not None:
        exp = record.expires_at
        if exp.tzinfo is None:
            exp = exp.replace(tzinfo=timezone.utc)
        if datetime.now(timezone.utc) > exp:
            return None

    record.last_used_at = datetime.now(timezone.utc)
    db.commit()
    return record


def _execute_tool(db: Session, token_record: McpToken, tool_name: str, args: Dict[str, Any]) -> Dict[str, Any]:
    if tool_name == "list_users":
        limit = min(max(int(args.get("limit", 50)), 1), 100)
        q = db.query(User)
        if args.get("role"):
            q = q.filter(User.role == args["role"])
        users = q.order_by(User.id.asc()).limit(limit).all()
        return {
            "total": len(users),
            "users": [
                {
                    "id": u.id,
                    "name": u.name,
                    "email": u.email,
                    "whatsapp": u.whatsapp,
                    "role": u.role,
                    "is_active": u.is_active,
                    "created_at": u.created_at.isoformat() if u.created_at else None,
                }
                for u in users
            ],
        }

    if tool_name == "create_user_manual":
        validated = UserManualCreate(
            name=args.get("name", ""),
            email=args.get("email", ""),
            password=args.get("password", ""),
            role=args.get("role", "user"),
            whatsapp=args.get("whatsapp"),
        )
        existing = db.query(User).filter(User.email == validated.email).first()
        if existing:
            raise ValueError("Já existe um usuário cadastrado com este e-mail.")
        new_user = User(
            email=validated.email,
            name=validated.name,
            whatsapp=validated.whatsapp,
            hashed_password=get_password_hash(validated.password),
            role=validated.role,
            is_active=True,
        )
        db.add(new_user)
        db.commit()
        db.refresh(new_user)
        return {
            "created": True,
            "user": {
                "id": new_user.id,
                "name": new_user.name,
                "email": new_user.email,
                "whatsapp": new_user.whatsapp,
                "role": new_user.role,
            },
        }

    if tool_name == "list_invites":
        limit = min(max(int(args.get("limit", 50)), 1), 100)
        invites = db.query(Invite).order_by(Invite.id.desc()).limit(limit).all()
        return {
            "total": len(invites),
            "invites": [
                {
                    "id": inv.id,
                    "role": inv.role,
                    "is_used": inv.is_used,
                    "used_by_email": inv.used_by_email,
                    "expires_at": inv.expires_at.isoformat() if inv.expires_at else None,
                    "invite_url": _public_url(f"/register?token={inv.token}"),
                }
                for inv in invites
            ],
        }

    if tool_name == "create_invite_link":
        role = args.get("role", "user")
        if role not in ("user", "admin"):
            raise ValueError("Perfil inválido. Use 'user' ou 'admin'.")
        hours = min(max(int(args.get("duration_hours", 24)), 1), 720)
        token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=hours)
        invite = Invite(token=token, role=role, expires_at=expires_at, is_used=False)
        db.add(invite)
        db.commit()
        db.refresh(invite)
        return {
            "id": invite.id,
            "role": invite.role,
            "expires_at": expires_at.isoformat(),
            "invite_url": _public_url(f"/register?token={token}"),
            "public_app_url_configured": bool((settings.PUBLIC_APP_URL or "").strip()),
        }

    if tool_name == "generate_password_reset_link":
        user_id = int(args["user_id"])
        target = db.query(User).filter(User.id == user_id).first()
        if not target:
            raise ValueError("Usuário não encontrado.")
        if target.role == "superadmin":
            raise ValueError("Não é permitido redefinir a senha do Super Admin via MCP.")
        token = secrets.token_urlsafe(32)
        expires_at = datetime.now(timezone.utc) + timedelta(hours=24)
        rec = PasswordResetToken(user_id=target.id, token=token, expires_at=expires_at, is_used=False)
        db.add(rec)
        db.commit()
        return {
            "user_email": target.email,
            "user_name": target.name,
            "expires_at": expires_at.isoformat(),
            "reset_url": _public_url(f"/reset-password?token={token}"),
        }

    if tool_name == "list_forms":
        limit = min(max(int(args.get("limit", 50)), 1), 100)
        forms = db.query(Form).order_by(Form.id.desc()).limit(limit).all()
        return {
            "total": len(forms),
            "forms": [
                {
                    "id": f.id,
                    "title": f.title,
                    "slug": f.slug,
                    "status": f.status,
                    "responses_count": f.responses_count,
                    "completion_rate": f.completion_rate,
                    "public_url": _public_url(f"/form/{f.slug}"),
                }
                for f in forms
            ],
        }

    if tool_name == "get_form":
        form_id = int(args["form_id"])
        frm = db.query(Form).filter(Form.id == form_id).first()
        if not frm:
            raise ValueError("Formulário não encontrado.")
        return {
            "id": frm.id,
            "title": frm.title,
            "slug": frm.slug,
            "status": frm.status,
            "webhook_url": frm.webhook_url,
            "questions_count": len(frm.questions or []),
            "questions": frm.questions or [],
            "flows": frm.flows or [],
            "public_url": _public_url(f"/form/{frm.slug}"),
        }

    if tool_name == "create_form":
        title = str(args.get("title", "")).strip()
        if len(title) < 2:
            raise ValueError("Informe um título com pelo menos 2 caracteres.")
        webhook_url = (args.get("webhook_url") or "").strip() or None
        if webhook_url:
            ok, reason = is_ssrf_safe_url(webhook_url)
            if not ok:
                raise ValueError(f"Webhook bloqueado: {reason}")
        owner_id = token_record.created_by_user_id or 1
        slug = f"form-{secrets.token_hex(4)}"
        frm = Form(title=title, slug=slug, status="PUBLICADO", webhook_url=webhook_url, user_id=owner_id)
        db.add(frm)
        db.commit()
        db.refresh(frm)
        return {"id": frm.id, "title": frm.title, "slug": frm.slug, "public_url": _public_url(f"/form/{frm.slug}")}

    if tool_name == "update_form":
        form_id = int(args["form_id"])
        frm = db.query(Form).filter(Form.id == form_id).first()
        if not frm:
            raise ValueError("Formulário não encontrado.")
        if "title" in args and str(args["title"]).strip():
            frm.title = str(args["title"]).strip()
        if "status" in args and args["status"] in ("PUBLICADO", "RASCUNHO", "PAUSADO"):
            frm.status = args["status"]
        if "webhook_url" in args:
            wh = (args["webhook_url"] or "").strip() or None
            if wh:
                ok, reason = is_ssrf_safe_url(wh)
                if not ok:
                    raise ValueError(f"Webhook bloqueado: {reason}")
            frm.webhook_url = wh
        db.commit()
        db.refresh(frm)
        return {"updated": True, "id": frm.id, "title": frm.title, "status": frm.status, "webhook_url": frm.webhook_url}

    if tool_name == "list_form_responses":
        form_id = int(args["form_id"])
        page = max(int(args.get("page", 1)), 1)
        limit = min(max(int(args.get("limit", 20)), 1), 100)
        q = db.query(FormResponseData).filter(FormResponseData.form_id == form_id)
        if args.get("status"):
            q = q.filter(FormResponseData.status == args["status"])
        total = q.count()
        rows = q.order_by(FormResponseData.created_at.desc(), FormResponseData.id.desc()).offset((page - 1) * limit).limit(limit).all()
        return {
            "total": total,
            "page": page,
            "limit": limit,
            "items": [
                {
                    "id": r.id,
                    "contact_name": r.contact_name,
                    "contact_email": r.contact_email,
                    "contact_phone": r.contact_phone,
                    "status": r.status,
                    "completion_percent": r.completion_percent,
                    "answers": r.answers,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ],
        }

    if tool_name == "list_webhook_logs":
        form_id = int(args["form_id"])
        limit = min(max(int(args.get("limit", 20)), 1), 100)
        logs = (
            db.query(WebhookDeliveryLog)
            .filter(WebhookDeliveryLog.form_id == form_id)
            .order_by(WebhookDeliveryLog.created_at.desc(), WebhookDeliveryLog.id.desc())
            .limit(limit)
            .all()
        )
        return {
            "total": len(logs),
            "logs": [
                {
                    "id": item.id,
                    "status_code": item.status_code,
                    "success": item.success,
                    "error_message": item.error_message,
                    "duration_ms": item.duration_ms,
                    "created_at": item.created_at.isoformat() if item.created_at else None,
                }
                for item in logs
            ],
        }

    if tool_name == "list_form_bookings":
        form_id = int(args["form_id"])
        page = max(int(args.get("page", 1)), 1)
        limit = min(max(int(args.get("limit", 20)), 1), 100)
        q = db.query(FormResponseData).filter(
            FormResponseData.form_id == form_id,
            FormResponseData.google_calendar_event_id.isnot(None),
        )
        total = q.count()
        rows = q.order_by(FormResponseData.created_at.desc(), FormResponseData.id.desc()).offset((page - 1) * limit).limit(limit).all()
        return {
            "total": total,
            "page": page,
            "items": [
                {
                    "id": r.id,
                    "contact_name": r.contact_name,
                    "contact_email": r.contact_email,
                    "contact_phone": r.contact_phone,
                    "google_calendar_event_id": r.google_calendar_event_id,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ],
        }

    if tool_name == "list_form_reminders":
        form_id = int(args["form_id"])
        limit = min(max(int(args.get("limit", 20)), 1), 100)
        q = db.query(ScheduledWebhook).filter(ScheduledWebhook.form_id == form_id)
        if args.get("status"):
            q = q.filter(ScheduledWebhook.status == args["status"])
        items = q.order_by(ScheduledWebhook.scheduled_for.desc(), ScheduledWebhook.id.desc()).limit(limit).all()
        return {
            "total": len(items),
            "reminders": [
                {
                    "id": rem.id,
                    "reminder_type": rem.reminder_type,
                    "status": rem.status,
                    "scheduled_for": rem.scheduled_for.isoformat() if rem.scheduled_for else None,
                    "sent_at": rem.sent_at.isoformat() if rem.sent_at else None,
                    "status_code": rem.status_code,
                    "error_message": rem.error_message,
                }
                for rem in items
            ],
        }

    if tool_name == "dispatch_reminder":
        reminder_id = int(args["reminder_id"])
        rem = db.query(ScheduledWebhook).filter(ScheduledWebhook.id == reminder_id).first()
        if not rem:
            raise ValueError("Lembrete não encontrado.")
        ok, reason = is_ssrf_safe_url(rem.webhook_url or "")
        if not ok:
            raise ValueError(f"URL bloqueada por SSRF: {reason}")
        with httpx.Client(timeout=10.0) as http_client:
            resp = http_client.post(rem.webhook_url, json=rem.payload)
        rem.status_code = resp.status_code
        rem.sent_at = datetime.now(timezone.utc)
        rem.status = "SENT" if 200 <= resp.status_code < 300 else "FAILED"
        db.commit()
        return {"dispatched": rem.status == "SENT", "status_code": resp.status_code, "status": rem.status}

    if tool_name == "run_system_audit":
        audit = run_backend_system_audit(db=db, triggered_by_user_id=token_record.created_by_user_id, trigger_type="manual")
        return {
            "audit_id": audit.id,
            "status": audit.status,
            "error_count": audit.error_count,
            "warning_count": audit.warning_count,
            "avg_db_query_ms": audit.avg_db_query_ms,
            "issues": audit.issues_json,
        }

    if tool_name == "get_container_logs":
        service = str(args.get("service", "backend"))
        tail = min(max(int(args.get("tail", 80)), 10), 300)
        lines = fetch_container_logs(service, tail=tail)
        return {"service": service, "lines_count": len(lines), "lines": lines}

    raise ValueError(f"Ferramenta desconhecida: {tool_name}")


def handle_mcp_jsonrpc(db: Session, token_record: McpToken, body: Dict[str, Any]) -> Tuple[int, Optional[Dict[str, Any]]]:
    req_id = body.get("id")
    method = body.get("method")
    params = body.get("params") or {}

    if method == "notifications/initialized":
        return status.HTTP_202_ACCEPTED, None

    if method == "ping":
        return status.HTTP_200_OK, {"jsonrpc": "2.0", "id": req_id, "result": {}}

    if method == "initialize":
        branding = get_or_create_branding(db)
        return status.HTTP_200_OK, {
            "jsonrpc": "2.0",
            "id": req_id,
            "result": {
                "protocolVersion": MCP_PROTOCOL_VERSION,
                "capabilities": {"tools": {}},
                "serverInfo": {
                    "name": f"{branding.app_name or 'Formulario'} MCP",
                    "version": "1.0.0",
                },
            },
        }

    allowed = set(token_record.scopes_json or [])

    if method == "tools/list":
        tools = [
            {
                "name": t["name"],
                "description": t["description"],
                "inputSchema": t["inputSchema"],
            }
            for t in MCP_TOOLS_CATALOG
            if t["name"] in allowed
        ]
        return status.HTTP_200_OK, {"jsonrpc": "2.0", "id": req_id, "result": {"tools": tools}}

    if method == "tools/call":
        tool_name = params.get("name")
        arguments = params.get("arguments") or {}
        if tool_name not in MCP_TOOL_BY_NAME:
            return status.HTTP_200_OK, {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {"code": -32601, "message": f"Ferramenta '{tool_name}' não existe."},
            }
        if tool_name not in allowed:
            return status.HTTP_200_OK, {
                "jsonrpc": "2.0",
                "id": req_id,
                "error": {
                    "code": -32003,
                    "message": f"Este token não possui permissão para executar '{tool_name}'.",
                },
            }
        try:
            result_data = _execute_tool(db, token_record, tool_name, arguments)
            return status.HTTP_200_OK, {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "content": [
                        {
                            "type": "text",
                            "text": json.dumps(result_data, ensure_ascii=False, indent=2),
                        }
                    ]
                },
            }
        except Exception as exc:
            logger.error(f"[MCP CALL ERROR] tool={tool_name} token_id={token_record.id}: {exc}")
            return status.HTTP_200_OK, {
                "jsonrpc": "2.0",
                "id": req_id,
                "result": {
                    "isError": True,
                    "content": [{"type": "text", "text": f"Erro ao executar '{tool_name}': {exc}"}],
                },
            }

    return status.HTTP_200_OK, {
        "jsonrpc": "2.0",
        "id": req_id,
        "error": {"code": -32601, "message": f"Método MCP não suportado: {method}"},
    }
