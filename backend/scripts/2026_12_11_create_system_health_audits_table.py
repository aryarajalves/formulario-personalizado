"""
Script de migração para criar a tabela 'system_health_audits' do módulo de Auditoria de Plataforma.
"""
from app.core.database import Base, engine
from app.core.logger import logger
from app.models.system_audit import SystemHealthAudit  # noqa: F401


def run_migration():
    logger.info("Iniciando migração para criar tabela 'system_health_audits'...")
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[SystemHealthAudit.__table__],
        )
        logger.info("Tabela 'system_health_audits' garantida com sucesso!")
    except Exception as exc:
        logger.error(f"Erro ao criar tabela 'system_health_audits': {exc}")
        raise exc


if __name__ == "__main__":
    run_migration()
