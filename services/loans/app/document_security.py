import time
import json
import base64
import hmac
import hashlib
from minio import Minio
from fastapi import HTTPException, status
from app.config import settings

# Cliente interno de MinIO (conectado a través de la red interna Docker)
endpoint_clean = settings.MINIO_ENDPOINT.replace("http://", "").replace("https://", "")
minio_client = Minio(
    endpoint=endpoint_clean,
    access_key=settings.MINIO_ROOT_USER,
    secret_key=settings.MINIO_ROOT_PASSWORD,
    secure=False,
)


def sign_ephemeral_token(loan_id: str, file_object_key: str, expires_seconds: int = 60) -> str:
    """
    Firma un token efímero HMAC-SHA256 con validez estricta de 60 segundos.
    Cumplimiento: Ley 15 de 1994 (Derecho de Autor - República de Panamá).
    """
    exp = int(time.time()) + expires_seconds
    payload = {
        "loan_id": loan_id,
        "file_key": file_object_key,
        "exp": exp,
    }
    json_bytes = json.dumps(payload, separators=(",", ":")).encode("utf-8")
    data_b64 = base64.urlsafe_b64encode(json_bytes).decode("utf-8").rstrip("=")
    
    signature = hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        data_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    
    return f"{data_b64}.{signature}"


def verify_ephemeral_token(token: str) -> dict:
    """
    Verifica criptográficamente la integridad y vigencia del ticket efímero.
    """
    parts = token.split(".")
    if len(parts) != 2:
        raise ValueError("Estructura de ticket criptográfico inválida.")
    
    data_b64, signature = parts
    expected_sig = hmac.new(
        settings.JWT_SECRET_KEY.encode("utf-8"),
        data_b64.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()

    if not hmac.compare_digest(signature, expected_sig):
        raise ValueError("Firma digital del ticket no coincide o ha sido adulterada.")
    
    # Restaurar padding base64 si es necesario
    padding = "=" * (-len(data_b64) % 4)
    raw_json = base64.urlsafe_b64decode((data_b64 + padding).encode("utf-8")).decode("utf-8")
    data = json.loads(raw_json)

    if time.time() > data.get("exp", 0):
        raise ValueError("El ticket efímero de lectura ha expirado (vigencia de 60s excedida).")
    
    return data


def issue_ephemeral_read_ticket(loan_id: str, file_object_key: str, expires_seconds: int = 60) -> str:
    """
    Genera el enlace del ticket efímero enrutado a través del API Gateway.
    El cliente frontend (React + PDF.js) llamará a este endpoint seguro para streaming.
    """
    token = sign_ephemeral_token(loan_id, file_object_key, expires_seconds)
    return f"{settings.API_GATEWAY_URL}/loans/{loan_id}/stream?token={token}"


def get_document_stream(file_object_key: str):
    """
    Obtiene el flujo de bytes del archivo PDF directamente desde el bucket de MinIO.
    """
    try:
        return minio_client.get_object(
            bucket_name=settings.MINIO_BUCKET_NAME,
            object_name=file_object_key,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Error obteniendo documento seguro desde almacenamiento S3: {str(exc)}",
        )
