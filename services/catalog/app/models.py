import uuid
from datetime import datetime
from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime, ForeignKey, BigInteger, Table
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.database import Base

# Tabla asociativa M:N para Libros y Autores
book_authors = Table(
    'book_authors',
    Base.metadata,
    Column('book_id', UUID(as_uuid=True), ForeignKey('catalog_schema.books.id', ondelete='CASCADE'), primary_key=True),
    Column('author_id', Integer, ForeignKey('catalog_schema.authors.id', ondelete='RESTRICT'), primary_key=True),
    schema='catalog_schema',
)


class Category(Base):
    """
    Categorías Temáticas de Libros (Áreas de Ingeniería UTP, Ciencias, etc.)
    Mapeado a: catalog_schema.categories
    """
    __tablename__ = 'categories'
    __table_args__ = {'schema': 'catalog_schema'}

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), unique=True, nullable=False)
    description = Column(Text, nullable=True)

    books = relationship("Book", back_populates="category")

    def __repr__(self):
        return f"<Category(id={self.id}, name='{self.name}')>"


class Author(Base):
    """
    Autores de Obras Documentales
    Mapeado a: catalog_schema.authors
    """
    __tablename__ = 'authors'
    __table_args__ = {'schema': 'catalog_schema'}

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(200), nullable=False)
    biography = Column(Text, nullable=True)

    books = relationship("Book", secondary=book_authors, back_populates="authors")

    def __repr__(self):
        return f"<Author(id={self.id}, full_name='{self.full_name}')>"


class Book(Base):
    """
    Libros Digitales del Catálogo
    Mapeado a: catalog_schema.books
    """
    __tablename__ = 'books'
    __table_args__ = {'schema': 'catalog_schema'}

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    category_id = Column(Integer, ForeignKey('catalog_schema.categories.id', ondelete='RESTRICT'), nullable=False)
    title = Column(String(255), nullable=False, index=True)
    isbn = Column(String(20), unique=True, nullable=True)
    publication_year = Column(Integer, nullable=False)
    publisher = Column(String(150), nullable=True)
    description = Column(Text, nullable=True)
    cover_image_key = Column(String(255), nullable=True)
    file_object_key = Column(String(255), unique=True, nullable=False)
    file_size_bytes = Column(BigInteger, nullable=False)
    is_available = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    category = relationship("Category", back_populates="books", lazy="joined")
    authors = relationship("Author", secondary=book_authors, back_populates="books", lazy="selectin")

    def __repr__(self):
        return f"<Book(id={self.id}, title='{self.title}', available={self.is_available})>"
