from app.core import http_error_middleware
from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from tests.conftest import TestingSessionLocal, client


def _get_superadmin_headers() -> dict:
    reset_rate_limits()
    res = client.post(
        "/api/v1/auth/login",
        json={"email": settings.SUPERADMIN_EMAIL, "password": settings.SUPERADMIN_PASSWORD},
    )
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_http_error_middleware_capture_list_filter_and_delete(monkeypatch):
    monkeypatch.setattr(http_error_middleware, "SessionLocal", TestingSessionLocal)
    headers = _get_superadmin_headers()

    # Gera um 404 real e um 401 real para serem capturados pelo middleware
    res_404 = client.get("/api/v1/forms/public/slug-que-nao-existe-999")
    assert res_404.status_code == 404

    res_401 = client.get("/api/v1/auth/me")
    assert res_401.status_code == 401

    # Lista via endpoint administrativo
    list_res = client.get("/api/v1/http-errors?page=1&limit=20", headers=headers)
    assert list_res.status_code == 200, list_res.text
    data = list_res.json()
    assert data["summary"]["total"] >= 2
    assert data["summary"]["count_4xx"] >= 2
    assert any(item["status_code"] == 404 for item in data["items"])
    assert any(item["status_code"] == 401 for item in data["items"])

    # Filtro por status 404 e busca
    filter_res = client.get(
        "/api/v1/http-errors?status_filter=404&search=slug-que-nao-existe-999",
        headers=headers,
    )
    assert filter_res.status_code == 200
    assert filter_res.json()["total"] == 1
    first_id = filter_res.json()["items"][0]["id"]

    # Exclusão individual
    del_one = client.delete(f"/api/v1/http-errors/{first_id}", headers=headers)
    assert del_one.status_code == 200

    # Limpar tudo
    clear_res = client.delete("/api/v1/http-errors", headers=headers)
    assert clear_res.status_code == 200

    after = client.get("/api/v1/http-errors", headers=headers).json()
    assert after["summary"]["total"] == 0


def test_http_errors_forbidden_for_regular_user():
    headers = _get_superadmin_headers()
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Regular Err User",
            "email": "regular.err@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    reset_rate_limits()
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "regular.err@example.com", "password": "SenhaForte1234!"},
    )
    user_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    assert client.get("/api/v1/http-errors", headers=user_headers).status_code == 403
    assert client.delete("/api/v1/http-errors", headers=user_headers).status_code == 403
