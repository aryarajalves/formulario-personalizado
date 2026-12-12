"""
Script de migração para criar a tabela 'mcp_tokens' do servidor MCP.
"""
from app.core.database import Base, engine
from app.core.logger import logger
from app.models.mcp_token import McpToken  # noqa: F401


def run_migration():
    logger.info("Iniciando migração para criar tabela 'mcp_tokens'...")
    try:
        Base.metadata.create_all(
            bind=engine,
            tables=[McpToken.__table__],
        )
        logger.info("Tabela 'mcp_tokens' garantida com sucesso!")
    except Exception as exc:
        logger.error(f"Erro ao criar tabela 'mcp_tokens': {exc}")
        raise exc


if __name__ == "__main__":
    run_migration()
