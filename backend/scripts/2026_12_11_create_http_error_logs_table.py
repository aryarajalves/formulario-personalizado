"""
Script de migração para criar a tabela 'http_error_logs' de monitoramento de erros HTTP.
"""
from app.core.database import Base, engine
from app.core.logger import logger
from app.models.http_error import HttpErrorLog  # noqa: F401


def run_migration():
    logger.info("Iniciando migração para criar tabela 'http_error_logs'...")
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[HttpErrorLog.__table__],
        )
        logger.info("Tabela 'http_error_logs' garantida com sucesso!")
    except Exception as exc:
        logger.error(f"Erro ao criar tabela 'http_error_logs': {exc}")
        raise exc


if __name__ == "__main__":
    run_migration()
