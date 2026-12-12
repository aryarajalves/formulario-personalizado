import json

from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from tests.conftest import client


def _get_superadmin_headers() -> dict:
    reset_rate_limits()
    res = client.post(
        "/api/v1/auth/login",
        json={"email": settings.SUPERADMIN_EMAIL, "password": settings.SUPERADMIN_PASSWORD},
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_mcp_info_token_lifecycle_and_scoped_jsonrpc():
    headers = _get_superadmin_headers()

    # 1. Info de conexão MCP e catálogo de 16 ferramentas (sem infraestrutura)
    info_res = client.get("/api/v1/mcp-tokens/info", headers=headers)
    assert info_res.status_code == 200, info_res.text
    info = info_res.json()
    assert info["mcp_url"].endswith("/mcp")
    assert info["header_key"] == "Authorization"
    tool_names = {t["name"] for t in info["tools_catalog"]}
    assert len(tool_names) == 16
    assert "create_invite_link" in tool_names
    assert "get_infrastructure_metrics" not in tool_names

    # 2. Cria token com apenas 2 escopos
    create_res = client.post(
        "/api/v1/mcp-tokens",
        json={
            "name": "Agente Teste",
            "scopes": ["create_invite_link", "list_users"],
            "expires_in_days": 30,
        },
        headers=headers,
    )
    assert create_res.status_code == 201, create_res.text
    created = create_res.json()
    plain_token = created["plain_token"]
    token_id = created["id"]
    assert plain_token.startswith("form_")

    # 3. Sem token no /mcp -> 401
    unauth = client.post("/mcp", json={"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    assert unauth.status_code == 401

    mcp_headers = {"Authorization": f"Bearer {plain_token}"}

    # 4. initialize
    init_res = client.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 1, "method": "initialize"},
        headers=mcp_headers,
    )
    assert init_res.status_code == 200
    assert "protocolVersion" in init_res.json()["result"]

    # 5. tools/list retorna APENAS as 2 ferramentas permitidas no token
    list_res = client.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"},
        headers=mcp_headers,
    )
    assert list_res.status_code == 200
    listed_names = {t["name"] for t in list_res.json()["result"]["tools"]}
    assert listed_names == {"create_invite_link", "list_users"}

    # 6. tools/call permitido (create_invite_link) funciona
    call_ok = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": "create_invite_link", "arguments": {"role": "user", "duration_hours": 12}},
        },
        headers=mcp_headers,
    )
    assert call_ok.status_code == 200
    content_json = json.loads(call_ok.json()["result"]["content"][0]["text"])
    assert "/register?token=" in content_json["invite_url"]

    # 7. tools/call fora do escopo (list_forms) é bloqueado com erro -32003
    call_denied = client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 4,
            "method": "tools/call",
            "params": {"name": "list_forms", "arguments": {}},
        },
        headers=mcp_headers,
    )
    assert call_denied.status_code == 200
    assert call_denied.json()["error"]["code"] == -32003

    # 8. Revoga token e confirma que não autentica mais no /mcp
    del_res = client.delete(f"/api/v1/mcp-tokens/{token_id}", headers=headers)
    assert del_res.status_code == 200

    after_revoke = client.post(
        "/mcp",
        json={"jsonrpc": "2.0", "id": 5, "method": "ping"},
        headers=mcp_headers,
    )
    assert after_revoke.status_code == 401
