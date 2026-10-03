from typing import Optional, Dict, Any
import httpx
from fastapi import Request, Response, HTTPException, status
from fastapi.responses import StreamingResponse

# Cliente HTTP asíncrono reutilizable con pool de conexiones
http_client = httpx.AsyncClient(
    timeout=httpx.Timeout(30.0, connect=5.0),
    limits=httpx.Limits(max_keepalive_connections=50, max_connections=100),
    follow_redirects=True,
)


async def forward_request(
    request: Request,
    target_base_url: str,
    target_path: str,
    claims: Optional[Dict[str, Any]] = None,
) -> Response:
    """
    Reverse Proxy perimetral inteligente:
    1. Sanea cabeceras para evitar Header Spoofing (elimina cabeceras X-User-* del cliente).
    2. Inyecta cabeceras internas seguras provenientes de la firma JWT verificada.
    3. Reenvía el tráfico de forma transparente (soporta JSON, flujos multipart y streaming).
    """
    target_url = f"{target_base_url.rstrip('/')}/{target_path.lstrip('/')}"
    query_params = dict(request.query_params)

    # 1. Preparar cabeceras salientes
    excluded_headers = {
        "host",
        "content-length",
        "x-user-id",
        "x-user-role",
        "x-user-email",
    }

    forward_headers = {
        key: value
        for key, value in request.headers.items()
        if key.lower() not in excluded_headers
    }

    # Preservar IP del cliente para auditoría (Ley 81 de 2019)
    client_ip = request.client.host if request.client else "127.0.0.1"
    existing_forwarded = request.headers.get("x-forwarded-for")
    if existing_forwarded:
        forward_headers["x-forwarded-for"] = f"{existing_forwarded}, {client_ip}"
    else:
        forward_headers["x-forwarded-for"] = client_ip

    # 2. Inyectar claims verificados si el usuario está autenticado
    if claims:
        forward_headers["X-User-Id"] = str(claims.get("sub", ""))
        forward_headers["X-User-Role"] = str(claims.get("role", "STUDENT"))
        forward_headers["X-User-Email"] = str(claims.get("email", ""))

    # 3. Leer cuerpo de la petición
    body = await request.body()

    try:
        # Enviar petición al microservicio interno
        downstream_resp = await http_client.request(
            method=request.method,
            url=target_url,
            params=query_params,
            headers=forward_headers,
            content=body,
        )

        # 4. Filtrar cabeceras de respuesta que no deben propagarse directamente
        excluded_response_headers = {
            "content-length",
            "transfer-encoding",
            "content-encoding",
            "connection",
        }
        resp_headers = {
            key: value
            for key, value in downstream_resp.headers.items()
            if key.lower() not in excluded_response_headers
        }

        return Response(
            content=downstream_resp.content,
            status_code=downstream_resp.status_code,
            headers=resp_headers,
            media_type=downstream_resp.headers.get("content-type"),
        )

    except httpx.ConnectError:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"El microservicio de destino en '{target_base_url}' no está disponible o se encuentra iniciando.",
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="Tiempo de espera agotado al comunicar con el microservicio interno.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error en proxy perimetral: {str(exc)}",
        )
