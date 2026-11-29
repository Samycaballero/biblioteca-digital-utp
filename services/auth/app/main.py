from contextlib import asynccontextmanager
from uuid import UUID
from fastapi import FastAPI, Depends, HTTPException, status, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from app.config import settings
from app.database import get_db, engine
from app.models import Role, User
from app.schemas import (
    UserRegisterRequest,
    UserLoginRequest,
    UserResponse,
    TokenResponse,
    TokenVerifyRequest,
    TokenClaims,
)
from app.security import (
    hash_password,
    verify_password,
    create_access_token,
    decode_access_token,
    decode_token_for_refresh,
    oauth2_scheme,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Inicialización del servicio:
    Valida conexión a PostgreSQL y asegura existencia de roles base en auth_schema.
    """
    try:
        async with engine.connect() as conn:
            # Comprobación de salud básica de BD
            await conn.execute(select(1))
    except Exception as exc:
        print(f"[AUTH_SERVICE] Advertencia de conexión inicial a BD: {exc}")
    yield


app = FastAPI(
    title="Servicio de Autenticación - Biblioteca Digital UTP",
    description="Microservicio de autenticación, emisión de tokens JWT y control de acceso RBAC.",
    version="1.0.0",
    lifespan=lifespan,
)

# Configuración de CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Dependencia para obtener el usuario autenticado actual
async def get_current_user(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales de autenticación no proporcionadas",
            headers={"WWW-Authenticate": "Bearer"},
        )
    payload = decode_access_token(token)
    user_id_str = payload.get("sub")
    if not user_id_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificador de usuario ausente en el token",
        )

    try:
        user_uuid = UUID(user_id_str)
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificador de usuario inválido",
        )

    result = await db.execute(select(User).where(User.id == user_uuid))
    user = result.scalar_one_or_none()

    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario asociado al token no encontrado",
        )
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="La cuenta de usuario ha sido desactivada",
        )
    return user


# ==============================================================================
# ENDPOINTS PÚBLICOS Y DE SALUD
# ==============================================================================

@app.get("/health", tags=["Salud"])
async def health_check():
    """Endpoint de comprobación de salud para Docker y orquestadores."""
    return {
        "status": "healthy",
        "service": "svc_auth",
        "version": "1.0.0",
        "database": "auth_schema",
    }


@app.post(
    "/auth/register",
    response_model=UserResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Autenticación"],
)
async def register_user(
    payload: UserRegisterRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Registro de nuevo usuario con rol de estudiante o administrador.
    Aplica hashing seguro Bcrypt y persistencia en auth_schema.users.
    """
    # 1. Comprobar si el correo ya existe
    existing_user_result = await db.execute(
        select(User).where(User.email == payload.email)
    )
    if existing_user_result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"El correo electrónico '{payload.email}' ya se encuentra registrado.",
        )

    # 2. Asignar estrictamente el rol STUDENT en el registro público (mitigación de escalación de privilegios)
    target_role_name = "STUDENT"
    role_result = await db.execute(
        select(Role).where(Role.name == target_role_name)
    )
    role = role_result.scalar_one_or_none()
    if not role:
        # Si aún no estuviera en BD, crearlo
        role = Role(name=target_role_name, description=f"Rol de {target_role_name}")
        db.add(role)
        await db.flush()

    # 3. Crear el nuevo usuario
    hashed_pwd = hash_password(payload.password)
    new_user = User(
        email=payload.email,
        password_hash=hashed_pwd,
        first_name=payload.first_name.strip(),
        last_name=payload.last_name.strip(),
        role_id=role.id,
        is_active=True,
    )
    db.add(new_user)
    await db.commit()
    await db.refresh(new_user)

    return UserResponse(
        id=new_user.id,
        email=new_user.email,
        first_name=new_user.first_name,
        last_name=new_user.last_name,
        role=role.name,
        is_active=new_user.is_active,
        created_at=new_user.created_at,
    )


@app.post(
    "/auth/login",
    response_model=TokenResponse,
    tags=["Autenticación"],
)
async def login_user(
    credentials: UserLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Inicio de sesión: valida credenciales y emite token JWT firmado con claims y rol RBAC.
    """
    result = await db.execute(
        select(User).where(User.email == credentials.email)
    )
    user = result.scalar_one_or_none()

    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas. Verifique su correo y contraseña.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Cuenta deshabilitada. Contacte con la biblioteca UTP.",
        )

    role_name = user.role.name if user.role else "STUDENT"

    token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": role_name,
        "first_name": user.first_name,
        "last_name": user.last_name,
    }
    token = create_access_token(data=token_data)

    user_resp = UserResponse(
        id=user.id,
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        role=role_name,
        is_active=user.is_active,
        created_at=user.created_at,
    )

    return TokenResponse(
        access_token=token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_resp,
    )


# ==============================================================================
# ENDPOINTS PROTEGIDOS Y DE INTEROPERABILIDAD CON GATEWAY
# ==============================================================================

@app.get(
    "/auth/me",
    response_model=UserResponse,
    tags=["Perfil de Usuario"],
)
async def get_my_profile(
    current_user: User = Depends(get_current_user),
):
    """Obtiene el perfil del usuario autenticado actual."""
    return UserResponse(
        id=current_user.id,
        email=current_user.email,
        first_name=current_user.first_name,
        last_name=current_user.last_name,
        role=current_user.role.name if current_user.role else "STUDENT",
        is_active=current_user.is_active,
        created_at=current_user.created_at,
    )


@app.post(
    "/auth/refresh",
    response_model=TokenResponse,
    tags=["Autenticación"],
)
async def refresh_access_token(
    token: str = Depends(oauth2_scheme),
    db: AsyncSession = Depends(get_db),
):
    """
    Renueva (refresca) el token JWT de la sesión activa sin obligar al usuario a reingresar su contraseña.
    Verifica la firma criptográfica dentro de la ventana de gracia y comprueba que el usuario siga activo.
    """
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token de sesión requerido para renovar acceso.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    payload = decode_token_for_refresh(token)
    user_id_str = payload.get("sub")
    if not user_id_str:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identificador de usuario ausente en el token",
        )

    result = await db.execute(select(User).where(User.id == UUID(user_id_str)))
    user = result.scalar_one_or_none()
    if not user or not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La cuenta asociada ya no se encuentra activa.",
        )

    role_name = user.role.name if user.role else "STUDENT"
    new_token_data = {
        "sub": str(user.id),
        "email": user.email,
        "role": role_name,
        "first_name": user.first_name,
        "last_name": user.last_name,
    }
    new_token = create_access_token(data=new_token_data)

    user_resp = UserResponse(
        id=user.id,
        email=user.email,
        first_name=user.first_name,
        last_name=user.last_name,
        role=role_name,
        is_active=user.is_active,
        created_at=user.created_at,
    )

    return TokenResponse(
        access_token=new_token,
        token_type="bearer",
        expires_in=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
        user=user_resp,
    )


@app.post(
    "/auth/verify-token",
    response_model=TokenClaims,
    tags=["Gateway & Auditoría"],
)
async def verify_token_endpoint(
    payload: TokenVerifyRequest,
):
    """
    Introspección y validación de token JWT para el API Gateway.
    Valida firma criptográfica y devuelve los claims (identidad y rol RBAC).
    """
    decoded = decode_access_token(payload.token)
    return TokenClaims(
        sub=decoded["sub"],
        email=decoded["email"],
        role=decoded.get("role", "STUDENT"),
        first_name=decoded.get("first_name", ""),
        last_name=decoded.get("last_name", ""),
        exp=decoded["exp"],
    )
