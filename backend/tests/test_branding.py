import io

from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from tests.conftest import client

# PNG válido mínimo (header PNG + IHDR/IEND simulado suficiente para magic bytes)
VALID_PNG_BYTES = (
    b"\x89PNG\r\n\x1a\n"
    b"\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01\x08\x02\x00\x00\x00\x90wS\xde"
    b"\x00\x00\x00\x00IEND\xaeB`\x82"
)


def _login(email: str, password: str) -> dict:
    reset_rate_limits()
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


def test_branding_public_get_and_admin_update():
    # Público (sem autenticação)
    res_pub = client.get("/api/v1/branding")
    assert res_pub.status_code == 200
    assert res_pub.json()["app_name"] == "Formulario"

    super_headers = _login(settings.SUPERADMIN_EMAIL, settings.SUPERADMIN_PASSWORD)

    # Cria um admin e um usuário comum
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Admin WL",
            "email": "admin.wl@example.com",
            "role": "admin",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=super_headers,
    )
    client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "User WL",
            "email": "user.wl@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=super_headers,
    )

    admin_headers = _login("admin.wl@example.com", "SenhaForte1234!")
    user_headers = _login("user.wl@example.com", "SenhaForte1234!")

    # Usuário comum é bloqueado (403)
    res_forbidden = client.put(
        "/api/v1/branding",
        json={"app_name": "Invasao"},
        headers=user_headers,
    )
    assert res_forbidden.status_code == 403

    # Admin consegue atualizar nome
    res_admin = client.put(
        "/api/v1/branding",
        json={"app_name": "Minha Marca Pro"},
        headers=admin_headers,
    )
    assert res_admin.status_code == 200
    assert res_admin.json()["app_name"] == "Minha Marca Pro"


def test_branding_logo_and_login_image_upload_security_and_reset():
    headers = _login(settings.SUPERADMIN_EMAIL, settings.SUPERADMIN_PASSWORD)

    # Bloqueia SVG (risco de XSS)
    res_svg = client.post(
        "/api/v1/branding/upload-logo",
        files={"file": ("logo.svg", io.BytesIO(b"<svg><script>alert(1)</script></svg>"), "image/svg+xml")},
        headers=headers,
    )
    assert res_svg.status_code == 400

    # Bloqueia arquivo com extensão .png mas magic bytes inválidos
    res_fake = client.post(
        "/api/v1/branding/upload-logo",
        files={"file": ("fake.png", io.BytesIO(b"not-a-real-png-file-contents"), "image/png")},
        headers=headers,
    )
    assert res_fake.status_code == 400

    # Upload válido de Logo
    res_logo = client.post(
        "/api/v1/branding/upload-logo",
        files={"file": ("minha_logo.png", io.BytesIO(VALID_PNG_BYTES), "image/png")},
        headers=headers,
    )
    assert res_logo.status_code == 200, res_logo.text
    logo_url = res_logo.json()["logo_url"]
    assert logo_url is not None and logo_url.startswith("/api/v1/branding/assets/logo_")

    # Asset servido corretamente
    res_asset = client.get(logo_url)
    assert res_asset.status_code == 200

    # Upload válido de Imagem da Tela de Login
    res_login = client.post(
        "/api/v1/branding/upload-login-image",
        files={"file": ("banner.png", io.BytesIO(VALID_PNG_BYTES), "image/png")},
        headers=headers,
    )
    assert res_login.status_code == 200, res_login.text
    assert res_login.json()["login_image_url"].startswith("/api/v1/branding/assets/login_")

    # Reset de logo e imagem de login
    res_del_logo = client.delete("/api/v1/branding/logo", headers=headers)
    assert res_del_logo.status_code == 200
    assert res_del_logo.json()["logo_url"] is None

    res_del_login = client.delete("/api/v1/branding/login-image", headers=headers)
    assert res_del_login.status_code == 200
    assert res_del_login.json()["login_image_url"] is None
