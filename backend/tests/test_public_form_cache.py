import time

from app.core.config import settings
from app.core.public_form_cache import (
    get_cached_public_form,
    invalidate_public_form_cache,
    set_cached_public_form,
)


def test_public_form_cache_hit_invalidation_and_ttl():
    invalidate_public_form_cache()
    assert get_cached_public_form("slug-teste") is None

    set_cached_public_form("slug-teste", {"id": 1, "title": "Teste"}, ttl_seconds=0.15)
    assert get_cached_public_form("slug-teste") == {"id": 1, "title": "Teste"}

    invalidate_public_form_cache("slug-teste")
    assert get_cached_public_form("slug-teste") is None

    set_cached_public_form("slug-expira", {"id": 2}, ttl_seconds=0.05)
    time.sleep(0.08)
    assert get_cached_public_form("slug-expira") is None


def test_rate_limit_public_forms_default_is_500():
    assert settings.RATE_LIMIT_PUBLIC_FORMS >= 500
