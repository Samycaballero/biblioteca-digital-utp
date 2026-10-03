import os
from datetime import timedelta
from minio import Minio
from minio.error import S3Error
from fastapi import HTTPException, status
from app.config import settings
import io


class MinIOStorageManager:
    """
    Gestor de interacción con el almacenamiento de objetos MinIO S3.
    Maneja persistencia de archivos PDF de libros y portadas de forma privada.
    """
    def __init__(self):
        # En MinIO endpoint debe ser host:port sin http://
        endpoint_clean = settings.MINIO_ENDPOINT.replace("http://", "").replace("https://", "")
        self.client = Minio(
            endpoint=endpoint_clean,
            access_key=settings.MINIO_ROOT_USER,
            secret_key=settings.MINIO_ROOT_PASSWORD,
            secure=False,
        )
        self.bucket_name = settings.MINIO_BUCKET_NAME

    def ensure_bucket_exists(self):
        """Verifica o inicializa el bucket privado de documentos."""
        try:
            if not self.client.bucket_exists(self.bucket_name):
                self.client.make_bucket(self.bucket_name)
                print(f"[CATALOG_STORAGE] Bucket '{self.bucket_name}' creado con éxito.")
        except S3Error as err:
            print(f"[CATALOG_STORAGE] Advertencia al verificar bucket MinIO: {err}")
        except Exception as exc:
            print(f"[CATALOG_STORAGE] MinIO no disponible aún en inicio: {exc}")

    def upload_stream(
        self,
        object_key: str,
        data: io.BytesIO,
        length: int,
        content_type: str = "application/octet-stream",
    ) -> str:
        """
        Sube un flujo binario hacia MinIO.
        """
        try:
            self.client.put_object(
                bucket_name=self.bucket_name,
                object_name=object_key,
                data=data,
                length=length,
                content_type=content_type,
            )
            return object_key
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Fallo al almacenar objeto en MinIO: {str(exc)}",
            )

    def delete_object(self, object_key: str):
        """Elimina un objeto del bucket privado."""
        try:
            self.client.remove_object(self.bucket_name, object_key)
        except Exception as exc:
            print(f"[CATALOG_STORAGE] Error eliminando objeto {object_key}: {exc}")

    def get_presigned_url(self, object_key: str, expires_seconds: int = 60) -> str:
        """
        Genera una Presigned URL temporal firmada criptográficamente con HMAC-SHA256.
        """
        try:
            url = self.client.presigned_get_object(
                bucket_name=self.bucket_name,
                object_name=object_key,
                expires=timedelta(seconds=expires_seconds),
            )
            # Si se accede desde fuera del contenedor Docker, reemplazar host interno si es necesario
            if "minio:9000" in url and settings.MINIO_EXTERNAL_ENDPOINT:
                url = url.replace("http://minio:9000", settings.MINIO_EXTERNAL_ENDPOINT)
            return url
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Fallo en la resolución de firma criptográfica documental: {str(exc)}",
            )


storage_manager = MinIOStorageManager()
