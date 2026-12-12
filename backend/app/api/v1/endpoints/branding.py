from fastapi import APIRouter, Depends, File, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from app.api.v1.endpoints.users import require_admin_or_superadmin
from app.core.database import get_db
from app.core.logger import logger
from app.models.user import User
from app.schemas.branding import BrandingResponse, BrandingUpdate
from app.services.branding_service import (
    MAX_LOGIN_IMAGE_BYTES,
    MAX_LOGO_BYTES,
    get_or_create_branding,
    remove_branding_asset,
    resolve_branding_asset_path,
    save_branding_upload,
    to_branding_response,
)

router = APIRouter(prefix="/branding", tags=["White Label / Branding"])


@router.get("", response_model=BrandingResponse)
def get_branding_settings(db: Session = Depends(get_db)):
    """Endpoint público para carregar nome, logo e imagem de login da marca."""
    record = get_or_create_branding(db)
    return to_branding_response(record)


@router.get("/assets/{filename}")
def get_branding_asset(filename: str):
    """Serve imagens de White Label com validação estrita contra Path Traversal."""
    asset_path = resolve_branding_asset_path(filename)
    return FileResponse(
        path=asset_path,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@router.put("", response_model=BrandingResponse)
def update_branding_settings(
    payload: BrandingUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_superadmin),
):
    record = get_or_create_branding(db)
    record.app_name = payload.app_name
    db.commit()
    db.refresh(record)
    logger.info(
        f"[WHITE LABEL] Nome do projeto atualizado para '{record.app_name}' por '{current_user.email}'."
    )
    return to_branding_response(record)


@router.post("/upload-logo", response_model=BrandingResponse)
async def upload_branding_logo(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_superadmin),
):
    new_filename = await save_branding_upload(file, prefix="logo", max_bytes=MAX_LOGO_BYTES)
    record = get_or_create_branding(db)
    old_filename = record.logo_filename
    record.logo_filename = new_filename
    db.commit()
    db.refresh(record)
    if old_filename and old_filename != new_filename:
        remove_branding_asset(old_filename)
    logger.info(f"[WHITE LABEL] Logo atualizada ({new_filename}) por '{current_user.email}'.")
    return to_branding_response(record)


@router.delete("/logo", response_model=BrandingResponse)
def reset_branding_logo(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_superadmin),
):
    record = get_or_create_branding(db)
    old_filename = record.logo_filename
    record.logo_filename = None
    db.commit()
    db.refresh(record)
    remove_branding_asset(old_filename)
    logger.info(f"[WHITE LABEL] Logo restaurada para o padrão por '{current_user.email}'.")
    return to_branding_response(record)


@router.post("/upload-login-image", response_model=BrandingResponse)
async def upload_branding_login_image(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_superadmin),
):
    new_filename = await save_branding_upload(
        file, prefix="login", max_bytes=MAX_LOGIN_IMAGE_BYTES
    )
    record = get_or_create_branding(db)
    old_filename = record.login_image_filename
    record.login_image_filename = new_filename
    db.commit()
    db.refresh(record)
    if old_filename and old_filename != new_filename:
        remove_branding_asset(old_filename)
    logger.info(
        f"[WHITE LABEL] Imagem da tela de login atualizada ({new_filename}) por '{current_user.email}'."
    )
    return to_branding_response(record)


@router.delete("/login-image", response_model=BrandingResponse)
def reset_branding_login_image(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_admin_or_superadmin),
):
    record = get_or_create_branding(db)
    old_filename = record.login_image_filename
    record.login_image_filename = None
    db.commit()
    db.refresh(record)
    remove_branding_asset(old_filename)
    logger.info(
        f"[WHITE LABEL] Imagem da tela de login restaurada para o padrão por '{current_user.email}'."
    )
    return to_branding_response(record)
