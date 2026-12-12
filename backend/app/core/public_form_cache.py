"""
Cache em memória de curta duração (TTL 30s) para leitura de formulários públicos
(GET /api/v1/forms/public/{slug}), reduzindo drasticamente a carga no PostgreSQL
durante picos de 500–1000+ acessos simultâneos.
"""
import threading
import time
from typing import Any, Dict, Optional, Tuple

PUBLIC_FORM_CACHE_TTL_SECONDS = 30.0
PUBLIC_FORM_CACHE_MAX_ITEMS = 500

_lock = threading.Lock()
_cache: Dict[str, Tuple[float, Dict[str, Any]]] = {}


def get_cached_public_form(slug: str) -> Optional[Dict[str, Any]]:
    now = time.monotonic()
    with _lock:
        entry = _cache.get(slug)
        if not entry:
            return None
        expires_at, payload = entry
        if now > expires_at:
            _cache.pop(slug, None)
            return None
        return payload


def set_cached_public_form(
    slug: str,
    payload: Dict[str, Any],
    ttl_seconds: float = PUBLIC_FORM_CACHE_TTL_SECONDS,
) -> None:
    now = time.monotonic()
    with _lock:
        if len(_cache) >= PUBLIC_FORM_CACHE_MAX_ITEMS and slug not in _cache:
            # Remove a entrada mais próxima de expirar
            oldest_key = min(_cache.items(), key=lambda kv: kv[1][0])[0]
            _cache.pop(oldest_key, None)
        _cache[slug] = (now + ttl_seconds, payload)


def invalidate_public_form_cache(slug: Optional[str] = None) -> None:
    with _lock:
        if slug is None:
            _cache.clear()
        else:
            _cache.pop(slug, None)


def build_public_form_payload(form: Any) -> Dict[str, Any]:
    return {
        "id": form.id,
        "title": form.title,
        "slug": form.slug,
        "status": form.status,
        "questions": form.questions or [],
        "flows": form.flows or [],
        "welcome_screen": form.welcome_screen or {},
        "ending_screens": form.ending_screens or [],
        "theme": form.theme or {},
        "google_calendar_connected": bool(form.google_calendar_connected),
        "google_calendar_settings": form.google_calendar_settings or {},
    }
