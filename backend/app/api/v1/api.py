from fastapi import APIRouter
from app.api.v1.endpoints import (
    users,
    backups,
    logs,
    forms,
    google_calendar_router,
    cyberpulse,
    infrastructure,
    system_audit,
    branding,
    mcp,
    http_errors,
    ws,
)

api_router = APIRouter()
api_router.include_router(users.router)
api_router.include_router(backups.router)
api_router.include_router(logs.router)
api_router.include_router(forms.router)
api_router.include_router(google_calendar_router.router)
api_router.include_router(cyberpulse.router)
api_router.include_router(infrastructure.router)
api_router.include_router(system_audit.router)
api_router.include_router(branding.router)
api_router.include_router(mcp.router)
api_router.include_router(http_errors.router)
api_router.include_router(ws.router)
