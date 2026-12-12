"""
Smoke Test Dinâmico Autoatualizável (Skill auditoria-plataforma):
1. Auto-descoberta de rotas GET sem parâmetros via OpenAPI
2. Zero erros HTTP 500 autenticados como Super Admin
3. Rotas administrativas nunca retornam HTTP 200 para usuário comum
4. Zero rotas duplicadas (METHOD, path)
"""
from fastapi.routing import APIRoute

from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from app.main import app
from tests.conftest import client

IGNORED_PATHS = {"/docs", "/redoc", "/openapi.json", "/api/v1/openapi.json"}
ADMIN_PREFIXES = (
    "/api/v1/auth/users",
    "/api/v1/auth/invites",
    "/api/v1/backups",
    "/api/v1/logs",
    "/api/v1/infrastructure",
    "/api/v1/system-audit",
    "/api/v1/mcp-tokens",
    "/api/v1/http-errors",
)


def _discover_static_get_routes():
    schema = app.openapi()
    routes = []
    for path, methods in schema.get("paths", {}).items():
        if "get" not in methods:
            continue
        if "{" in path or "}" in path:
            continue
        if path in IGNORED_PATHS or "/test-" in path or "stream" in path or "sse" in path:
            continue
        # Ignora rotas que exigem query params obrigatórios (ex: token, code, state)
        params = methods["get"].get("parameters", [])
        if any(p.get("in") == "query" and p.get("required") for p in params):
            continue
        routes.append(path)
    return sorted(routes)


def test_no_duplicate_routes_registered():
    seen = set()
    duplicates = []
    for route in app.routes:
        if not isinstance(route, APIRoute):
            continue
        for method in route.methods or []:
            key = (method, route.path)
            if key in seen:
                duplicates.append(key)
            seen.add(key)
    assert duplicates == [], f"Rotas duplicadas detectadas: {duplicates}"


def test_dynamic_smoke_get_routes_and_admin_permissions():
    # Login Super Admin
    reset_rate_limits()
    login_admin = client.post(
        "/api/v1/auth/login",
        json={"email": settings.SUPERADMIN_EMAIL, "password": settings.SUPERADMIN_PASSWORD},
    )
    assert login_admin.status_code == 200
    admin_headers = {"Authorization": f"Bearer {login_admin.json()['access_token']}"}

    # Seed mínimo: cria 1 formulário e 1 usuário comum
    client.post(
        "/api/v1/forms/",
        json={"title": "Formulário Smoke Seed"},
        headers=admin_headers,
    )
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Usuario Smoke",
            "email": "smoke.user@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=admin_headers,
    )
    reset_rate_limits()
    login_user = client.post(
        "/api/v1/auth/login",
        json={"email": "smoke.user@example.com", "password": "SenhaForte1234!"},
    )
    assert login_user.status_code == 200
    user_headers = {"Authorization": f"Bearer {login_user.json()['access_token']}"}

    static_get_routes = _discover_static_get_routes()
    assert len(static_get_routes) >= 5

    # 1. Nenhuma rota GET pode retornar 500 para Super Admin
    for path in static_get_routes:
        reset_rate_limits()
        res = client.get(path, headers=admin_headers)
        assert res.status_code != 500, f"Erro HTTP 500 em GET {path}: {res.text}"

    # 2. Rotas administrativas nunca podem retornar 200 para usuário comum
    for path in static_get_routes:
        if not path.startswith(ADMIN_PREFIXES):
            continue
        reset_rate_limits()
        res = client.get(path, headers=user_headers)
        assert res.status_code != 200, f"Vazamento de permissão em GET {path} para usuário comum!"
