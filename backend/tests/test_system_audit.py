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


def test_run_attach_history_and_delete_system_audit():
    headers = _get_superadmin_headers()

    # 1. Dispara auditoria de backend
    run_res = client.post("/api/v1/system-audit/run", headers=headers)
    assert run_res.status_code == 201, run_res.text
    audit = run_res.json()
    audit_id = audit["id"]
    assert audit["trigger_type"] == "manual"
    assert audit["total_sql_queries"] >= 1
    assert "modules" in audit["perf_metrics_json"]
    assert "integrations" in audit["perf_metrics_json"]
    assert "checklist" in audit["perf_metrics_json"]

    # 2. Anexa relatório de varredura de UI com 1 seção OK e 1 seção com erro
    ui_payload = {
        "duration_ms": 620,
        "total_sections": 2,
        "total_buttons_tested": 7,
        "sections": [
            {
                "id": "nav-item-forms",
                "label": "Formulários",
                "status": "ok",
                "buttons_tested": 4,
                "duration_ms": 300,
                "errors": [],
            },
            {
                "id": "form-1",
                "label": "Formulário: Lead Test",
                "entity_id": "1",
                "entity_title": "Lead Test",
                "status": "error",
                "buttons_tested": 3,
                "duration_ms": 320,
                "errors": [
                    {
                        "kind": "api",
                        "status_code": 500,
                        "url": "/api/v1/forms/1",
                        "message": "HTTP 500 em /api/v1/forms/1",
                    }
                ],
            },
        ],
    }
    patch_res = client.patch(
        f"/api/v1/system-audit/history/{audit_id}/ui-audit",
        json=ui_payload,
        headers=headers,
    )
    assert patch_res.status_code == 200, patch_res.text
    patched = patch_res.json()
    assert patched["status"] == "critical"
    assert patched["error_count"] >= 1
    assert patched["perf_metrics_json"]["ui_audit"]["total_sections"] == 2

    # 3. Histórico paginado
    hist_res = client.get("/api/v1/system-audit/history?page=1&limit=10", headers=headers)
    assert hist_res.status_code == 200, hist_res.text
    hist_data = hist_res.json()
    assert hist_data["total"] >= 1
    assert hist_data["items"][0]["id"] == audit_id

    # 4. Exclusão do registro
    del_res = client.delete(f"/api/v1/system-audit/history/{audit_id}", headers=headers)
    assert del_res.status_code == 200
    assert "excluído" in del_res.json()["message"]


def test_system_audit_forbidden_for_regular_user():
    headers = _get_superadmin_headers()
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Regular Audit User",
            "email": "regular.audit@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    reset_rate_limits()
    login = client.post(
        "/api/v1/auth/login",
        json={"email": "regular.audit@example.com", "password": "SenhaForte1234!"},
    )
    user_headers = {"Authorization": f"Bearer {login.json()['access_token']}"}

    assert client.post("/api/v1/system-audit/run", headers=user_headers).status_code == 403
    assert client.get("/api/v1/system-audit/history", headers=user_headers).status_code == 403


def test_audit_recognizes_backblaze_env_vars(monkeypatch):
    headers = _get_superadmin_headers()
    monkeypatch.setenv("BACKBLAZE_ENDPOINT_URL", "https://s3.us-west-004.backblazeb2.com")
    monkeypatch.setenv("BACKBLAZE_BUCKET_NAME", "bucket-teste")
    monkeypatch.setenv("BACKBLAZE_KEY_ID", "key-id-teste")
    monkeypatch.setenv("BACKBLAZE_APPLICATION_KEY", "app-key-teste")

    res = client.post("/api/v1/system-audit/run", headers=headers)
    assert res.status_code == 201, res.text
    integrations = res.json()["perf_metrics_json"]["integrations"]
    b2 = next(item for item in integrations if "Backblaze" in item["name"])
    assert b2["status"] == "ok"


def test_startup_migrations_adds_missing_google_calendar_event_id_column():
    from sqlalchemy import create_engine, text
    from app.main import run_startup_migrations

    temp_engine = create_engine("sqlite:///:memory:")
    with temp_engine.connect() as conn:
        conn.execute(text("""
            CREATE TABLE form_responses (
                id INTEGER PRIMARY KEY,
                form_id INTEGER NOT NULL,
                contact_name VARCHAR,
                answers JSON,
                created_at DATETIME
            );
        """))
        conn.commit()

    run_startup_migrations(temp_engine)

    with temp_engine.connect() as conn:
        cols = {row[1] for row in conn.execute(text("PRAGMA table_info(form_responses)")).fetchall()}
    assert "google_calendar_event_id" in cols
    assert "status" in cols
    assert "completion_percent" in cols
