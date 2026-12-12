"""
Middleware ASGI/HTTP para captura automática de erros HTTP (>= 400) na tabela http_error_logs.
"""
import json
import time

from fastapi import Request
from fastapi.responses import Response

from app.core.database import SessionLocal
from app.core.logger import logger
from app.core.rate_limiter import get_client_ip
from app.models.http_error import HttpErrorLog


def _extract_error_detail(body_bytes: bytes, status_code: int) -> str:
    if not body_bytes:
        return f"Erro HTTP {status_code}"
    try:
        parsed = json.loads(body_bytes.decode("utf-8", errors="replace"))
        if isinstance(parsed, dict):
            detail = parsed.get("detail") or parsed.get("message") or parsed.get("error")
            if detail is not None:
                return str(detail)[:1000]
        return str(parsed)[:1000]
    except Exception:
        return body_bytes.decode("utf-8", errors="replace").strip()[:1000] or f"Erro HTTP {status_code}"


def _persist_http_error(
    method: str,
    path: str,
    status_code: int,
    detail: str,
    client_ip: str,
    duration_ms: float,
) -> None:
    db = SessionLocal()
    try:
        entry = HttpErrorLog(
            method=method[:12],
            path=path[:300],
            status_code=status_code,
            detail=detail[:1000] if detail else None,
            client_ip=(client_ip or "")[:64],
            duration_ms=round(duration_ms, 1),
        )
        db.add(entry)
        db.commit()
    except Exception as exc:
        logger.error(f"[HTTP ERROR CAPTURE] Falha ao persistir log de erro HTTP: {exc}")
    finally:
        db.close()


async def http_error_capture_middleware(request: Request, call_next):
    start = time.perf_counter()
    path = request.url.path
    method = request.method
    client_ip = get_client_ip(request)

    try:
        response = await call_next(request)
    except Exception as exc:
        duration_ms = (time.perf_counter() - start) * 1000.0
        _persist_http_error(
            method=method,
            path=path,
            status_code=500,
            detail=f"Exceção interna: {type(exc).__name__}: {str(exc)[:400]}",
            client_ip=client_ip,
            duration_ms=duration_ms,
        )
        raise

    if response.status_code >= 400:
        duration_ms = (time.perf_counter() - start) * 1000.0
        body_chunks = []
        async for chunk in response.body_iterator:
            body_chunks.append(chunk)
        raw_body = b"".join(body_chunks)

        detail = _extract_error_detail(raw_body, response.status_code)
        _persist_http_error(
            method=method,
            path=path,
            status_code=response.status_code,
            detail=detail,
            client_ip=client_ip,
            duration_ms=duration_ms,
        )

        # Reconstrói a resposta intacta para o cliente
        headers = dict(response.headers)
        headers.pop("content-length", None)
        return Response(
            content=raw_body,
            status_code=response.status_code,
            headers=headers,
            media_type=response.media_type,
        )

    return response
