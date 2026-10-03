from pydantic import BaseModel, Field
from typing import Optional, List
from uuid import UUID
from datetime import datetime


# ==============================================================================
# CATEGORÍAS
# ==============================================================================

class CategoryCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    description: Optional[str] = None


class CategoryResponse(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


# ==============================================================================
# AUTORES
# ==============================================================================

class AuthorCreate(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=200)
    biography: Optional[str] = None


class AuthorResponse(BaseModel):
    id: int
    full_name: str
    biography: Optional[str] = None

    class Config:
        from_attributes = True


# ==============================================================================
# LIBROS
# ==============================================================================

class BookCreateMetadata(BaseModel):
    title: str = Field(..., min_length=1, max_length=255)
    category_id: int
    author_ids: List[int] = Field(default_factory=list)
    isbn: Optional[str] = Field(None, max_length=20)
    publication_year: int = Field(..., ge=1800, le=2100)
    publisher: Optional[str] = Field(None, max_length=150)
    description: Optional[str] = None


class BookResponse(BaseModel):
    id: UUID
    title: str
    isbn: Optional[str] = None
    publication_year: int
    publisher: Optional[str] = None
    description: Optional[str] = None
    cover_image_key: Optional[str] = None
    file_object_key: str
    file_size_bytes: int
    is_available: bool
    created_at: datetime
    category: Optional[CategoryResponse] = None
    authors: List[AuthorResponse] = Field(default_factory=list)

    class Config:
        from_attributes = True


class BookListResponse(BaseModel):
    total: int
    skip: int
    limit: int
    items: List[BookResponse]


class BookAvailabilityUpdate(BaseModel):
    is_available: bool
