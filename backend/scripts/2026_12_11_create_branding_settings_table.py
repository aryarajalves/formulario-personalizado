"""
Script de migração para criar a tabela 'branding_settings' do sistema de White Label.
"""
from app.core.database import Base, engine
from app.core.logger import logger
from app.models.branding import BrandingSettings  # noqa: F401


def run_migration():
    logger.info("Iniciando migração para criar tabela 'branding_settings'...")
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[BrandingSettings.__table__],
        )
        logger.info("Tabela 'branding_settings' garantida com sucesso!")
    except Exception as exc:
        logger.error(f"Erro ao criar tabela 'branding_settings': {exc}")
        raise exc


if __name__ == "__main__":
    run_migration()
