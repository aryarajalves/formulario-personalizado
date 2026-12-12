import pytest
from starlette.websockets import WebSocketDisconnect

from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from app.core.ws_manager import ws_manager
from tests.conftest import client


def _login_superadmin() -> str:
    reset_rate_limits()
    res = client.post(
        "/api/v1/auth/login",
        json={"email": settings.SUPERADMIN_EMAIL, "password": settings.SUPERADMIN_PASSWORD},
    )
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_websocket_rejects_missing_or_invalid_token():
    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/forms/1/ws"):
            pass

    with pytest.raises(WebSocketDisconnect):
        with client.websocket_connect("/api/v1/forms/1/ws?token=invalid.jwt.token"):
            pass


def test_websocket_connects_responds_ping_and_receives_bookings_event():
    token = _login_superadmin()
    headers = {"Authorization": f"Bearer {token}"}

    form_res = client.post("/api/v1/forms", json={"title": "Form WS Realtime"}, headers=headers)
    assert form_res.status_code == 201
    form_id = form_res.json()["id"]

    try:
        with client.websocket_connect(f"/api/v1/forms/{form_id}/ws?token={token}") as ws:
            hello = ws.receive_json()
            assert hello["type"] == "connected"
            assert hello["form_id"] == form_id

            ws.send_text("ping")
            assert ws.receive_text() == "pong"

            ws_manager.notify_form_event(form_id, "bookings_updated", {"response_id": 999})
            event = ws.receive_json()
            assert event["type"] == "bookings_updated"
            assert event["form_id"] == form_id
            assert event["data"]["response_id"] == 999
    finally:
        client.delete(f"/api/v1/forms/{form_id}", headers=headers)


def test_bookings_sort_upcoming_and_compact_phone_ddi():
    from datetime import datetime, timedelta
    from zoneinfo import ZoneInfo
    from app.models.form import FormResponseData
    from tests.conftest import TestingSessionLocal

    token = _login_superadmin()
    headers = {"Authorization": f"Bearer {token}"}

    form_res = client.post("/api/v1/forms", json={"title": "Form Ordem Agendamentos"}, headers=headers)
    assert form_res.status_code == 201
    form_id = form_res.json()["id"]

    now_brt = datetime.now(ZoneInfo("America/Sao_Paulo")).replace(second=0, microsecond=0)
    soon_iso = (now_brt + timedelta(hours=2)).isoformat()
    later_iso = (now_brt + timedelta(days=5)).isoformat()
    past_iso = (now_brt - timedelta(days=2)).isoformat()

    db = TestingSessionLocal()
    try:
        db.add(FormResponseData(
            form_id=form_id,
            contact_name="Lead Passado",
            contact_phone="+55 85988146141",
            answers=[{"question_type": "google_calendar", "question_title": "Agenda", "answer": past_iso}],
        ))
        db.add(FormResponseData(
            form_id=form_id,
            contact_name="Lead Distante",
            contact_phone="+55 11999991111",
            answers=[{"question_type": "google_calendar", "question_title": "Agenda", "answer": later_iso}],
        ))
        db.add(FormResponseData(
            form_id=form_id,
            contact_name="Lead Proximo",
            contact_phone="+55 85 988887777",
            answers=[{"question_type": "google_calendar", "question_title": "Agenda", "answer": soon_iso}],
        ))
        db.commit()
    finally:
        db.close()

    try:
        res_upcoming = client.get(
            f"/api/v1/forms/{form_id}/integrations/google-calendar/bookings?sort=upcoming",
            headers=headers,
        )
        assert res_upcoming.status_code == 200
        bookings = res_upcoming.json()["bookings"]
        assert [b["contact_name"] for b in bookings] == ["Lead Proximo", "Lead Distante", "Lead Passado"]
        assert bookings[0]["contact_phone"] == "+5585988887777"
        assert bookings[2]["contact_phone"] == "+5585988146141"
    finally:
        client.delete(f"/api/v1/forms/{form_id}", headers=headers)
