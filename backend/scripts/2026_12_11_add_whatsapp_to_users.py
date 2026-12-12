"""
Script de migração para adicionar a coluna opcional 'whatsapp' à tabela 'users'.
"""
from sqlalchemy import text

from app.core.database import engine
from app.core.logger import logger


def run_migration():
    logger.info("Iniciando migração para adicionar coluna 'whatsapp' em 'users'...")
    with engine.connect() as conn:
        try:
            if engine.dialect.name == "postgresql":
                conn.execute(text("ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(30);"))
            else:
                cols = [row[1] for row in conn.execute(text("PRAGMA table_info(users)")).fetchall()]
                if "whatsapp" not in cols:
                    conn.execute(text("ALTER TABLE users ADD COLUMN whatsapp VARCHAR(30);"))
            conn.commit()
            logger.info("Coluna 'whatsapp' garantida com sucesso na tabela 'users'!")
        except Exception as e:
            logger.error(f"Erro ao adicionar coluna 'whatsapp' em 'users': {e}")
            raise e


if __name__ == "__main__":
    run_migration()
