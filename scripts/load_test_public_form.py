"""
Automação de Teste de Carga Progressivo (100, 500 e 1.000 usuários simultâneos)
no formulário público do Projeto Formulario.

Fluxo por usuário virtual:
1. GET  /api/v1/forms/public/{slug}        (carregamento do formulário)
2. POST /api/v1/forms/public/{slug}/submit (submissão da resposta)

Ao final, remove o formulário temporário e todas as respostas de teste.
"""
import asyncio
import json
import os
import statistics
import time
from typing import Dict, List, Tuple

import httpx

BASE_URL = os.getenv("LOAD_TEST_BASE_URL", "http://localhost:8000")
SUPERADMIN_EMAIL = os.getenv("SUPERADMIN_EMAIL", "aryarajmarketing@gmail.com")
SUPERADMIN_PASSWORD = os.getenv("SUPERADMIN_PASSWORD", "SuperAdmin@2026!")


def percentile(values: List[float], pct: float) -> float:
    if not values:
        return 0.0
    sorted_vals = sorted(values)
    idx = int(round((pct / 100.0) * (len(sorted_vals) - 1)))
    return sorted_vals[max(0, min(idx, len(sorted_vals) - 1))]


async def _simulate_user(
    client: httpx.AsyncClient,
    slug: str,
    user_idx: int,
    same_ip: bool = False,
) -> Tuple[int, float, int, float, str]:
    ip = "198.51.100.10" if same_ip else f"10.{(user_idx // 65025) % 250}.{(user_idx // 255) % 255}.{(user_idx % 254) + 1}"
    headers = {"X-Forwarded-For": ip}

    # 1. GET formulário público
    t0 = time.perf_counter()
    get_status = 0
    post_status = 0
    err_detail = ""
    try:
        r_get = await client.get(f"{BASE_URL}/api/v1/forms/public/{slug}", headers=headers)
        get_status = r_get.status_code
    except Exception as exc:
        err_detail = f"GET:{type(exc).__name__}"
    get_ms = (time.perf_counter() - t0) * 1000.0

    # 2. POST submit resposta (formato real do frontend)
    t1 = time.perf_counter()
    try:
        payload = {
            "answers": [
                {
                    "question_id": "q_nome",
                    "question_title": "Seu nome?",
                    "type": "short_text",
                    "value": f"Lead Carga {user_idx}",
                },
                {
                    "question_id": "q_email",
                    "question_title": "Seu e-mail?",
                    "type": "email",
                    "value": f"lead{user_idx}@loadtest.local",
                },
            ]
        }
        r_post = await client.post(
            f"{BASE_URL}/api/v1/forms/public/{slug}/submit",
            json=payload,
            headers=headers,
        )
        post_status = r_post.status_code
    except Exception as exc:
        err_detail = f"{err_detail} POST:{type(exc).__name__}".strip()
    post_ms = (time.perf_counter() - t1) * 1000.0

    return get_status, get_ms, post_status, post_ms, err_detail


async def run_wave(
    slug: str,
    users_count: int,
    admin_headers: Dict[str, str],
    same_ip: bool = False,
    label: str = "",
) -> Dict:
    limits = httpx.Limits(max_connections=max(users_count + 50, 200), max_keepalive_connections=200)
    timeout = httpx.Timeout(60.0, connect=20.0)
    async with httpx.AsyncClient(limits=limits, timeout=timeout) as client:
        t_start = time.perf_counter()
        tasks = [_simulate_user(client, slug, i, same_ip=same_ip) for i in range(users_count)]
        results = await asyncio.gather(*tasks)
        total_sec = time.perf_counter() - t_start

        infra = {}
        try:
            r_infra = await client.get(f"{BASE_URL}/api/v1/infrastructure/metrics", headers=admin_headers)
            if r_infra.status_code == 200:
                infra = r_infra.json()
        except Exception:
            pass

    get_codes: Dict[str, int] = {}
    post_codes: Dict[str, int] = {}
    get_latencies: List[float] = []
    post_latencies: List[float] = []
    errors_sample: List[str] = []

    for g_st, g_ms, p_st, p_ms, err in results:
        get_codes[str(g_st)] = get_codes.get(str(g_st), 0) + 1
        post_codes[str(p_st)] = post_codes.get(str(p_st), 0) + 1
        get_latencies.append(g_ms)
        post_latencies.append(p_ms)
        if err and len(errors_sample) < 5:
            errors_sample.append(err)

    total_reqs = users_count * 2
    return {
        "label": label or f"{users_count} usuários simultâneos",
        "users": users_count,
        "total_requests": total_reqs,
        "elapsed_sec": round(total_sec, 2),
        "throughput_rps": round(total_reqs / max(total_sec, 0.001), 1),
        "get_status_counts": get_codes,
        "post_status_counts": post_codes,
        "get_ms": {
            "avg": round(statistics.mean(get_latencies), 1),
            "p50": round(percentile(get_latencies, 50), 1),
            "p95": round(percentile(get_latencies, 95), 1),
            "p99": round(percentile(get_latencies, 99), 1),
            "max": round(max(get_latencies), 1),
        },
        "post_ms": {
            "avg": round(statistics.mean(post_latencies), 1),
            "p50": round(percentile(post_latencies, 50), 1),
            "p95": round(percentile(post_latencies, 95), 1),
            "p99": round(percentile(post_latencies, 99), 1),
            "max": round(max(post_latencies), 1),
        },
        "infra_after": {
            "ram_percent": infra.get("ram", {}).get("percent"),
            "api_mb": infra.get("ram", {}).get("api_container_mb"),
            "cpu_percent": infra.get("cpu", {}).get("percent"),
            "pool_in_use": infra.get("database", {}).get("in_use"),
            "pool_capacity": infra.get("database", {}).get("max_capacity"),
            "pg_global_total": infra.get("database", {}).get("global_total_connections"),
        },
        "errors_sample": errors_sample,
    }


async def main():
    async with httpx.AsyncClient(timeout=20.0) as client:
        # 1. Login Super Admin
        login_res = await client.post(
            f"{BASE_URL}/api/v1/auth/login",
            json={"email": SUPERADMIN_EMAIL, "password": SUPERADMIN_PASSWORD},
        )
        if login_res.status_code != 200:
            raise RuntimeError(f"Falha no login Super Admin: {login_res.status_code} {login_res.text}")
        token = login_res.json()["access_token"]
        admin_headers = {"Authorization": f"Bearer {token}"}

        # 2. Cria formulário temporário de teste de carga
        create_res = await client.post(
            f"{BASE_URL}/api/v1/forms",
            json={"title": "[TEMP] Teste de Carga Automático"},
            headers=admin_headers,
        )
        if create_res.status_code not in (200, 201):
            raise RuntimeError(f"Falha ao criar formulário de teste: {create_res.status_code} {create_res.text}")
        form_data = create_res.json()
        form_id = form_data["id"]
        slug = form_data["slug"]

        # Adiciona 2 perguntas simples
        await client.put(
            f"{BASE_URL}/api/v1/forms/{form_id}",
            json={
                "title": "[TEMP] Teste de Carga Automático",
                "status": "PUBLICADO",
                "questions": [
                    {"id": "q_nome", "type": "short_text", "title": "Seu nome?", "required": True},
                    {"id": "q_email", "type": "email", "title": "Seu e-mail?", "required": False},
                ],
            },
            headers=admin_headers,
        )

    report = []
    try:
        # Onda 0: Teste de Rate Limit (40 envios do MESMO IP)
        report.append(
            await run_wave(
                slug,
                40,
                admin_headers,
                same_ip=True,
                label="Rate Limit (40 acessos do mesmo IP)",
            )
        )
        # Ondas progressivas com IPs distintos: 100, 500, 1000 usuários simultâneos
        for count in (100, 500, 1000):
            report.append(await run_wave(slug, count, admin_headers, same_ip=False))
    finally:
        # Limpeza garantida do formulário temporário
        async with httpx.AsyncClient(timeout=20.0) as client:
            await client.delete(f"{BASE_URL}/api/v1/forms/{form_id}", headers=admin_headers)

    print(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    asyncio.run(main())
