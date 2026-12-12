import asyncio
import secrets
from contextlib import asynccontextmanager
from fastapi import FastAPI, Depends, HTTPException, status, Request
from fastapi.responses import JSONResponse
from fastapi.security import HTTPBasic, HTTPBasicCredentials
from fastapi.openapi.docs import get_swagger_ui_html, get_redoc_html
from fastapi.openapi.utils import get_openapi
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from app.core.config import settings
from app.core.database import engine, Base, SessionLocal
from app.core.security import get_password_hash
from app.core.logger import logger
from app.models.user import User
from app.models.backup import BackupSchedule, BackupHistory
from app.models.form import Form
from app.models.infrastructure import InfrastructureAlertConfig, InfrastructureDailyPeak
from app.models.system_audit import SystemHealthAudit
from app.models.branding import BrandingSettings
from app.models.mcp_token import McpToken
from app.models.http_error import HttpErrorLog
from app.core.http_error_middleware import http_error_capture_middleware
from app.core.ws_manager import ws_manager
from app.api.v1.api import api_router
from app.api.v1.endpoints.mcp import mcp_server_router
from app.services.scheduler import setup_scheduler, scheduler

def init_superadmin():
    db: Session = SessionLocal()
    try:
        superadmin = db.query(User).filter(User.role == "superadmin").first()
        if not superadmin:
            # Check if email is used or create initial superadmin
            existing_email = db.query(User).filter(User.email == settings.SUPERADMIN_EMAIL).first()
            if not existing_email:
                superadmin = User(
                    email=settings.SUPERADMIN_EMAIL,
                    name=settings.SUPERADMIN_NAME,
                    hashed_password=get_password_hash(settings.SUPERADMIN_PASSWORD),
                    role="superadmin",
                    is_active=True
                )
                db.add(superadmin)
                db.commit()
            else:
                existing_email.role = "superadmin"
                existing_email.hashed_password = get_password_hash(settings.SUPERADMIN_PASSWORD)
                existing_email.name = settings.SUPERADMIN_NAME
                db.commit()
        else:
            # Superadmin exists: sync email, name and password from env if user updated .env
            superadmin.email = settings.SUPERADMIN_EMAIL
            superadmin.name = settings.SUPERADMIN_NAME
            superadmin.hashed_password = get_password_hash(settings.SUPERADMIN_PASSWORD)
            superadmin.is_active = True
            db.commit()
    finally:
        db.close()

def run_startup_migrations(target_engine):
    """Executa migrações idempotentes no startup para garantir compatibilidade com bancos existentes."""
    from sqlalchemy import text

    is_pg = target_engine.dialect.name == "postgresql"
    pg_statements = [
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS webhook_url VARCHAR;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_connected BOOLEAN DEFAULT FALSE;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_email VARCHAR;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_access_token VARCHAR;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_refresh_token VARCHAR;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_token_expiry TIMESTAMP;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS welcome_screen JSON DEFAULT '{}'::json;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS ending_screens JSON DEFAULT '[]'::json;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS flows JSON DEFAULT '[]'::json;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS theme JSON DEFAULT '{}'::json;",
        "ALTER TABLE forms ADD COLUMN IF NOT EXISTS google_calendar_settings JSON DEFAULT '{}'::json;",
        "ALTER TABLE form_responses ADD COLUMN IF NOT EXISTS status VARCHAR DEFAULT 'CONCLUIDO';",
        "ALTER TABLE form_responses ADD COLUMN IF NOT EXISTS completion_percent DOUBLE PRECISION DEFAULT 100.0;",
        "ALTER TABLE form_responses ADD COLUMN IF NOT EXISTS google_calendar_event_id VARCHAR(255);",
        "ALTER TABLE users ADD COLUMN IF NOT EXISTS whatsapp VARCHAR(30);",
        "ALTER TABLE invites ADD COLUMN IF NOT EXISTS used_by_email VARCHAR;",
        "CREATE INDEX IF NOT EXISTS idx_form_responses_form_status ON form_responses (form_id, status);",
        "CREATE INDEX IF NOT EXISTS idx_form_responses_form_created ON form_responses (form_id, created_at);",
    ]
    sqlite_columns = {
        "forms": [
            ("webhook_url", "VARCHAR"),
            ("google_calendar_connected", "BOOLEAN DEFAULT 0"),
            ("google_calendar_email", "VARCHAR"),
            ("google_calendar_access_token", "VARCHAR"),
            ("google_calendar_refresh_token", "VARCHAR"),
            ("google_calendar_token_expiry", "DATETIME"),
            ("welcome_screen", "JSON DEFAULT '{}'"),
            ("ending_screens", "JSON DEFAULT '[]'"),
            ("flows", "JSON DEFAULT '[]'"),
            ("theme", "JSON DEFAULT '{}'"),
            ("google_calendar_settings", "JSON DEFAULT '{}'"),
        ],
        "form_responses": [
            ("status", "VARCHAR DEFAULT 'CONCLUIDO'"),
            ("completion_percent", "FLOAT DEFAULT 100.0"),
            ("google_calendar_event_id", "VARCHAR(255)"),
        ],
        "users": [("whatsapp", "VARCHAR(30)")],
        "invites": [("used_by_email", "VARCHAR")],
    }

    with target_engine.connect() as conn:
        if is_pg:
            for stmt in pg_statements:
                try:
                    conn.execute(text(stmt))
                    conn.commit()
                except Exception as exc:
                    conn.rollback()
                    logger.warning(f"Migração startup ignorada ({stmt[:60]}...): {exc}")
        else:
            for table_name, columns in sqlite_columns.items():
                try:
                    existing = {
                        row[1]
                        for row in conn.execute(text(f"PRAGMA table_info({table_name})")).fetchall()
                    }
                    if not existing:
                        continue
                    for col_name, col_def in columns:
                        if col_name not in existing:
                            conn.execute(text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_def};"))
                    conn.commit()
                except Exception as exc:
                    conn.rollback()
                    logger.warning(f"Migração startup SQLite ignorada na tabela {table_name}: {exc}")
            for idx_stmt in (
                "CREATE INDEX IF NOT EXISTS idx_form_responses_form_status ON form_responses (form_id, status);",
                "CREATE INDEX IF NOT EXISTS idx_form_responses_form_created ON form_responses (form_id, created_at);",
            ):
                try:
                    conn.execute(text(idx_stmt))
                    conn.commit()
                except Exception as exc:
                    conn.rollback()
                    logger.warning(f"Índice startup ignorado: {exc}")


@asynccontextmanager
async def lifespan(app: FastAPI):
    ws_manager.set_event_loop(asyncio.get_running_loop())
    # Create tables
    Base.metadata.create_all(bind=engine)
    # Ensure columns and performance indexes exist on already created tables
    run_startup_migrations(engine)
    # Seed initial superadmin from env
    init_superadmin()
    # Inicializa agendador de backup automático em background
    setup_scheduler()
    yield
    # Finaliza scheduler se estiver rodando
    if scheduler.running:
        scheduler.shutdown()

# Autenticação HTTP Basic para Documentação Privada
docs_security = HTTPBasic()

def authenticate_docs(credentials: HTTPBasicCredentials = Depends(docs_security)):
    """Valida usuário e senha para acesso à documentação da API."""
    user_ok = secrets.compare_digest(credentials.username, settings.DOCS_USERNAME)
    pass_ok = secrets.compare_digest(credentials.password, settings.DOCS_PASSWORD)
    if not (user_ok and pass_ok):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciais inválidas para acessar a documentação.",
            headers={"WWW-Authenticate": "Basic"},
        )
    return credentials.username

# Inicializa FastAPI com documentação pública desativada por padrão
app = FastAPI(
    title=settings.PROJECT_NAME,
    docs_url=None,      # Desativa /docs público
    redoc_url=None,     # Desativa /redoc público
    openapi_url=None,   # Desativa /openapi.json público
    lifespan=lifespan
)

# Rotas de documentação privada protegidas por HTTP Basic Auth
@app.get("/docs", include_in_schema=False)
def get_private_swagger(username: str = Depends(authenticate_docs)):
    return get_swagger_ui_html(openapi_url=f"{settings.API_V1_STR}/openapi.json", title=f"{app.title} - Swagger")

@app.get("/redoc", include_in_schema=False)
def get_private_redoc(username: str = Depends(authenticate_docs)):
    return get_redoc_html(openapi_url=f"{settings.API_V1_STR}/openapi.json", title=f"{app.title} - ReDoc")

@app.get(f"{settings.API_V1_STR}/openapi.json", include_in_schema=False)
@app.get("/openapi.json", include_in_schema=False)
def get_private_openapi(username: str = Depends(authenticate_docs)):
    return get_openapi(title=app.title, version="1.0.0", routes=app.routes)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
app.middleware("http")(http_error_capture_middleware)

app.include_router(api_router, prefix=settings.API_V1_STR)
app.include_router(mcp_server_router)

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    logger.error(f"Erro inesperado em {request.method} {request.url.path}: {exc}")
    return JSONResponse(
        status_code=500,
        content={"detail": "Erro interno do servidor. Tente novamente mais tarde."}
    )

@app.get("/health")
def health_check():
    return {"status": "ok", "app": settings.PROJECT_NAME}

@app.get("/")
def root():
    return {"message": f"Bem-vindo ao {settings.PROJECT_NAME}"}
