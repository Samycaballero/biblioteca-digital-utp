import uuid
from datetime import datetime
from sqlalchemy import Column, String, DateTime
from sqlalchemy.dialects.postgresql import UUID
from app.database import Base


class Loan(Base):
    """
    Modelo de Préstamos y Auditoría Legal
    Mapeado a: loans_schema.loans
    Cumplimiento de la Ley 81 de 2019 (Auditoría técnica de IP y agente de usuario)
    """
    __tablename__ = 'loans'
    __table_args__ = {'schema': 'loans_schema'}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    book_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    loan_date = Column(DateTime, default=datetime.utcnow, nullable=False)
    expiration_date = Column(DateTime, nullable=False)
    status = Column(String(20), default='ACTIVE', nullable=False) # 'ACTIVE', 'RETURNED', 'EXPIRED'
    ip_address = Column(String(45), nullable=True) # Soporta IPv4 e IPv6
    user_agent = Column(String(255), nullable=True) # Mitigación de sesiones duplicadas

    def __repr__(self):
        return f"<Loan(id={self.id}, user_id={self.user_id}, book_id={self.book_id}, status='{self.status}')>"
