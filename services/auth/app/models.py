import uuid
from datetime import datetime
from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base


class Role(Base):
    """
    Modelo de Roles del Sistema (RBAC)
    Mapeado al esquema aislado: auth_schema.roles
    """
    __tablename__ = 'roles'
    __table_args__ = {'schema': 'auth_schema'}

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(50), unique=True, nullable=False)
    description = Column(String(255), nullable=True)

    users = relationship("User", back_populates="role", cascade="all, delete-orphan")

    def __repr__(self):
        return f"<Role(id={self.id}, name='{self.name}')>"


class User(Base):
    """
    Modelo de Usuarios (Ley 81 de 2019 de Protección de Datos Personales)
    Mapeado al esquema aislado: auth_schema.users
    """
    __tablename__ = 'users'
    __table_args__ = {'schema': 'auth_schema'}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    role_id = Column(Integer, ForeignKey('auth_schema.roles.id', ondelete='RESTRICT'), nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    first_name = Column(String(100), nullable=False)
    last_name = Column(String(100), nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False)

    role = relationship("Role", back_populates="users", lazy="joined")

    def __repr__(self):
        return f"<User(id={self.id}, email='{self.email}', role='{self.role.name if self.role else self.role_id}')>"
