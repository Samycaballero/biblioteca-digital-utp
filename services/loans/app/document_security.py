from datetime import timedelta
from minio import Minio
from fastapi import HTTPException, status
from app.config import settings

# Inicialización del cliente oficial de MinIO S3
endpoint_clean = settings.MINIO_ENDPOINT.replace("http://", "").replace("https://", "")
minio_client = Minio(
    endpoint=endpoint_clean,
    access_key=settings.MINIO_ROOT_USER,
    secret_key=settings.MINIO_ROOT_PASSWORD,
    secure=False,
)


def issue_ephemeral_read_ticket(file_object_key: str, expires_seconds: int = 60) -> str:
    """
    Genera una Presigned URL temporal firmada con HMAC-SHA256 con expiración estricta de 60 segundos.
    
    Cumplimiento Normativo:
    - Ley 15 de 1994 (Derecho de Autor - Panamá): Mitiga la descarga persistente y no autorizada.
    - El enlace solo permite la lectura en memoria durante el tiempo acotado por el ticket.
    """
    try:
        presigned_url = minio_client.presigned_get_object(
            bucket_name=settings.MINIO_BUCKET_NAME,
            object_name=file_object_key,
            expires=timedelta(seconds=expires_seconds),
        )

        # Si la petición proviene de fuera del entorno de red de Docker (ej. navegador del usuario en localhost)
        # reescribimos el hostname interno para que el navegador resuelva http://localhost:9000
        if "minio:9000" in presigned_url and settings.MINIO_EXTERNAL_ENDPOINT:
            presigned_url = presigned_url.replace("http://minio:9000", settings.MINIO_EXTERNAL_ENDPOINT)

        return presigned_url
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo en la resolución de firma criptográfica documental: {str(exc)}"
        )
