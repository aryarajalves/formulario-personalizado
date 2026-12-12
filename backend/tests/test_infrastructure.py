from unittest.mock import MagicMock, patch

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


def test_infrastructure_metrics_returns_ram_cpu_peaks_and_pool():
    headers = _get_superadmin_headers()

    res = client.get("/api/v1/infrastructure/metrics", headers=headers)
    assert res.status_code == 200, res.text
    data = res.json()

    assert "collected_at_brt" in data
    assert data["ram"]["total_gb"] > 0
    assert 0 <= data["ram"]["percent"] <= 100
    assert data["cpu"]["vcpus"] >= 1
    assert 0 <= data["cpu"]["percent"] <= 100
    assert data["peaks"]["peak_date"] is not None
    assert data["peaks"]["max_ram_at"] is not None
    assert data["database"]["max_capacity"] >= 1
    assert data["alerts"]["ram_alert_threshold"] == 80
    assert data["alerts"]["is_active"] is False


def test_infrastructure_alerts_update_and_ssrf_protection():
    headers = _get_superadmin_headers()

    # SSRF bloqueado para loopback/metadata
    res_ssrf = client.put(
        "/api/v1/infrastructure/alerts",
        json={
            "pool_alert_enabled": True,
            "pool_alert_threshold": 70,
            "ram_alert_enabled": True,
            "ram_alert_threshold": 82,
            "cpu_alert_enabled": True,
            "cpu_alert_threshold": 88,
            "cooldown_minutes": 15,
            "webhook_url": "http://169.254.169.254/latest/meta-data",
        },
        headers=headers,
    )
    assert res_ssrf.status_code == 422

    # Limite fora da faixa permitida
    res_invalid = client.put(
        "/api/v1/infrastructure/alerts",
        json={
            "pool_alert_enabled": True,
            "pool_alert_threshold": 10,
            "ram_alert_enabled": True,
            "ram_alert_threshold": 80,
            "cpu_alert_enabled": True,
            "cpu_alert_threshold": 85,
            "cooldown_minutes": 15,
            "webhook_url": None,
        },
        headers=headers,
    )
    assert res_invalid.status_code == 422

    # Atualização válida com URL pública
    with patch("app.core.ssrf.is_ssrf_safe_url", return_value=(True, "ok")), patch(
        "app.schemas.infrastructure.is_ssrf_safe_url", return_value=(True, "ok")
    ):
        res_ok = client.put(
            "/api/v1/infrastructure/alerts",
            json={
                "pool_alert_enabled": True,
                "pool_alert_threshold": 70,
                "ram_alert_enabled": True,
                "ram_alert_threshold": 82,
                "cpu_alert_enabled": False,
                "cpu_alert_threshold": 90,
                "cooldown_minutes": 30,
                "webhook_url": "https://hooks.example.com/infra-alerts",
            },
            headers=headers,
        )
        assert res_ok.status_code == 200, res_ok.text
        updated = res_ok.json()
        assert updated["pool_alert_threshold"] == 70
        assert updated["ram_alert_threshold"] == 82
        assert updated["cpu_alert_enabled"] is False
        assert updated["cooldown_minutes"] == 30
        assert updated["is_active"] is True


def test_infrastructure_test_webhook_dispatch():
    headers = _get_superadmin_headers()

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_client = MagicMock()
    mock_client.__enter__.return_value.post.return_value = mock_resp

    with patch("app.schemas.infrastructure.is_ssrf_safe_url", return_value=(True, "ok")), patch(
        "app.services.infrastructure_service.is_ssrf_safe_url", return_value=(True, "ok")
    ), patch("app.services.infrastructure_service.httpx.Client", return_value=mock_client):
        res = client.post(
            "/api/v1/infrastructure/alerts/test-webhook",
            json={"webhook_url": "https://hooks.example.com/test"},
            headers=headers,
        )
        assert res.status_code == 200, res.text
        assert res.json()["success"] is True
        assert res.json()["status_code"] == 200


def test_infrastructure_forbidden_for_regular_user():
    headers = _get_superadmin_headers()
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Regular User",
            "email": "regular.infra@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    reset_rate_limits()
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "regular.infra@example.com", "password": "SenhaForte1234!"},
    )
    user_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    res = client.get("/api/v1/infrastructure/metrics", headers=user_headers)
    assert res.status_code == 403
