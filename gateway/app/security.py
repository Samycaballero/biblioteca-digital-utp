from typing import Optional, Dict, Any
import jwt
from fastapi import Request, HTTPException, status
from app.config import settings


def extract_token_from_request(request: Request) -> Optional[str]:
    """
    Extrae el token Bearer desde la cabecera Authorization o desde la cookie HttpOnly.
    """
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        return auth_header[7:].strip()

    # Soporte alternativo para cookies de sesión
    cookie_token = request.cookies.get("access_token")
    if cookie_token:
        return cookie_token.strip()

    return None


def verify_and_decode_jwt(token: str) -> Dict[str, Any]:
    """
    Valida criptográficamente la firma del token JWT en el perímetro.
    """
    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM],
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="La sesión ha expirado. Inicia sesión nuevamente.",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Firma de token JWT no válida.",
            headers={"WWW-Authenticate": "Bearer"},
        )
