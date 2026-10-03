from pydantic import BaseModel, Field
from typing import Optional
from uuid import UUID
from datetime import datetime


class LoanRequest(BaseModel):
    book_id: UUID = Field(..., description="Identificador UUID del libro a solicitar")


class LoanResponse(BaseModel):
    id: UUID
    user_id: UUID
    book_id: UUID
    loan_date: datetime
    expiration_date: datetime
    status: str
    ip_address: Optional[str] = None
    book_title: Optional[str] = None

    class Config:
        from_attributes = True


class EphemeralTicketResponse(BaseModel):
    ticket_url: str = Field(..., description="Presigned URL temporal con expiración estricta de 60s")
    expires_in_seconds: int = Field(60, description="Tiempo de vida del enlace criptográfico")
    loan_id: UUID
    book_id: UUID
    book_title: Optional[str] = None
    expiration_date: datetime


class LoanReturnResponse(BaseModel):
    id: UUID
    status: str
    message: str
