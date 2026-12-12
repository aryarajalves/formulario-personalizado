from app.core.config import settings
from app.core.rate_limiter import reset_rate_limits
from app.models.user import User
from tests.conftest import TestingSessionLocal, client


def _login_and_get_headers(email: str, password: str) -> dict:
    reset_rate_limits()
    res = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert res.status_code == 200, res.text
    token = res.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_create_manual_user_with_whatsapp_and_immediate_login():
    headers = _login_and_get_headers(settings.SUPERADMIN_EMAIL, settings.SUPERADMIN_PASSWORD)

    payload = {
        "name": "Carlos Manual",
        "email": "Carlos.Manual@Example.com",
        "whatsapp": "+55 (11) 99888-7766",
        "role": "admin",
        "password": "SenhaForte1234!",
        "password_confirm": "SenhaForte1234!",
    }
    res = client.post("/api/v1/auth/users/manual", json=payload, headers=headers)
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["name"] == "Carlos Manual"
    assert data["email"] == "carlos.manual@example.com"
    assert data["whatsapp"] == "+55 (11) 99888-7766"
    assert data["role"] == "admin"
    assert data["is_active"] is True

    # Usuário criado manualmente consegue fazer login imediatamente sem OTP
    reset_rate_limits()
    login_res = client.post(
        "/api/v1/auth/login",
        json={"email": "carlos.manual@example.com", "password": "SenhaForte1234!"},
    )
    assert login_res.status_code == 200
    assert login_res.json()["user"]["whatsapp"] == "+55 (11) 99888-7766"

    # Admin também pode criar outro usuário manualmente (sem WhatsApp - opcional)
    admin_headers = {"Authorization": f"Bearer {login_res.json()['access_token']}"}
    res_optional = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Usuario Sem Zap",
            "email": "semzap@example.com",
            "whatsapp": "",
            "role": "user",
            "password": "OutraSenhaForte99@",
            "password_confirm": "OutraSenhaForte99@",
        },
        headers=admin_headers,
    )
    assert res_optional.status_code == 201, res_optional.text
    assert res_optional.json()["whatsapp"] is None
    assert res_optional.json()["role"] == "user"

    # Usuário comum NÃO pode criar usuário manualmente (403)
    user_headers = _login_and_get_headers("semzap@example.com", "OutraSenhaForte99@")
    forbidden_res = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Tentativa Invalida",
            "email": "nao@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=user_headers,
    )
    assert forbidden_res.status_code == 403


def test_create_manual_user_validations_and_duplicates():
    headers = _login_and_get_headers(settings.SUPERADMIN_EMAIL, settings.SUPERADMIN_PASSWORD)

    # 1. Não permite criar superadmin
    res_super = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Fake Super",
            "email": "fakesuper@example.com",
            "role": "superadmin",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    assert res_super.status_code == 422

    # 2. Senhas fracas (menos de 12 chars, sem maiúscula, sem minúscula, sem número, sem especial)
    weak_passwords = [
        "Curta1!a",
        "semmaiuscula123!",
        "SEMMINUSCULA123!",
        "SemNumeroAqui!!",
        "SemEspecial12345",
    ]
    for idx, weak_pw in enumerate(weak_passwords):
        res_weak = client.post(
            "/api/v1/auth/users/manual",
            json={
                "name": f"Teste {idx}",
                "email": f"weak{idx}@example.com",
                "role": "user",
                "password": weak_pw,
                "password_confirm": weak_pw,
            },
            headers=headers,
        )
        assert res_weak.status_code == 422, f"Senha fraca aceita indevidamente: {weak_pw}"

    # 3. Senhas divergentes
    res_mismatch = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Divergente",
            "email": "divergente@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "OutraForte1234!",
        },
        headers=headers,
    )
    assert res_mismatch.status_code == 400
    assert "não coincidem" in res_mismatch.json()["detail"]

    # 4. E-mail duplicado (cria primeiro e tenta duplicar no mesmo teste isolado)
    res_first = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Original",
            "email": "duplicado@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    assert res_first.status_code == 201

    res_dup = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Duplicado",
            "email": "DUPLICADO@example.com",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    assert res_dup.status_code == 400
    assert "Já existe" in res_dup.json()["detail"]


def test_update_user_whatsapp_and_role():
    headers = _login_and_get_headers(settings.SUPERADMIN_EMAIL, settings.SUPERADMIN_PASSWORD)

    res_create = client.post(
        "/api/v1/auth/users/manual",
        json={
            "name": "Usuario Edicao",
            "email": "edicao@example.com",
            "whatsapp": "",
            "role": "user",
            "password": "SenhaForte1234!",
            "password_confirm": "SenhaForte1234!",
        },
        headers=headers,
    )
    assert res_create.status_code == 201
    user_id = res_create.json()["id"]
    assert res_create.json()["whatsapp"] is None

    # Adiciona WhatsApp na edição
    res_patch = client.patch(
        f"/api/v1/auth/users/{user_id}",
        json={"role": "admin", "whatsapp": "+55 (21) 98765-4321"},
        headers=headers,
    )
    assert res_patch.status_code == 200, res_patch.text
    assert res_patch.json()["role"] == "admin"
    assert res_patch.json()["whatsapp"] == "+55 (21) 98765-4321"

    # Limpa WhatsApp enviando string vazia
    res_clear = client.patch(
        f"/api/v1/auth/users/{user_id}",
        json={"role": "user", "whatsapp": ""},
        headers=headers,
    )
    assert res_clear.status_code == 200, res_clear.text
    assert res_clear.json()["whatsapp"] is None
