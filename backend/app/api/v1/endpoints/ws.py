from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.logger import logger
from app.core.security import decode_access_token
from app.core.ws_manager import ws_manager
from app.models.form import Form
from app.models.user import User

router = APIRouter()


def _authenticate_ws_for_form(db: Session, token: str, form_id: int) -> bool:
    """Valida JWT e garante que o usuário autenticado tem acesso ao formulário (anti-IDOR)."""
    if not token:
        return False
    payload = decode_access_token(token)
    if not payload or "sub" not in payload:
        return False
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError):
        return False

    user = db.query(User).filter(User.id == user_id, User.is_active.is_(True)).first()
    if not user:
        return False
    form = db.query(Form).filter(Form.id == form_id).first()
    if not form:
        return False
    if form.user_id != user.id and user.role != "superadmin":
        return False
    return True


@router.websocket("/forms/{form_id}/ws")
async def form_realtime_ws(
    websocket: WebSocket,
    form_id: int,
    token: str = Query(""),
    db: Session = Depends(get_db),
):
    """Canal WebSocket autenticado para atualizações em tempo real de agendamentos e eventos do formulário."""
    if not _authenticate_ws_for_form(db, token, form_id):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    await ws_manager.connect(form_id, websocket)
    try:
        await websocket.send_json({"type": "connected", "form_id": form_id})
        while True:
            msg = await websocket.receive_text()
            if msg == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        ws_manager.disconnect(form_id, websocket)
    except Exception as exc:
        logger.warning(f"Conexão WebSocket encerrada com erro em form_id={form_id}: {exc}")
        ws_manager.disconnect(form_id, websocket)
