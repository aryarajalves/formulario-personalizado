"""
Serviço de White Label (Branding):
- Armazena nome do projeto, logo e imagem de login
- Upload seguro com whitelist de extensões (.png, .jpg, .jpeg, .webp),
  validação de magic bytes, limite de tamanho por chunks e nomes UUID.
"""
import uuid
from pathlib import Path
from typing import Optional

from fastapi import HTTPException, UploadFile, status
from sqlalchemy.orm import Session

from app.core.logger import logger
from app.models.branding import BrandingSettings
from app.schemas.branding import BrandingResponse

BASE_BACKEND_DIR = Path(__file__).resolve().parents[2]
BRANDING_UPLOAD_DIR = BASE_BACKEND_DIR / "uploads" / "branding"
BRANDING_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_EXTENSIONS = {".png", ".jpg", ".jpeg", ".webp"}
CHUNK_SIZE = 64 * 1024  # 64 KB
MAX_LOGO_BYTES = 2 * 1024 * 1024  # 2 MB
MAX_LOGIN_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB


def get_or_create_branding(db: Session) -> BrandingSettings:
    record = db.query(BrandingSettings).first()
    if not record:
        record = BrandingSettings(app_name="Formulario")
        db.add(record)
        db.commit()
        db.refresh(record)
    return record


def to_branding_response(record: BrandingSettings) -> BrandingResponse:
    logo_url = (
        f"/api/v1/branding/assets/{record.logo_filename}"
        if record.logo_filename
        else None
    )
    login_image_url = (
        f"/api/v1/branding/assets/{record.login_image_filename}"
        if record.login_image_filename
        else None
    )
    return BrandingResponse(
        app_name=record.app_name or "Formulario",
        logo_url=logo_url,
        login_image_url=login_image_url,
    )


def _detect_image_extension_from_magic(header: bytes) -> Optional[str]:
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return ".png"
    if header.startswith(b"\xff\xd8\xff"):
        return ".jpg"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return ".webp"
    return None


def _safe_remove_file(filename: Optional[str]) -> None:
    if not filename:
        return
    try:
        candidate = (BRANDING_UPLOAD_DIR / filename).resolve()
        base_resolved = BRANDING_UPLOAD_DIR.resolve()
        if candidate.parent == base_resolved and candidate.is_file():
            candidate.unlink()
    except Exception as exc:
        logger.warning(f"Não foi possível remover arquivo antigo de branding '{filename}': {exc}")


async def save_branding_upload(
    file: UploadFile,
    prefix: str,
    max_bytes: int,
) -> str:
    raw_ext = Path(file.filename or "").suffix.lower()
    if raw_ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Formato não permitido. Envie apenas imagens PNG, JPG, JPEG ou WEBP.",
        )

    chunks = []
    total_size = 0
    while True:
        chunk = await file.read(CHUNK_SIZE)
        if not chunk:
            break
        total_size += len(chunk)
        if total_size > max_bytes:
            limit_mb = round(max_bytes / (1024 * 1024), 1)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Arquivo excede o limite máximo permitido de {limit_mb} MB.",
            )
        chunks.append(chunk)

    content = b"".join(chunks)
    if len(content) < 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Arquivo de imagem inválido ou corrompido.",
        )

    detected_ext = _detect_image_extension_from_magic(content[:16])
    if not detected_ext:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Conteúdo do arquivo não corresponde a uma imagem PNG, JPG ou WEBP válida.",
        )

    BRANDING_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
    safe_filename = f"{prefix}_{uuid.uuid4().hex}{detected_ext}"
    dest_path = (BRANDING_UPLOAD_DIR / safe_filename).resolve()
    if dest_path.parent != BRANDING_UPLOAD_DIR.resolve():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Caminho de destino inválido.",
        )

    dest_path.write_bytes(content)
    return safe_filename


def resolve_branding_asset_path(filename: str) -> Path:
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Arquivo não encontrado.")

    base_resolved = BRANDING_UPLOAD_DIR.resolve()
    target = (base_resolved / filename).resolve()
    if target.parent != base_resolved or not target.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Arquivo não encontrado.")
    return target


def remove_branding_asset(filename: Optional[str]) -> None:
    _safe_remove_file(filename)
