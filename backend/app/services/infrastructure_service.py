"""
Serviço de coleta de métricas de infraestrutura (RAM, CPU, Pool PostgreSQL,
Tamanho em Disco), registro de picos diários (Horário Oficial de Brasília)
e disparo de alertas via Webhook com cooldown anti-spam.
"""
import os
from datetime import datetime, timedelta, timezone
from typing import Dict, Optional, Tuple
from zoneinfo import ZoneInfo

import httpx
import psutil
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.database import engine
from app.core.logger import logger
from app.core.ssrf import is_ssrf_safe_url
from app.models.infrastructure import InfrastructureAlertConfig, InfrastructureDailyPeak

try:
    BRT_TZ = ZoneInfo("America/Sao_Paulo")
except Exception:
    BRT_TZ = timezone(timedelta(hours=-3))


def now_brt() -> datetime:
    return datetime.now(BRT_TZ)


def format_brt(dt: Optional[datetime] = None) -> str:
    target = dt or now_brt()
    return target.strftime("%d/%m/%Y %H:%M:%S")


def get_or_create_alert_config(db: Session) -> InfrastructureAlertConfig:
    config = db.query(InfrastructureAlertConfig).first()
    if not config:
        config = InfrastructureAlertConfig(
            pool_alert_enabled=True,
            pool_alert_threshold=75,
            ram_alert_enabled=True,
            ram_alert_threshold=80,
            cpu_alert_enabled=True,
            cpu_alert_threshold=85,
            cooldown_minutes=15,
            webhook_url=None,
        )
        db.add(config)
        db.commit()
        db.refresh(config)
    return config


def _collect_hardware_metrics() -> Tuple[Dict, Dict]:
    mem = psutil.virtual_memory()
    used_gb = round(mem.used / (1024 ** 3), 2)
    total_gb = round(mem.total / (1024 ** 3), 2)
    free_gb = round(mem.available / (1024 ** 3), 2)
    ram_percent = round(float(mem.percent), 1)

    try:
        proc_rss = psutil.Process(os.getpid()).memory_info().rss
        api_container_mb = round(proc_rss / (1024 ** 2), 1)
    except Exception:
        api_container_mb = 0.0

    cpu_percent = round(float(psutil.cpu_percent(interval=0.1)), 1)
    vcpus = psutil.cpu_count(logical=True) or 1

    ram_data = {
        "used_gb": used_gb,
        "total_gb": total_gb,
        "free_gb": free_gb,
        "percent": ram_percent,
        "api_container_mb": api_container_mb,
    }
    cpu_data = {
        "percent": cpu_percent,
        "vcpus": vcpus,
    }
    return ram_data, cpu_data


def _collect_database_metrics(db: Session) -> Dict:
    uvicorn_workers = max(1, int(os.getenv("WEB_CONCURRENCY", "1") or "1"))
    pool = engine.pool

    pool_base = getattr(pool, "_pool", None)
    base_size = pool.size() if hasattr(pool, "size") and callable(pool.size) else 5
    if base_size <= 0:
        base_size = 5
    max_overflow = getattr(pool, "_max_overflow", 0)
    if max_overflow is None or max_overflow < 0:
        max_overflow = 0

    checked_out = pool.checkedout() if hasattr(pool, "checkedout") and callable(pool.checkedout) else 1
    checked_in = pool.checkedin() if hasattr(pool, "checkedin") and callable(pool.checkedin) else 0
    max_capacity_per_worker = max(1, base_size + max_overflow)
    total_capacity = max_capacity_per_worker * uvicorn_workers
    open_in_project = max(checked_out + checked_in, checked_out)
    pool_percent = round(min(100.0, (checked_out / total_capacity) * 100.0), 1)

    global_total = open_in_project
    global_active = checked_out
    global_idle = checked_in
    database_name = "sqlite"
    database_size_mb = 0.0
    cluster_size_mb = 0.0

    if engine.dialect.name == "postgresql":
        try:
            row_stats = db.execute(
                text(
                    """
                    SELECT
                        COUNT(*) AS total_conn,
                        COUNT(*) FILTER (WHERE state = 'active') AS active_conn,
                        COUNT(*) FILTER (WHERE state = 'idle') AS idle_conn,
                        current_database() AS db_name
                    FROM pg_stat_activity
                    """
                )
            ).mappings().first()
            if row_stats:
                global_total = int(row_stats["total_conn"] or 0)
                global_active = int(row_stats["active_conn"] or 0)
                global_idle = int(row_stats["idle_conn"] or 0)
                database_name = str(row_stats["db_name"] or "formulariodb")

            row_size = db.execute(
                text(
                    """
                    SELECT
                        pg_database_size(current_database()) AS db_bytes,
                        (SELECT COALESCE(SUM(pg_database_size(datname)), 0) FROM pg_database) AS cluster_bytes
                    """
                )
            ).mappings().first()
            if row_size:
                database_size_mb = round(float(row_size["db_bytes"] or 0) / (1024 ** 2), 1)
                cluster_size_mb = round(float(row_size["cluster_bytes"] or 0) / (1024 ** 2), 1)
        except Exception as exc:
            logger.error(f"Erro ao coletar métricas do PostgreSQL: {exc}")
    else:
        database_name = str(engine.url.database or "sqlite")
        if database_name and database_name != ":memory:" and os.path.exists(database_name):
            size_mb = round(os.path.getsize(database_name) / (1024 ** 2), 2)
            database_size_mb = size_mb
            cluster_size_mb = size_mb

    return {
        "in_use": int(checked_out),
        "standby": int(checked_in),
        "open_in_project": int(open_in_project),
        "max_capacity": int(total_capacity),
        "percent": pool_percent,
        "uvicorn_workers": uvicorn_workers,
        "pool_base_per_worker": int(base_size),
        "overflow_per_worker": int(max_overflow),
        "global_total_connections": global_total,
        "global_active_queries": global_active,
        "global_idle_connections": global_idle,
        "database_name": database_name,
        "database_size_mb": database_size_mb,
        "cluster_size_mb": cluster_size_mb,
    }


def _update_daily_peaks(
    db: Session,
    ram_data: Dict,
    cpu_data: Dict,
    db_data: Dict,
    brt_now: datetime,
) -> InfrastructureDailyPeak:
    today_str = brt_now.strftime("%Y-%m-%d")
    ts_str = format_brt(brt_now)

    peak = db.query(InfrastructureDailyPeak).filter(InfrastructureDailyPeak.peak_date == today_str).first()
    if not peak:
        peak = InfrastructureDailyPeak(
            peak_date=today_str,
            max_ram_percent=ram_data["percent"],
            max_ram_used_gb=ram_data["used_gb"],
            max_ram_at=ts_str,
            max_cpu_percent=cpu_data["percent"],
            max_cpu_at=ts_str,
            max_pool_used=db_data["in_use"],
            max_pool_capacity=db_data["max_capacity"],
            max_pool_percent=db_data["percent"],
            max_pool_at=ts_str,
        )
        db.add(peak)
        db.commit()
        db.refresh(peak)
        return peak

    changed = False
    if ram_data["percent"] >= (peak.max_ram_percent or 0.0):
        peak.max_ram_percent = ram_data["percent"]
        peak.max_ram_used_gb = ram_data["used_gb"]
        peak.max_ram_at = ts_str
        changed = True

    if cpu_data["percent"] >= (peak.max_cpu_percent or 0.0):
        peak.max_cpu_percent = cpu_data["percent"]
        peak.max_cpu_at = ts_str
        changed = True

    if db_data["percent"] >= (peak.max_pool_percent or 0.0):
        peak.max_pool_used = db_data["in_use"]
        peak.max_pool_capacity = db_data["max_capacity"]
        peak.max_pool_percent = db_data["percent"]
        peak.max_pool_at = ts_str
        changed = True

    if changed:
        db.commit()
        db.refresh(peak)

    return peak


def _classify_status(value: float, threshold: int, normal_label: str = "Saudável") -> str:
    if value >= threshold:
        return "Crítico"
    if value >= max(10, threshold - 15):
        return "Atenção"
    return normal_label


def collect_infrastructure_metrics(db: Session) -> Dict:
    brt_now = now_brt()
    config = get_or_create_alert_config(db)
    ram_data, cpu_data = _collect_hardware_metrics()
    db_data = _collect_database_metrics(db)
    peak = _update_daily_peaks(db, ram_data, cpu_data, db_data, brt_now)

    ram_data["status"] = _classify_status(ram_data["percent"], config.ram_alert_threshold, "Saudável")
    cpu_data["status"] = _classify_status(cpu_data["percent"], config.cpu_alert_threshold, "Normal")
    db_data["status"] = _classify_status(db_data["percent"], config.pool_alert_threshold, "Saudável")

    is_webhook_active = bool(
        (config.webhook_url or "").strip()
        and (config.pool_alert_enabled or config.ram_alert_enabled or config.cpu_alert_enabled)
    )

    return {
        "collected_at_brt": format_brt(brt_now),
        "ram": ram_data,
        "cpu": cpu_data,
        "peaks": {
            "peak_date": peak.peak_date,
            "max_ram_percent": round(float(peak.max_ram_percent or 0.0), 1),
            "max_ram_used_gb": round(float(peak.max_ram_used_gb or 0.0), 2),
            "max_ram_at": peak.max_ram_at,
            "max_cpu_percent": round(float(peak.max_cpu_percent or 0.0), 1),
            "max_cpu_at": peak.max_cpu_at,
            "max_pool_used": int(peak.max_pool_used or 0),
            "max_pool_capacity": int(peak.max_pool_capacity or db_data["max_capacity"]),
            "max_pool_percent": round(float(peak.max_pool_percent or 0.0), 1),
            "max_pool_at": peak.max_pool_at,
        },
        "database": db_data,
        "alerts": {
            "pool_alert_enabled": config.pool_alert_enabled,
            "pool_alert_threshold": config.pool_alert_threshold,
            "ram_alert_enabled": config.ram_alert_enabled,
            "ram_alert_threshold": config.ram_alert_threshold,
            "cpu_alert_enabled": config.cpu_alert_enabled,
            "cpu_alert_threshold": config.cpu_alert_threshold,
            "cooldown_minutes": config.cooldown_minutes,
            "webhook_url": config.webhook_url,
            "is_active": is_webhook_active,
        },
    }


def _cooldown_elapsed(last_sent: Optional[datetime], cooldown_minutes: int, now_utc: datetime) -> bool:
    if last_sent is None:
        return True
    ref = last_sent
    if ref.tzinfo is None:
        ref = ref.replace(tzinfo=timezone.utc)
    return (now_utc - ref) >= timedelta(minutes=max(1, cooldown_minutes))


def _dispatch_webhook_payload(webhook_url: str, payload: Dict) -> Tuple[bool, Optional[int], str]:
    is_safe, reason = is_ssrf_safe_url(webhook_url)
    if not is_safe:
        logger.warning(f"[INFRA WEBHOOK SSRF BLOQUEADO] {webhook_url} - {reason}")
        return False, None, f"URL bloqueada por segurança: {reason}"

    try:
        with httpx.Client(timeout=8.0) as http_client:
            resp = http_client.post(webhook_url, json=payload)
            if 200 <= resp.status_code < 300:
                return True, resp.status_code, f"Webhook entregue com sucesso (HTTP {resp.status_code})."
            return False, resp.status_code, f"Webhook retornou HTTP {resp.status_code}."
    except Exception as exc:
        logger.error(f"[INFRA WEBHOOK ERROR] Falha ao enviar alerta para {webhook_url}: {exc}")
        return False, None, f"Falha na conexão com o Webhook: {exc}"


def send_test_infra_webhook(webhook_url: str) -> Tuple[bool, Optional[int], str]:
    brt_now = format_brt()
    payload = {
        "event": "infra_webhook_test",
        "source": "Formulario - Infraestrutura",
        "severity": "info",
        "message": f"Teste de notificação de Infraestrutura realizado com sucesso em {brt_now} (Horário de Brasília).",
        "timestamp_brt": brt_now,
    }
    return _dispatch_webhook_payload(webhook_url, payload)


def evaluate_and_dispatch_infra_alerts(db: Optional[Session] = None) -> None:
    """Rotina periódica (APScheduler) que registra picos e dispara alertas se limites forem excedidos."""
    from app.core.database import SessionLocal

    should_close = False
    if db is None:
        db = SessionLocal()
        should_close = True

    try:
        metrics = collect_infrastructure_metrics(db)
        config = get_or_create_alert_config(db)
        webhook_url = (config.webhook_url or "").strip()
        if not webhook_url:
            return

        now_utc = datetime.now(timezone.utc)
        checks = [
            (
                "ram",
                config.ram_alert_enabled,
                metrics["ram"]["percent"],
                config.ram_alert_threshold,
                config.last_ram_alert_at,
                "last_ram_alert_at",
                f"Alerta de RAM: uso em {metrics['ram']['percent']}% ({metrics['ram']['used_gb']} GB / {metrics['ram']['total_gb']} GB), acima do limite de {config.ram_alert_threshold}%.",
            ),
            (
                "cpu",
                config.cpu_alert_enabled,
                metrics["cpu"]["percent"],
                config.cpu_alert_threshold,
                config.last_cpu_alert_at,
                "last_cpu_alert_at",
                f"Alerta de CPU: uso em {metrics['cpu']['percent']}% ({metrics['cpu']['vcpus']} vCPUs), acima do limite de {config.cpu_alert_threshold}%.",
            ),
            (
                "pool",
                config.pool_alert_enabled,
                metrics["database"]["percent"],
                config.pool_alert_threshold,
                config.last_pool_alert_at,
                "last_pool_alert_at",
                f"Alerta de Pool PostgreSQL: {metrics['database']['in_use']}/{metrics['database']['max_capacity']} conexões ({metrics['database']['percent']}%), acima do limite de {config.pool_alert_threshold}%.",
            ),
        ]

        for metric_name, enabled, current_val, threshold, last_at, field_name, msg in checks:
            if not enabled or current_val < threshold:
                continue
            if not _cooldown_elapsed(last_at, config.cooldown_minutes, now_utc):
                continue

            payload = {
                "event": f"infra_alert_{metric_name}",
                "source": "Formulario - Infraestrutura",
                "severity": "critical",
                "metric": metric_name,
                "current_percent": current_val,
                "threshold_percent": threshold,
                "message": msg,
                "timestamp_brt": metrics["collected_at_brt"],
            }
            ok, status_code, detail = _dispatch_webhook_payload(webhook_url, payload)
            if ok:
                setattr(config, field_name, now_utc)
                db.commit()
                logger.warning(f"[INFRA ALERT DISPATCHED] {metric_name.upper()} ({current_val}% >= {threshold}%) -> HTTP {status_code}")
            else:
                logger.error(f"[INFRA ALERT FAILED] {metric_name.upper()} -> {detail}")
    except Exception as exc:
        logger.error(f"Erro na rotina de monitoramento de infraestrutura: {exc}")
    finally:
        if should_close:
            db.close()
