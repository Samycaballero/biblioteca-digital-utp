from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone
from typing import Optional, List
from uuid import UUID

import httpx
from fastapi import (
    FastAPI,
    Depends,
    HTTPException,
    status,
    Header,
    Request,
)
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_

from app.config import settings
from app.database import get_db, engine
from app.models import Loan
from app.schemas import (
    LoanRequest,
    LoanResponse,
    EphemeralTicketResponse,
    LoanReturnResponse,
)
from app.document_security import (
    issue_ephemeral_read_ticket,
    verify_ephemeral_token,
    get_document_stream,
)


# Cliente HTTP asíncrono compartido con pool de conexiones hacia catalog_service
http_client = httpx.AsyncClient(timeout=5.0)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Inicialización del microservicio de préstamos y verificación de BD."""
    try:
        async with engine.connect() as conn:
            await conn.execute(select(1))
    except Exception as exc:
        print(f"[LOANS_SERVICE] Advertencia de conexión a BD: {exc}")
    yield
    await http_client.aclose()


app = FastAPI(
    title="Servicio de Préstamos y Acceso Criptográfico - Biblioteca Digital UTP",
    description="Microservicio de préstamos de libros, auditoría de accesos (Ley 81) y tickets efímeros (Ley 15).",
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


# Helper para llamadas inter-servicio hacia catalog_service
async def fetch_book_info(book_id: UUID) -> dict:
    try:
        url = f"{settings.CATALOG_SERVICE_URL}/catalog/books/{book_id}/file-info"
        resp = await http_client.get(url)
        if resp.status_code == 404:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"El libro solicitado '{book_id}' no existe en el catálogo.",
            )
        resp.raise_for_status()
        return resp.json()
    except httpx.RequestError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Error comunicando con servicio de catálogo: {str(exc)}",
        )


async def set_book_availability(book_id: UUID, is_available: bool) -> None:
    try:
        url = f"{settings.CATALOG_SERVICE_URL}/catalog/books/{book_id}/availability"
        resp = await http_client.patch(url, json={"is_available": is_available})
        resp.raise_for_status()
    except Exception as exc:
        print(f"[LOANS_SERVICE] Advertencia actualizando disponibilidad del libro {book_id}: {exc}")


def get_client_ip(request: Request) -> str:
    """Extrae la IP del cliente (con soporte para proxies X-Forwarded-For)."""
    forwarded = request.headers.get("X-Forwarded-For")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "127.0.0.1"


# ==============================================================================
# ENDPOINT DE SALUD
# ==============================================================================

@app.get("/health", tags=["Salud"])
async def health_check():
    return {
        "status": "healthy",
        "service": "svc_loans",
        "version": "1.0.0",
        "schema": "loans_schema",
    }


# ==============================================================================
# GESTIÓN DE PRÉSTAMOS
# ==============================================================================

@app.post(
    "/loans/request",
    response_model=LoanResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Préstamos"],
)
async def request_book_loan(
    payload: LoanRequest,
    request: Request,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db),
):
    """
    Solicitud de préstamo de un libro digital (licencia multiusuario).
    - Valida que el libro esté habilitado en catalog_service (is_available=True).
    - Comprueba que el mismo estudiante no tenga ya un préstamo activo sobre el mismo libro.
    - Registra auditoría conforme a Ley 81 de 2019 (IP y User-Agent).
    - Mantiene el libro habilitado en el catálogo para préstamos concurrentes de otros estudiantes.
    """
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificador de usuario no proporcionado en cabecera X-User-Id",
        )
    user_uuid = UUID(x_user_id)

    # 1. Comprobar préstamo activo previo del mismo estudiante
    existing_loan_stmt = select(Loan).where(
        and_(
            Loan.user_id == user_uuid,
            Loan.book_id == payload.book_id,
            Loan.status == "ACTIVE",
        )
    )
    existing_result = await db.execute(existing_loan_stmt)
    if existing_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ya cuentas con un préstamo activo para este libro. Puedes acceder desde 'Mis Préstamos'.",
        )

    # 2. Consultar catálogo para verificar habilitación de la obra y clave de objeto
    book_info = await fetch_book_info(payload.book_id)
    if not book_info.get("is_available", False):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="El libro seleccionado no se encuentra habilitado para préstamo en el catálogo.",
        )

    # 3. Datos de auditoría técnica (Ley 81 de 2019)
    ip_addr = get_client_ip(request)
    u_agent = request.headers.get("User-Agent", "Desconocido")[:255]

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    expiration = now + timedelta(days=settings.LOAN_DEFAULT_DAYS)

    # 4. Crear préstamo en loans_schema.loans (acceso concurrente multiusuario)
    loan = Loan(
        user_id=user_uuid,
        book_id=payload.book_id,
        loan_date=now,
        expiration_date=expiration,
        status="ACTIVE",
        ip_address=ip_addr,
        user_agent=u_agent,
    )
    db.add(loan)
    await db.commit()
    await db.refresh(loan)

    return LoanResponse(
        id=loan.id,
        user_id=loan.user_id,
        book_id=loan.book_id,
        loan_date=loan.loan_date,
        expiration_date=loan.expiration_date,
        status=loan.status,
        ip_address=loan.ip_address,
        book_title=book_info.get("title"),
    )


@app.get(
    "/loans/my-loans",
    response_model=List[LoanResponse],
    tags=["Préstamos"],
)
async def list_my_loans(
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db),
):
    """
    Retorna la lista de préstamos del estudiante autenticado.
    Actualiza automáticamente préstamos vencidos a estado 'EXPIRED'.
    """
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cabecera X-User-Id requerida",
        )
    user_uuid = UUID(x_user_id)

    stmt = select(Loan).where(Loan.user_id == user_uuid).order_by(Loan.loan_date.desc())
    result = await db.execute(stmt)
    loans = result.scalars().all()

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    updated_any = False

    loan_responses = []
    for l in loans:
        # Validación de vencimiento
        if l.status == "ACTIVE" and l.expiration_date < now:
            l.status = "EXPIRED"
            updated_any = True
            # Liberar disponibilidad en catálogo
            await set_book_availability(l.book_id, is_available=True)

        loan_responses.append(
            LoanResponse(
                id=l.id,
                user_id=l.user_id,
                book_id=l.book_id,
                loan_date=l.loan_date,
                expiration_date=l.expiration_date,
                status=l.status,
                ip_address=l.ip_address,
            )
        )

    if updated_any:
        await db.commit()

    return loan_responses


# ==============================================================================
# EMISIÓN DE TICKET EFÍMERO DE LECTURA (LEY 15 DE 1994)
# ==============================================================================

@app.get(
    "/loans/{loan_id}/ticket",
    response_model=EphemeralTicketResponse,
    tags=["Seguridad Documental"],
)
async def get_ephemeral_read_ticket(
    loan_id: UUID,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db),
):
    """
    Emisión de Ticket Criptográfico Efímero de Lectura.
    
    Requisitos indispensables:
    1. El préstamo debe existir y pertenecer al usuario solicitante.
    2. El estado debe ser 'ACTIVE'.
    3. La fecha actual debe ser anterior a 'expiration_date'.
    
    Genera un enlace pre-firmado temporal de 60 segundos con MinIO para que el
    visor protegido en React dibuje las páginas en Canvas sin exponer el binario.
    """
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cabecera X-User-Id requerida",
        )
    user_uuid = UUID(x_user_id)

    stmt = select(Loan).where(and_(Loan.id == loan_id, Loan.user_id == user_uuid))
    result = await db.execute(stmt)
    loan = result.scalar_one_or_none()

    if not loan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Préstamo no encontrado o no pertenece al usuario solicitante.",
        )

    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if loan.status != "ACTIVE" or loan.expiration_date < now:
        if loan.status == "ACTIVE":
            loan.status = "EXPIRED"
            await db.commit()
            await set_book_availability(loan.book_id, is_available=True)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El préstamo ya no se encuentra activo o ha expirado. Renueva el préstamo para continuar.",
        )

    # Obtener la llave del archivo desde el catálogo
    book_info = await fetch_book_info(loan.book_id)
    file_object_key = book_info.get("file_object_key")
    if not file_object_key:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="El registro documental carece de clave de almacenamiento en MinIO.",
        )

    # Generar ticket criptográfico efímero de 60 segundos (Ley 15 de 1994)
    presigned_url = issue_ephemeral_read_ticket(
        loan_id=str(loan.id),
        file_object_key=file_object_key,
        expires_seconds=settings.EPHEMERAL_TICKET_EXPIRATION_SECONDS,
    )

    return EphemeralTicketResponse(
        ticket_url=presigned_url,
        expires_in_seconds=settings.EPHEMERAL_TICKET_EXPIRATION_SECONDS,
        loan_id=loan.id,
        book_id=loan.book_id,
        book_title=book_info.get("title"),
        expiration_date=loan.expiration_date,
    )


@app.get(
    "/loans/{loan_id}/stream",
    tags=["Seguridad Documental"],
)
async def stream_loan_document(
    loan_id: UUID,
    token: str,
    db: AsyncSession = Depends(get_db),
):
    """
    Transmite el documento PDF mediante streaming seguro a través de la memoria.
    Valida:
    1. Firma criptográfica HMAC-SHA256 del ticket efímero (60 segundos).
    2. Estado 'ACTIVE' del préstamo en la base de datos.
    """
    try:
        token_data = verify_ephemeral_token(token)
    except ValueError as err:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=str(err),
        )

    if token_data.get("loan_id") != str(loan_id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El ticket criptográfico no corresponde a este préstamo.",
        )

    stmt = select(Loan).where(Loan.id == loan_id)
    result = await db.execute(stmt)
    loan = result.scalar_one_or_none()
    if not loan or loan.status != "ACTIVE":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="El préstamo ya no se encuentra activo o ha expirado.",
        )

    file_object_key = token_data.get("file_key")
    minio_obj = get_document_stream(file_object_key)

    def iterfile():
        try:
            for chunk in minio_obj.stream(32 * 1024):
                yield chunk
        finally:
            minio_obj.close()
            minio_obj.release_conn()

    return StreamingResponse(
        iterfile(),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'inline; filename="documento_protegido.pdf"',
            "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
            "Pragma": "no-cache",
            "X-Content-Type-Options": "nosniff",
        },
    )


# ==============================================================================
# DEVOLUCIÓN DE LIBROS
# ==============================================================================

@app.post(
    "/loans/{loan_id}/return",
    response_model=LoanReturnResponse,
    tags=["Préstamos"],
)
async def return_book_loan(
    loan_id: UUID,
    x_user_id: Optional[str] = Header(None, alias="X-User-Id"),
    db: AsyncSession = Depends(get_db),
):
    """
    Devolución de un libro prestado.
    Actualiza el estado a 'RETURNED' y libera el libro en el catálogo.
    """
    if not x_user_id:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cabecera X-User-Id requerida",
        )
    user_uuid = UUID(x_user_id)

    stmt = select(Loan).where(and_(Loan.id == loan_id, Loan.user_id == user_uuid))
    result = await db.execute(stmt)
    loan = result.scalar_one_or_none()

    if not loan:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Préstamo no encontrado.",
        )

    if loan.status != "ACTIVE":
        return LoanReturnResponse(
            id=loan.id,
            status=loan.status,
            message=f"El préstamo ya se encontraba en estado '{loan.status}'.",
        )

    loan.status = "RETURNED"
    await db.commit()

    # Liberar disponibilidad en el catálogo
    await set_book_availability(loan.book_id, is_available=True)

    return LoanReturnResponse(
        id=loan.id,
        status="RETURNED",
        message="Libro devuelto satisfactoriamente al catálogo de la biblioteca UTP.",
    )


# ==============================================================================
# AUDITORÍA GLOBAL ADMINISTRATIVA (SOLO ADMIN)
# ==============================================================================

@app.get(
    "/loans/admin/audit-log",
    response_model=List[LoanResponse],
    tags=["Auditoría y Cumplimiento Legal"],
)
async def get_all_loans_audit_log(
    x_user_role: Optional[str] = Header(None, alias="X-User-Role"),
    db: AsyncSession = Depends(get_db),
):
    """
    Registro consolidado de auditoría de préstamos para el Administrador.
    Permite verificar IPs, agentes de usuario y fechas conforme a la Ley 81 de 2019.
    """
    if x_user_role != "ADMIN":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso restringido a administradores de la biblioteca.",
        )

    stmt = select(Loan).order_by(Loan.loan_date.desc()).limit(100)
    result = await db.execute(stmt)
    loans = result.scalars().all()
    return loans
