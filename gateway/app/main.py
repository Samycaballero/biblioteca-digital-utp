from contextlib import asynccontextmanager
from typing import Optional
from fastapi import FastAPI, Request, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.base import BaseHTTPMiddleware

from app.config import settings
from app.security import extract_token_from_request, verify_and_decode_jwt
from app.proxy import forward_request, http_client


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """
    Inyecta obligatoriamente cabeceras de seguridad perimetral en todas las respuestas HTTP.
    Mitigación contra Clickjacking, MIME-confusion e inyección de scripts.
    """
    async def dispatch(self, request: Request, call_next):
        response = await call_next(request)
        # Cabeceras de seguridad perimetral exigidas en la especificación
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; "
            "img-src 'self' data: blob: http://localhost:8000 http://localhost:9000 http://127.0.0.1:8000 http://127.0.0.1:9000; "
            "script-src 'self' 'unsafe-inline' https://cdnjs.cloudflare.com; "
            "style-src 'self' 'unsafe-inline'; "
            "connect-src 'self' http://localhost:9000 http://localhost:8000 http://localhost:5173 http://127.0.0.1:9000 http://127.0.0.1:8000 http://127.0.0.1:5173;"
        )
        return response


@asynccontextmanager
async def lifespan(app: FastAPI):
    yield
    # Cerrar pool de conexiones al terminar
    await http_client.aclose()


app = FastAPI(
    title="API Gateway Perimetral - Biblioteca Digital UTP",
    description="Punto único de entrada, reverse proxy, verificación perimetral de JWT y CORS unificado.",
    version="1.0.0",
    lifespan=lifespan,
)

# 1. Cabeceras de Seguridad Perimetral
app.add_middleware(SecurityHeadersMiddleware)

# 2. Configuración de CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Type", "Authorization"],
)


# ==============================================================================
# SALUD DEL GATEWAY
# ==============================================================================

@app.get("/health", tags=["Salud"])
async def gateway_health():
    """Comprobación de salud perimetral del Gateway."""
    return {
        "status": "healthy",
        "service": "library_gateway",
        "version": "1.0.0",
        "routes": {
            "auth": settings.AUTH_SERVICE_URL,
            "catalog": settings.CATALOG_SERVICE_URL,
            "loans": settings.LOANS_SERVICE_URL,
        },
    }


# ==============================================================================
# ENRUTAMIENTO: SERVICIO DE AUTENTICACIÓN
# ==============================================================================

@app.api_route(
    "/api/v1/auth/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
    tags=["Autenticación (Proxy)"],
)
async def proxy_auth(path: str, request: Request):
    """
    Enrutamiento transparente hacia el microservicio de autenticación.
    """
    token = extract_token_from_request(request)
    claims = None
    if token:
        try:
            claims = verify_and_decode_jwt(token)
        except HTTPException:
            # Si la ruta es login, register o refresh, permitir paso hacia svc_auth
            if path not in ["login", "register", "refresh"]:
                raise

    target_path = f"/auth/{path}"
    return await forward_request(
        request=request,
        target_base_url=settings.AUTH_SERVICE_URL,
        target_path=target_path,
        claims=claims,
    )


# ==============================================================================
# ENRUTAMIENTO: SERVICIO DE CATÁLOGO
# ==============================================================================

@app.api_route(
    "/api/v1/catalog/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
    tags=["Catálogo (Proxy)"],
)
async def proxy_catalog(path: str, request: Request):
    """
    Enrutamiento hacia el microservicio de catálogo.
    Aplica RBAC perimetral: la carga de libros requiere rol ADMIN.
    """
    token = extract_token_from_request(request)
    claims = None
    if token:
        claims = verify_and_decode_jwt(token)

    # Bloquear acceso externo a endpoints de comunicación interna entre microservicios
    if path.endswith("/availability") or path.endswith("/file-info"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Endpoint restringido exclusivamente a la comunicación inter-microservicios en backend_net.",
        )

    # Protección RBAC de todos los endpoints de escritura en el catálogo
    if request.method in ["POST", "PUT", "DELETE", "PATCH"]:
        if not claims:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Se requiere iniciar sesión para modificar el catálogo.",
            )
        if claims.get("role") != "ADMIN":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Solo los administradores de la biblioteca pueden modificar el catálogo o subir nuevos libros.",
            )

    target_path = f"/catalog/{path}"
    return await forward_request(
        request=request,
        target_base_url=settings.CATALOG_SERVICE_URL,
        target_path=target_path,
        claims=claims,
    )


# ==============================================================================
# ENRUTAMIENTO: SERVICIO DE PRÉSTAMOS (PROTEGIDO)
# ==============================================================================

@app.api_route(
    "/api/v1/loans/{path:path}",
    methods=["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS", "HEAD"],
    tags=["Préstamos (Proxy Protegido)"],
)
async def proxy_loans(path: str, request: Request):
    """
    Enrutamiento hacia el microservicio de préstamos y tickets efímeros.
    Exige autenticación estricta: ninguna operación de préstamo es anónima.
    """
    token = extract_token_from_request(request)
    claims = None
    if token:
        claims = verify_and_decode_jwt(token)
    elif path.endswith("/stream") and (request.query_params.get("token") or request.query_params.get("ticket")):
        # Acceso a streaming documental seguro validado por ticket criptográfico efímero
        pass
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Se requiere un token de sesión para gestionar préstamos o acceder a lecturas protegidas.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Si es ruta de auditoría global, exigir ADMIN
    if path.startswith("admin/") and (not claims or claims.get("role") != "ADMIN"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Acceso restringido a administradores de la biblioteca.",
        )

    target_path = f"/loans/{path}"
    return await forward_request(
        request=request,
        target_base_url=settings.LOANS_SERVICE_URL,
        target_path=target_path,
        claims=claims,
    )
