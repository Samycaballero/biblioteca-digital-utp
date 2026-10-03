from pydantic import BaseModel, EmailStr, Field, field_validator
from typing import Optional
from uuid import UUID
from datetime import datetime


class UserRegisterRequest(BaseModel):
    email: EmailStr = Field(..., description="Correo electrónico institucional o personal")
    password: str = Field(..., min_length=6, max_length=128, description="Contraseña de acceso")
    first_name: str = Field(..., min_length=1, max_length=100, description="Nombre del usuario")
    last_name: str = Field(..., min_length=1, max_length=100, description="Apellido del usuario")
    role_name: Optional[str] = Field("STUDENT", description="Rol inicial ('STUDENT' o 'ADMIN')")

    @field_validator('email')
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.lower().strip()

    @field_validator('role_name')
    @classmethod
    def validate_role(cls, v: Optional[str]) -> str:
        if v and v.upper() not in ["ADMIN", "STUDENT"]:
            raise ValueError("El rol debe ser 'ADMIN' o 'STUDENT'")
        return v.upper() if v else "STUDENT"


class UserLoginRequest(BaseModel):
    email: EmailStr = Field(..., description="Correo del usuario registrado")
    password: str = Field(..., min_length=1, description="Contraseña")

    @field_validator('email')
    @classmethod
    def normalize_email(cls, v: str) -> str:
        return v.lower().strip()


class UserResponse(BaseModel):
    id: UUID
    email: str
    first_name: str
    last_name: str
    role: str
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int
    user: UserResponse


class TokenVerifyRequest(BaseModel):
    token: str


class TokenClaims(BaseModel):
    sub: str
    email: str
    role: str
    first_name: str
    last_name: str
    exp: int
