import re
from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class Token(BaseModel):
    access_token: str
    token_type: str
    user: "UserResponse"

def normalize_optional_whatsapp(v: Optional[str]) -> Optional[str]:
    if v is None:
        return None
    cleaned = re.sub(r"\s+", " ", v.strip())
    if not cleaned:
        return None
    if not re.match(r"^\+?[\d\s()\-\.]+$", cleaned):
        raise ValueError("Número de WhatsApp contém caracteres inválidos.")
    digits = re.sub(r"\D", "", cleaned)
    if len(digits) < 8 or len(digits) > 15:
        raise ValueError("Informe um número de WhatsApp válido com DDI, DDD e telefone.")
    return cleaned


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    name: str
    whatsapp: Optional[str] = None
    role: str
    is_active: bool
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)

class UserUpdate(BaseModel):
    role: Literal["admin", "user"]
    whatsapp: Optional[str] = Field(default=None, max_length=30)

    @field_validator("whatsapp")
    @classmethod
    def validate_whatsapp(cls, v: Optional[str]) -> Optional[str]:
        return normalize_optional_whatsapp(v)

class BulkDeleteRequest(BaseModel):
    ids: List[int]

class InviteCreate(BaseModel):
    role: Literal["admin", "user"]
    duration_hours: int = 24  # tempo para expirar o convite

class InviteResponse(BaseModel):
    id: int
    token: str
    role: str
    expires_at: datetime
    is_used: bool
    created_at: datetime
    invite_url: Optional[str] = None
    is_expired: Optional[bool] = False
    time_remaining: Optional[str] = None
    used_by_email: Optional[str] = None

    model_config = ConfigDict(from_attributes=True)

class InviteValidateResponse(BaseModel):
    valid: bool
    role: Optional[str] = None
    detail: Optional[str] = None

def validate_password_strength_func(v: str) -> str:
    if len(v) < 12:
        raise ValueError("A senha deve ter no mínimo 12 caracteres.")
    if not re.search(r"[A-Z]", v):
        raise ValueError("A senha deve conter ao menos 1 letra maiúscula.")
    if not re.search(r"[a-z]", v):
        raise ValueError("A senha deve conter ao menos 1 letra minúscula.")
    if not re.search(r"\d", v):
        raise ValueError("A senha deve conter ao menos 1 número.")
    if not re.search(r"[!@#$%^&*(),.?\":{}|<>_\-+=\[\]\\/`~]", v):
        raise ValueError("A senha deve conter ao menos 1 caractere especial.")
    return v

class RegisterWithInvite(BaseModel):
    token: str
    name: str
    email: EmailStr
    password: str
    password_confirm: Optional[str] = None

    @field_validator("password")
    def validate_password_strength(cls, v: str) -> str:
        return validate_password_strength_func(v)


class UserManualCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: EmailStr
    whatsapp: Optional[str] = Field(default=None, max_length=30)
    role: Literal["admin", "user"] = "user"
    password: str = Field(..., min_length=12, max_length=128)
    password_confirm: Optional[str] = Field(default=None, max_length=128)

    @field_validator("name")
    @classmethod
    def validate_name(cls, v: str) -> str:
        cleaned = v.strip()
        if len(cleaned) < 2:
            raise ValueError("O nome deve ter no mínimo 2 caracteres.")
        return cleaned

    @field_validator("email")
    @classmethod
    def normalize_email(cls, v: EmailStr) -> str:
        return str(v).strip().lower()

    @field_validator("whatsapp")
    @classmethod
    def validate_whatsapp(cls, v: Optional[str]) -> Optional[str]:
        return normalize_optional_whatsapp(v)

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        return validate_password_strength_func(v)

class RegisterInitiateResponse(BaseModel):
    message: str
    email: str
    requires_verification: bool = True

class VerifyCodeRequest(BaseModel):
    email: EmailStr
    code: str

class ResendCodeRequest(BaseModel):
    email: EmailStr
    invite_token: str


class PasswordResetRequestResponse(BaseModel):
    reset_url: str
    token: str
    expires_at: datetime
    user_email: str
    user_name: str

class PasswordResetConfirm(BaseModel):
    token: str
    password: str
    password_confirm: Optional[str] = None

    @field_validator("password")
    @classmethod
    def validate_password_strength(cls, v: str) -> str:
        return validate_password_strength_func(v)

class PasswordResetValidateResponse(BaseModel):
    valid: bool
    email: Optional[str] = None
    name: Optional[str] = None
    detail: Optional[str] = None
