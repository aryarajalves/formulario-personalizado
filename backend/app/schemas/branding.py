from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class BrandingResponse(BaseModel):
    app_name: str = "Formulario"
    logo_url: Optional[str] = None
    login_image_url: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)


class BrandingUpdate(BaseModel):
    app_name: str = Field(..., min_length=2, max_length=80)

    @field_validator("app_name")
    @classmethod
    def validate_app_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("O nome do projeto deve ter no mínimo 2 caracteres.")
        return cleaned
