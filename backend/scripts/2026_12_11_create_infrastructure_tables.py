"""
Script de migração para criar as tabelas de monitoramento de infraestrutura:
'infrastructure_alert_configs' e 'infrastructure_daily_peaks'.
"""
from app.core.database import Base, engine
from app.core.logger import logger
from app.models.infrastructure import InfrastructureAlertConfig, InfrastructureDailyPeak  # noqa: F401


def run_migration():
    logger.info("Iniciando migração para criar tabelas de infraestrutura...")
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[
                InfrastructureAlertConfig.__table__,
                InfrastructureDailyPeak.__table__,
            ],
        )
        logger.info(
            "Tabelas 'infrastructure_alert_configs' e 'infrastructure_daily_peaks' garantidas com sucesso!"
        )
    except Exception as exc:
        logger.error(f"Erro ao criar tabelas de infraestrutura: {exc}")
        raise exc


if __name__ == "__main__":
    run_migration()
