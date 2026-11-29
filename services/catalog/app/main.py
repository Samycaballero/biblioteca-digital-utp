import io
import uuid
from contextlib import asynccontextmanager
from typing import Optional, List
from uuid import UUID

from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    status,
    Query,
    UploadFile,
    File,
    Form,
    Header,
)
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func, or_
from sqlalchemy.orm import selectinload

from app.config import settings
from app.database import get_db, engine
from app.models import Category, Author, Book, book_authors
from app.schemas import (
    CategoryCreate,
    CategoryResponse,
    AuthorCreate,
    AuthorResponse,
    BookResponse,
    BookListResponse,
    BookAvailabilityUpdate,
)
from app.storage import storage_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Inicializa el servicio de catálogo:
    1. Comprueba conexión a PostgreSQL (catalog_schema).
    2. Asegura existencia del bucket privado en MinIO.
    3. Inicializa categorías académicas base de la UTP si la tabla está vacía.
    """
    try:
        async with engine.connect() as conn:
            await conn.execute(select(1))
    except Exception as exc:
        print(f"[CATALOG_SERVICE] Esperando conectividad con PostgreSQL: {exc}")

    # Verificar bucket MinIO
    storage_manager.ensure_bucket_exists()

    # Sembrado inicial de categorías académicas UTP si no existen
    try:
        async with engine.begin() as conn:
            result = await conn.execute(select(func.count(Category.id)))
            count = result.scalar()
            if count == 0:
                initial_categories = [
                    Category(name="Ingeniería de Sistemas y Computación", description="Sistemas distribuidos, IA, redes y desarrollo de software"),
                    Category(name="Ingeniería Industrial", description="Optimización, logística, operaciones y gestión de proyectos"),
                    Category(name="Ingeniería Civil", description="Estructuras, hidráulica, geotecnia y construcción sostenible"),
                    Category(name="Ingeniería Eléctrica y Electrónica", description="Telecomunicaciones, potencia, robótica y automatización"),
                    Category(name="Ingeniería Mecánica", description="Termodinámica, diseño mecánico y manufactura"),
                    Category(name="Ciencias Básicas y Matemáticas", description="Cálculo, física, álgebra lineal y estadística aplicada"),
                ]
                # Insertar mediante sesión
                async for session in get_db():
                    session.add_all(initial_categories)
                    await session.commit()
                    break
                print("[CATALOG_SERVICE] Categorías académicas UTP sembradas con éxito.")
    except Exception as exc:
        print(f"[CATALOG_SERVICE] Nota en inicialización de categorías: {exc}")

    yield


app = FastAPI(
    title="Servicio de Catálogo y Almacenamiento - Biblioteca Digital UTP",
    description="Microservicio para gestión de libros, autores, categorías y persistencia en MinIO S3.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==============================================================================
# ENDPOINT DE SALUD
# ==============================================================================

@app.get("/health", tags=["Salud"])
async def health_check():
    return {
        "status": "healthy",
        "service": "svc_catalog",
        "version": "1.0.0",
        "schema": "catalog_schema",
        "storage": "MinIO S3",
    }


# ==============================================================================
# CATEGORÍAS
# ==============================================================================

@app.get("/catalog/categories", response_model=List[CategoryResponse], tags=["Categorías"])
async def list_categories(db: AsyncSession = Depends(get_db)):
    """Retorna todas las categorías temáticas de libros."""
    result = await db.execute(select(Category).order_by(Category.name.asc()))
    return result.scalars().all()


@app.post("/catalog/categories", response_model=CategoryResponse, status_code=status.HTTP_201_CREATED, tags=["Categorías"])
async def create_category(
    payload: CategoryCreate,
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: AsyncSession = Depends(get_db),
):
    """Crea una nueva categoría temática (solo ADMIN)."""
    if x_user_role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los administradores pueden crear categorías temáticas.",
        )
    existing = await db.execute(select(Category).where(Category.name == payload.name))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"La categoría '{payload.name}' ya existe.",
        )
    category = Category(name=payload.name, description=payload.description)
    db.add(category)
    await db.commit()
    await db.refresh(category)
    return category


# ==============================================================================
# AUTORES
# ==============================================================================

@app.get("/catalog/authors", response_model=List[AuthorResponse], tags=["Autores"])
async def list_authors(db: AsyncSession = Depends(get_db)):
    """Lista todos los autores registrados en la biblioteca."""
    result = await db.execute(select(Author).order_by(Author.full_name.asc()))
    return result.scalars().all()


@app.post("/catalog/authors", response_model=AuthorResponse, status_code=status.HTTP_201_CREATED, tags=["Autores"])
async def create_author(
    payload: AuthorCreate,
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: AsyncSession = Depends(get_db),
):
    """Registra un nuevo autor de publicaciones (solo ADMIN)."""
    if x_user_role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Solo los administradores pueden registrar autores.",
        )
    author = Author(full_name=payload.full_name, biography=payload.biography)
    db.add(author)
    await db.commit()
    await db.refresh(author)
    return author


# ==============================================================================
# LIBROS (CATÁLOGO Y BÚSQUEDA)
# ==============================================================================

@app.get("/catalog/books", response_model=BookListResponse, tags=["Libros"])
async def list_books(
    query: Optional[str] = Query(None, description="Búsqueda reactiva por título, descripción o ISBN"),
    category_id: Optional[int] = Query(None, description="Filtrar por categoría temática"),
    is_available: Optional[bool] = Query(None, description="Filtrar por disponibilidad inmediata"),
    skip: int = Query(0, ge=0, description="Desplazamiento para paginación"),
    limit: int = Query(20, ge=1, le=100, description="Límite por página"),
    db: AsyncSession = Depends(get_db),
):
    """
    Búsqueda y filtrado reactivo de libros para el catálogo de la biblioteca.
    Optimizado para responder a la barra de búsqueda con retardo (debounce) del frontend.
    """
    stmt = select(Book).options(
        selectinload(Book.category),
        selectinload(Book.authors)
    )

    count_stmt = select(func.count(Book.id))

    filters = []
    if query and query.strip():
        term = f"%{query.strip()}%"
        filters.append(
            or_(
                Book.title.ilike(term),
                Book.description.ilike(term),
                Book.isbn.ilike(term),
                Book.publisher.ilike(term),
            )
        )

    if category_id is not None:
        filters.append(Book.category_id == category_id)

    if is_available is not None:
        filters.append(Book.is_available == is_available)

    if filters:
        stmt = stmt.where(*filters)
        count_stmt = count_stmt.where(*filters)

    # Conteo total para paginación
    total_result = await db.execute(count_stmt)
    total = total_result.scalar() or 0

    # Ordenamiento y límites
    stmt = stmt.order_by(Book.created_at.desc()).offset(skip).limit(limit)
    result = await db.execute(stmt)
    books = result.scalars().all()

    return BookListResponse(
        total=total,
        skip=skip,
        limit=limit,
        items=books,
    )


@app.get("/catalog/books/{book_id}", response_model=BookResponse, tags=["Libros"])
async def get_book_detail(book_id: UUID, db: AsyncSession = Depends(get_db)):
    """Obtiene el detalle completo de un libro por su identificador UUID."""
    stmt = (
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.authors))
        .where(Book.id == book_id)
    )
    result = await db.execute(stmt)
    book = result.scalar_one_or_none()
    if not book:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Libro con id '{book_id}' no encontrado en el catálogo.",
        )
    return book


@app.get("/catalog/books/{book_id}/cover", tags=["Libros"])
async def get_book_cover(book_id: UUID, db: AsyncSession = Depends(get_db)):
    """Sirve mediante streaming la imagen de portada de un libro desde MinIO."""
    stmt = select(Book.cover_image_key).where(Book.id == book_id)
    result = await db.execute(stmt)
    row = result.first()
    if not row or not row[0]:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="El libro no cuenta con imagen de portada personalizada.",
        )

    cover_key = row[0]
    ext = cover_key.split(".")[-1].lower() if "." in cover_key else "jpg"
    mime_map = {
        "png": "image/png",
        "webp": "image/webp",
        "gif": "image/gif",
        "jpg": "image/jpeg",
        "jpeg": "image/jpeg",
    }
    media_type = mime_map.get(ext, "image/jpeg")
    minio_obj = storage_manager.get_object_stream(cover_key)

    def iter_cover():
        try:
            for chunk in minio_obj.stream(32 * 1024):
                yield chunk
        finally:
            minio_obj.close()
            minio_obj.release_conn()

    return StreamingResponse(
        iter_cover(),
        media_type=media_type,
        headers={"Cache-Control": "public, max-age=86400"},
    )


@app.post(
    "/catalog/books/upload",
    response_model=BookResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Libros"],
)
async def upload_book(
    title: str = Form(..., description="Título del libro o documento"),
    category_id: int = Form(..., description="ID de la categoría"),
    publication_year: int = Form(..., description="Año de publicación"),
    author_ids: Optional[str] = Form(None, description="IDs de autores separados por comas (ej. '1,2')"),
    isbn: Optional[str] = Form(None, description="Código ISBN opcional"),
    publisher: Optional[str] = Form(None, description="Editorial o institución publicadora"),
    description: Optional[str] = Form(None, description="Resumen o sinopsis del libro"),
    file: UploadFile = File(..., description="Archivo binario del libro (PDF obligatorio)"),
    cover: Optional[UploadFile] = File(None, description="Imagen de portada opcional"),
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: AsyncSession = Depends(get_db),
):
    """
    Carga administrativa de un libro con archivo PDF y portada hacia MinIO S3.
    Persiste metadatos en catalog_schema.books y genera llaves de objeto únicas.
    """
    if x_user_role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Se requiere rol ADMIN en la cabecera X-User-Role para subir libros.",
        )

    # 1. Validar categoría
    cat_result = await db.execute(select(Category).where(Category.id == category_id))
    category = cat_result.scalar_one_or_none()
    if not category:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"La categoría con ID {category_id} no existe.",
        )

    # 2. Leer contenido, validar tamaño máximo (50 MB) y firma binaria PDF (%PDF-)
    MAX_PDF_BYTES = 50 * 1024 * 1024
    pdf_content = await file.read()
    file_size = len(pdf_content)
    if file_size == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo PDF adjunto está vacío.",
        )
    if file_size > MAX_PDF_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="El archivo PDF excede el límite máximo permitido de 50 MB.",
        )
    if not pdf_content.startswith(b"%PDF-"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El archivo subido no posee una cabecera binaria PDF válida (%PDF-).",
        )

    # 3. Subir PDF a MinIO
    pdf_object_key = f"books/{uuid.uuid4()}.pdf"
    storage_manager.upload_stream(
        object_key=pdf_object_key,
        data=io.BytesIO(pdf_content),
        length=file_size,
        content_type="application/pdf",
    )

    # 4. Subir Portada si fue proporcionada
    cover_object_key = None
    if cover and cover.filename:
        cover_content = await cover.read()
        if len(cover_content) > 0:
            ext = cover.filename.split(".")[-1].lower() if "." in cover.filename else "jpg"
            cover_object_key = f"covers/{uuid.uuid4()}.{ext}"
            content_type = cover.content_type or "image/jpeg"
            storage_manager.upload_stream(
                object_key=cover_object_key,
                data=io.BytesIO(cover_content),
                length=len(cover_content),
                content_type=content_type,
            )

    # 5. Crear el registro en la base de datos
    new_book = Book(
        title=title.strip(),
        category_id=category_id,
        isbn=isbn.strip() if isbn else None,
        publication_year=publication_year,
        publisher=publisher.strip() if publisher else None,
        description=description.strip() if description else None,
        cover_image_key=cover_object_key,
        file_object_key=pdf_object_key,
        file_size_bytes=file_size,
        is_available=True,
    )
    db.add(new_book)
    await db.flush()

    # 6. Asociar autores si se proveyeron
    if author_ids:
        try:
            ids = [int(i.strip()) for i in author_ids.split(",") if i.strip()]
            for a_id in ids:
                author_check = await db.execute(select(Author).where(Author.id == a_id))
                if author_check.scalar_one_or_none():
                    await db.execute(
                        book_authors.insert().values(book_id=new_book.id, author_id=a_id)
                    )
        except ValueError:
            pass

    await db.commit()

    # Cargar con relaciones para la respuesta
    stmt = (
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.authors))
        .where(Book.id == new_book.id)
    )
    result = await db.execute(stmt)
    saved_book = result.scalar_one()

    return saved_book


# ==============================================================================
# ENDPOINTS DE COMUNICACIÓN INTER-MICROSERVICIOS (LOANS SERVICE)
# ==============================================================================

@app.patch("/catalog/books/{book_id}/availability", response_model=BookResponse, tags=["Interoperabilidad"])
async def update_book_availability(
    book_id: UUID,
    payload: BookAvailabilityUpdate,
    db: AsyncSession = Depends(get_db),
):
    """
    Actualiza la disponibilidad de un libro (llamado atómicamente por svc_loans).
    """
    stmt = (
        select(Book)
        .options(selectinload(Book.category), selectinload(Book.authors))
        .where(Book.id == book_id)
    )
    result = await db.execute(stmt)
    book = result.scalar_one_or_none()
    if not book:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Libro {book_id} no encontrado.",
        )

    book.is_available = payload.is_available
    await db.commit()
    await db.refresh(book)
    return book


@app.get("/catalog/books/{book_id}/file-info", tags=["Interoperabilidad"])
async def get_book_file_info(book_id: UUID, db: AsyncSession = Depends(get_db)):
    """
    Provee la clave de objeto en MinIO y estado de disponibilidad para el servicio de préstamos.
    """
    stmt = select(Book.id, Book.title, Book.file_object_key, Book.is_available).where(Book.id == book_id)
    result = await db.execute(stmt)
    row = result.first()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Libro no encontrado",
        )
    return {
        "id": str(row[0]),
        "title": row[1],
        "file_object_key": row[2],
        "is_available": row[3],
    }
