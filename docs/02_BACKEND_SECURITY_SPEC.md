# 02_BACKEND_SECURITY_SPEC.md — Políticas de Seguridad y Cumplimiento Legal

## 1. Marco Jurídico Aplicado (Panamá)

### Ley 81 del 26 de marzo de 2019 (Protección de Datos Personales)
* **Principio de Confidencialidad y Finalidad:** Los registros de usuario (`auth_schema.users`) deben disociar identificadores directos de los registros de consulta. El hash de contraseñas se implementa con Bcrypt (cost factor = 12).
* **Minimización de Datos:** Los registros de auditoría de préstamos (`loans_schema.loans`) guardan la dirección IP y User-Agent únicamente para control de incidentes y prevención de sesiones simultáneas no autorizadas, purgándose periódicamente.

### Ley 15 del 8 de agosto de 1994 (Derecho de Autor)
* **Medidas Tecnológicas de Protección:** Está estrictamente prohibido exponer endpoints REST que transmitan el binario del libro de forma estática o pública.
* **Control de Distribución:** El acceso a los recursos digitales se restringe a un tiempo de lectura acotado mediante mecanismos criptográficos efímeros, garantizando que el usuario solo conserve el derecho de lectura durante la vigencia de su préstamo.

## 2. Implementación de URLs Pre-firmadas Efímeras
El microservicio de préstamos interactúa con el SDK de MinIO para emitir enlaces protegidos con firma HMAC-SHA256 con expiración estricta de 60 segundos.

```python
# services/loans/app/services/document_security.py
from datetime import timedelta
from minio import Minio
from fastapi import HTTPException, status
import os

minio_client = Minio(
    endpoint=os.getenv("MINIO_ENDPOINT", "minio:9000"),
    access_key=os.getenv("MINIO_ROOT_USER", "minioadmin"),
    secret_key=os.getenv("MINIO_ROOT_PASSWORD", "minioadmin"),
    secure=False
)

def issue_ephemeral_read_ticket(bucket_name: str, file_object_key: str) -> str:
    """
    Genera una Presigned URL válida por 60 segundos.
    Cumple con el requerimiento de mitigación de descarga persistente.
    """
    try:
        presigned_url = minio_client.presigned_get_object(
            bucket_name=bucket_name,
            object_name=file_object_key,
            expires=timedelta(seconds=60)
        )
        return presigned_url
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Fallo en la resolución de firma criptográfica documental: {str(exc)}"
        )
```

## 3. Matriz de Autorización y Control de Acceso (RBAC)
Los tokens JWT emitidos por el servicio de autenticación portan el rol del usuario codificado en su carga útil:

| Rol | Catálogo (Lectura) | Catálogo (Creación/Edición) | Préstamos (Solicitud) | Auditoría de Préstamos |
| --- | --- | --- | --- | --- |
| **ANONYMOUS** | Sí (Público) | No | No | No |
| **STUDENT** | Sí | No | Sí (Recurso propio) | No |
| **ADMIN** | Sí | Sí | Sí | Sí (Global) |

## 4. Cabeceras de Seguridad Perimetral
El API Gateway inyecta de forma obligatoria las siguientes cabeceras HTTP en todas las respuestas hacia el cliente web:
* `Content-Security-Policy`: `default-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://localhost:9000 http://localhost:8000;`
* `X-Frame-Options`: `DENY` (Mitigación total contra Clickjacking)
* `X-Content-Type-Options`: `nosniff`
* `Referrer-Policy`: `strict-origin-when-cross-origin`
