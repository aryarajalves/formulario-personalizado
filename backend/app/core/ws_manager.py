import asyncio
from collections import defaultdict
from typing import Any, Dict, Optional, Set

from fastapi import WebSocket

from app.core.logger import logger


class FormWebSocketManager:
    """Gerencia conexões WebSocket autenticadas por formulário para atualizações em tempo real."""

    def __init__(self) -> None:
        self._connections: Dict[int, Set[WebSocket]] = defaultdict(set)
        self._loop: Optional[asyncio.AbstractEventLoop] = None

    def set_event_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._loop = loop

    async def connect(self, form_id: int, websocket: WebSocket) -> None:
        self._loop = asyncio.get_running_loop()
        await websocket.accept()
        self._connections[form_id].add(websocket)
        logger.info(f"WebSocket conectado para form_id={form_id} (ativos={len(self._connections[form_id])})")

    def disconnect(self, form_id: int, websocket: WebSocket) -> None:
        conns = self._connections.get(form_id)
        if not conns:
            return
        conns.discard(websocket)
        if not conns:
            self._connections.pop(form_id, None)

    async def broadcast(self, form_id: int, event_type: str, data: Optional[Dict[str, Any]] = None) -> None:
        conns = list(self._connections.get(form_id, ()))
        if not conns:
            return
        payload = {"type": event_type, "form_id": form_id, "data": data or {}}
        dead: list[WebSocket] = []
        for ws in conns:
            try:
                await ws.send_json(payload)
            except Exception as exc:
                logger.warning(f"Falha ao enviar evento WebSocket ({event_type}) para form_id={form_id}: {exc}")
                dead.append(ws)
        for ws in dead:
            self.disconnect(form_id, ws)

    def notify_form_event(self, form_id: int, event_type: str, data: Optional[Dict[str, Any]] = None) -> None:
        """Dispara broadcast de forma segura a partir de rotas síncronas ou background tasks."""
        if not self._connections.get(form_id):
            return
        try:
            running_loop = asyncio.get_running_loop()
            running_loop.create_task(self.broadcast(form_id, event_type, data))
            return
        except RuntimeError:
            pass

        if self._loop and not self._loop.is_closed():
            try:
                asyncio.run_coroutine_threadsafe(self.broadcast(form_id, event_type, data), self._loop)
            except Exception as exc:
                logger.warning(f"Não foi possível agendar broadcast WebSocket para form_id={form_id}: {exc}")


ws_manager = FormWebSocketManager()
