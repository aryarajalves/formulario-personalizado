"""
Serviço de Auditoria de Plataforma:
- SQL Query Profiler (SQLAlchemy before/after_cursor_execute)
- Health Check das integrações reais do projeto Formulario
- Simulação segura de escrita em Savepoint com Rollback
- Anexo de relatório de varredura de UI (telas e botões em segundo plano)
"""
import os
import secrets
import time
from contextlib import contextmanager
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import event, func, text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.logger import logger
from app.models.backup import BackupHistory
from app.models.form import Form, FormResponseData, ScheduledWebhook, WebhookDeliveryLog
from app.models.infrastructure import InfrastructureAlertConfig, InfrastructureDailyPeak
from app.models.system_audit import SystemHealthAudit
from app.models.user import Invite, User
from app.schemas.system_audit import UiAuditReportPayload


@contextmanager
def sql_query_profiler(bind_engine):
    """Mede quantidade e latência (ms) de queries SQL executadas no bloco."""
    timings: List[float] = []

    def before_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        context._audit_query_start = time.perf_counter()

    def after_cursor_execute(conn, cursor, statement, parameters, context, executemany):
        start = getattr(context, "_audit_query_start", None)
        if start is not None:
            timings.append((time.perf_counter() - start) * 1000.0)

    event.listen(bind_engine, "before_cursor_execute", before_cursor_execute)
    event.listen(bind_engine, "after_cursor_execute", after_cursor_execute)
    try:
        yield timings
    finally:
        event.remove(bind_engine, "before_cursor_execute", before_cursor_execute)
        event.remove(bind_engine, "after_cursor_execute", after_cursor_execute)


def _classify_latency(ms: float) -> str:
    if ms < 50.0:
        return "fast"
    if ms <= 150.0:
        return "attention"
    return "slow"


def _compute_status(error_count: int, warning_count: int) -> str:
    if error_count > 0:
        return "critical"
    if warning_count > 0:
        return "warning"
    return "ok"


def _run_module_profiler(db: Session, issues: List[Dict[str, Any]]) -> Tuple[List[Dict[str, Any]], List[float]]:
    bind_engine = db.get_bind()
    module_specs = [
        ("Usuários e Perfis", lambda: db.query(func.count(User.id)).scalar()),
        ("Formulários", lambda: db.query(func.count(Form.id)).scalar()),
        ("Respostas de Formulários", lambda: db.query(func.count(FormResponseData.id)).scalar()),
        ("Webhooks e Lembretes", lambda: db.query(func.count(ScheduledWebhook.id)).scalar()),
        ("Backups (Histórico)", lambda: db.query(func.count(BackupHistory.id)).scalar()),
        ("Infraestrutura (Picos)", lambda: db.query(func.count(InfrastructureDailyPeak.id)).scalar()),
    ]

    module_metrics: List[Dict[str, Any]] = []
    all_timings: List[float] = []

    for module_name, query_fn in module_specs:
        start = time.perf_counter()
        with sql_query_profiler(bind_engine) as timings:
            count_val = query_fn()
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
        all_timings.extend(timings)
        speed = _classify_latency(elapsed_ms)

        module_metrics.append({
            "module": module_name,
            "duration_ms": elapsed_ms,
            "queries": len(timings),
            "records": int(count_val or 0),
            "speed": speed,
        })

        if speed == "slow":
            issues.append({
                "severity": "warning",
                "category": "Performance SQL",
                "section": module_name,
                "message": f"Consulta principal de '{module_name}' levou {elapsed_ms} ms.",
                "recommendation": "Verifique índices nas colunas de filtro/ordenação e uso de paginação no módulo.",
            })

    return module_metrics, all_timings


def _run_safe_write_savepoint_check(db: Session, issues: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Testa integridade de escrita no banco via SAVEPOINT + ROLLBACK sem persistir dados."""
    start = time.perf_counter()
    try:
        nested = db.begin_nested()
        temp_invite = Invite(
            token=f"audit_probe_{secrets.token_hex(8)}",
            role="user",
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=1),
            is_used=False,
        )
        db.add(temp_invite)
        db.flush()
        nested.rollback()
        elapsed_ms = round((time.perf_counter() - start) * 1000.0, 2)
        return {
            "name": "Simulação de Escrita (Savepoint + Rollback)",
            "status": "ok",
            "detail": f"Escrita validada e revertida com segurança em {elapsed_ms} ms.",
        }
    except Exception as exc:
        logger.error(f"Falha na simulação de escrita via savepoint: {exc}")
        issues.append({
            "severity": "error",
            "category": "Banco de Dados",
            "section": "Integridade de Escrita",
            "message": f"Falha ao executar transação segura de teste (savepoint): {exc}",
            "recommendation": "Verifique permissões de escrita, espaço em disco e locks ativos no banco de dados.",
        })
        return {
            "name": "Simulação de Escrita (Savepoint + Rollback)",
            "status": "error",
            "detail": f"Erro: {exc}",
        }


def _check_integrations(db: Session, issues: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    integrations: List[Dict[str, Any]] = []

    # 1. Banco de dados (SELECT 1)
    t0 = time.perf_counter()
    try:
        db.execute(text("SELECT 1"))
        db_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        integrations.append({
            "name": f"Banco de Dados ({db.get_bind().dialect.name.upper()})",
            "status": "ok",
            "detail": f"Conectado e respondendo em {db_ms} ms.",
        })
    except Exception as exc:
        issues.append({
            "severity": "error",
            "category": "Integração",
            "section": "Banco de Dados",
            "message": f"Falha de conectividade no banco: {exc}",
            "recommendation": "Verifique se o contêiner PostgreSQL está saudável e se DATABASE_URL está correta.",
        })
        integrations.append({
            "name": "Banco de Dados",
            "status": "error",
            "detail": str(exc),
        })

    # 2. Storage Backblaze B2 / S3 (Backups) — aceita BACKBLAZE_* (produção) e B2_* (settings/.env)
    b2_endpoint = (
        os.getenv("BACKBLAZE_ENDPOINT_URL")
        or os.getenv("B2_ENDPOINT_URL")
        or getattr(settings, "B2_ENDPOINT_URL", None)
        or ""
    ).strip()
    b2_bucket = (
        os.getenv("BACKBLAZE_BUCKET_NAME")
        or os.getenv("B2_BUCKET_NAME")
        or getattr(settings, "B2_BUCKET_NAME", None)
        or ""
    ).strip()
    b2_key_id = (
        os.getenv("BACKBLAZE_KEY_ID")
        or os.getenv("B2_KEY_ID")
        or getattr(settings, "B2_KEY_ID", None)
        or ""
    ).strip()
    b2_app_key = (
        os.getenv("BACKBLAZE_APPLICATION_KEY")
        or os.getenv("B2_APPLICATION_KEY")
        or getattr(settings, "B2_APPLICATION_KEY", None)
        or ""
    ).strip()
    b2_configured = all([b2_endpoint, b2_bucket, b2_key_id, b2_app_key])
    last_backup = db.query(BackupHistory).order_by(BackupHistory.created_at.desc(), BackupHistory.id.desc()).first()
    if not b2_configured:
        integrations.append({
            "name": "Backblaze B2 / S3 (Backups)",
            "status": "warning",
            "detail": "Credenciais S3/B2 não configuradas no ambiente.",
        })
        issues.append({
            "severity": "warning",
            "category": "Integração",
            "section": "Backup Automático (S3/B2)",
            "message": "Credenciais do Backblaze B2/S3 não estão completas no .env.",
            "recommendation": "Configure BACKBLAZE_ENDPOINT_URL, BACKBLAZE_BUCKET_NAME, BACKBLAZE_KEY_ID e BACKBLAZE_APPLICATION_KEY para backups na nuvem.",
        })
    elif last_backup and last_backup.status == "failed":
        integrations.append({
            "name": "Backblaze B2 / S3 (Backups)",
            "status": "warning",
            "detail": f"Último backup falhou: {(last_backup.error_message or 'erro desconhecido')[:120]}",
        })
        issues.append({
            "severity": "warning",
            "category": "Backup",
            "section": "Backup Automático",
            "message": f"O último backup registrado ({last_backup.filename}) falhou.",
            "recommendation": "Abra a aba Servidor e Logs → Backup Automático e valide as credenciais/bucket B2.",
        })
    else:
        integrations.append({
            "name": "Backblaze B2 / S3 (Backups)",
            "status": "ok",
            "detail": "Credenciais configuradas e sem falhas no último backup.",
        })

    # 3. Serviço de E-mail (Brevo)
    brevo_key = (getattr(settings, "BREVO_API_KEY", None) or os.getenv("BREVO_API_KEY") or "").strip()
    if brevo_key:
        integrations.append({
            "name": "E-mail Transacional (Brevo)",
            "status": "ok",
            "detail": "BREVO_API_KEY configurada para envio de códigos OTP.",
        })
    else:
        integrations.append({
            "name": "E-mail Transacional (Brevo)",
            "status": "warning",
            "detail": "BREVO_API_KEY não configurada (convites com OTP dependem dela).",
        })
        issues.append({
            "severity": "warning",
            "category": "Integração",
            "section": "E-mail (Brevo)",
            "message": "Chave BREVO_API_KEY não configurada no ambiente.",
            "recommendation": "Preencha BREVO_API_KEY no backend/.env para habilitar o envio de códigos de verificação por e-mail.",
        })

    # 4. Google Agenda nos Formulários
    connected_forms = db.query(Form).filter(Form.google_calendar_access_token.isnot(None)).all()
    broken_google_forms = [
        f for f in connected_forms if not (f.google_calendar_refresh_token or "").strip()
    ]
    if broken_google_forms:
        for frm in broken_google_forms:
            issues.append({
                "severity": "warning",
                "category": "Google Agenda",
                "section": f"Formulário: {frm.title}",
                "entity_id": str(frm.id),
                "entity_title": frm.title,
                "message": "Integração Google Agenda sem refresh_token salvo (pode expirar).",
                "recommendation": "Reconecte a conta Google Agenda na aba 'Integrar' deste formulário.",
            })
        integrations.append({
            "name": "Google Agenda (OAuth 2.0)",
            "status": "warning",
            "detail": f"{len(broken_google_forms)} de {len(connected_forms)} formulário(s) sem refresh_token.",
        })
    else:
        integrations.append({
            "name": "Google Agenda (OAuth 2.0)",
            "status": "ok",
            "detail": f"{len(connected_forms)} formulário(s) conectado(s) sem pendências.",
        })

    # 5. Webhooks & Lembretes Agendados (falhas nas últimas 24h)
    since_24h = datetime.now(timezone.utc) - timedelta(hours=24)
    failed_deliveries = (
        db.query(func.count(WebhookDeliveryLog.id))
        .filter(WebhookDeliveryLog.success == False, WebhookDeliveryLog.created_at >= since_24h)  # noqa: E712
        .scalar()
        or 0
    )
    failed_reminders = (
        db.query(func.count(ScheduledWebhook.id))
        .filter(ScheduledWebhook.status == "FAILED", ScheduledWebhook.created_at >= since_24h)
        .scalar()
        or 0
    )
    if failed_deliveries > 0 or failed_reminders > 0:
        integrations.append({
            "name": "Webhooks & Lembretes (24h)",
            "status": "warning",
            "detail": f"{failed_deliveries} falha(s) de webhook e {failed_reminders} lembrete(s) falho(s) nas últimas 24h.",
        })
        issues.append({
            "severity": "warning",
            "category": "Webhooks",
            "section": "Disparos e Lembretes",
            "message": f"Detectadas {failed_deliveries} falha(s) de entrega de webhook e {failed_reminders} lembrete(s) com erro nas últimas 24h.",
            "recommendation": "Verifique as URLs de destino dos webhooks na aba 'Integrar' dos formulários afetados.",
        })
    else:
        integrations.append({
            "name": "Webhooks & Lembretes (24h)",
            "status": "ok",
            "detail": "Nenhuma falha de disparo registrada nas últimas 24 horas.",
        })

    # 6. Docker Socket (Logs)
    docker_sock_ok = os.path.exists("/var/run/docker.sock")
    integrations.append({
        "name": "Docker Socket (Logs de Contêineres)",
        "status": "ok" if docker_sock_ok else "warning",
        "detail": "Socket acessível em /var/run/docker.sock." if docker_sock_ok else "Socket Docker não montado neste ambiente.",
    })

    # 7. Alertas de Infraestrutura
    infra_cfg = db.query(InfrastructureAlertConfig).first()
    infra_active = bool(infra_cfg and (infra_cfg.webhook_url or "").strip())
    integrations.append({
        "name": "Alertas de Infraestrutura (Webhook)",
        "status": "ok" if infra_active else "warning",
        "detail": "Webhook de alertas de RAM/CPU/Pool ativo." if infra_active else "Nenhum Webhook de alertas de infraestrutura configurado.",
    })

    return integrations


def run_backend_system_audit(
    db: Session,
    triggered_by_user_id: Optional[int] = None,
    trigger_type: str = "manual",
) -> SystemHealthAudit:
    start_total = time.perf_counter()
    issues: List[Dict[str, Any]] = []

    module_metrics, all_timings = _run_module_profiler(db, issues)
    savepoint_check = _run_safe_write_savepoint_check(db, issues)
    integrations = _check_integrations(db, issues)

    checklist: List[Dict[str, Any]] = [
        {
            "name": "Profiler de Consultas SQL",
            "status": "warning" if any(m["speed"] == "slow" for m in module_metrics) else "ok",
            "detail": f"{len(all_timings)} query(s) executada(s) em {len(module_metrics)} módulos.",
        },
        savepoint_check,
        {
            "name": "Health Check de Integrações",
            "status": (
                "error"
                if any(i["status"] == "error" for i in integrations)
                else "warning"
                if any(i["status"] == "warning" for i in integrations)
                else "ok"
            ),
            "detail": f"{sum(1 for i in integrations if i['status'] == 'ok')}/{len(integrations)} integrações saudáveis.",
        },
    ]

    error_count = sum(1 for item in issues if item["severity"] == "error")
    warning_count = sum(1 for item in issues if item["severity"] == "warning")
    avg_ms = round(sum(all_timings) / len(all_timings), 2) if all_timings else 0.0
    max_ms = round(max(all_timings), 2) if all_timings else 0.0
    duration_ms = int((time.perf_counter() - start_total) * 1000.0)

    audit = SystemHealthAudit(
        trigger_type=trigger_type,
        status=_compute_status(error_count, warning_count),
        triggered_by_user_id=triggered_by_user_id,
        duration_ms=duration_ms,
        error_count=error_count,
        warning_count=warning_count,
        avg_db_query_ms=avg_ms,
        max_db_query_ms=max_ms,
        total_sql_queries=len(all_timings),
        issues_json=issues,
        perf_metrics_json={
            "modules": module_metrics,
            "integrations": integrations,
            "checklist": checklist,
            "ui_audit": None,
        },
    )
    db.add(audit)
    db.commit()
    db.refresh(audit)
    logger.info(
        f"[SYSTEM AUDIT] Execução id={audit.id} concluída em {duration_ms}ms "
        f"(status={audit.status}, erros={error_count}, avisos={warning_count})."
    )
    return audit


def attach_ui_audit_report(
    db: Session,
    audit_id: int,
    ui_report: UiAuditReportPayload,
) -> Optional[SystemHealthAudit]:
    audit = db.query(SystemHealthAudit).filter(SystemHealthAudit.id == audit_id).first()
    if not audit:
        return None

    perf = dict(audit.perf_metrics_json or {})
    checklist = list(perf.get("checklist") or [])
    issues = list(audit.issues_json or [])

    # Remove anexos anteriores de UI se já tiverem sido salvos para este ID
    issues = [i for i in issues if i.get("category") != "Interface (UI)"]
    checklist = [c for c in checklist if c.get("name") != "Varredura de Telas e Botões (UI)"]

    ui_error_sections = 0
    for sec in ui_report.sections:
        if sec.status == "error" or sec.errors:
            ui_error_sections += 1
            for err in sec.errors:
                issues.append({
                    "severity": "error",
                    "category": "Interface (UI)",
                    "section": sec.label,
                    "entity_id": sec.entity_id,
                    "entity_title": sec.entity_title,
                    "message": f"[{err.kind.upper()}] {err.message}",
                    "recommendation": "Inspecione o console do navegador e o endpoint correspondente a esta tela para corrigir a falha.",
                })

    ui_summary = ui_report.model_dump()
    perf["ui_audit"] = ui_summary
    checklist.append({
        "name": "Varredura de Telas e Botões (UI)",
        "status": "error" if ui_error_sections > 0 else "ok",
        "detail": (
            f"{ui_report.total_sections} tela(s) auditada(s), "
            f"{ui_report.total_buttons_tested} botão(ões) testado(s), "
            f"{ui_error_sections} tela(s) com erro."
        ),
    })
    perf["checklist"] = checklist

    error_count = sum(1 for item in issues if item.get("severity") == "error")
    warning_count = sum(1 for item in issues if item.get("severity") == "warning")

    audit.issues_json = issues
    audit.perf_metrics_json = perf
    audit.error_count = error_count
    audit.warning_count = warning_count
    audit.status = _compute_status(error_count, warning_count)
    audit.duration_ms = int((audit.duration_ms or 0) + ui_report.duration_ms)

    db.commit()
    db.refresh(audit)
    logger.info(
        f"[SYSTEM AUDIT UI] Relatório de UI anexado à auditoria id={audit.id} "
        f"(telas={ui_report.total_sections}, botoes={ui_report.total_buttons_tested}, status={audit.status})."
    )
    return audit
