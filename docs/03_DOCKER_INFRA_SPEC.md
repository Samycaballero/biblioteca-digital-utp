# 03_DOCKER_INFRA_SPEC.md — Aprovisionamiento e Infraestructura Contenerizada

## 1. Decisiones de Despliegue: Contenedorización Completa
Para asegurar paridad absoluta entre entornos locales, servidores de staging y pruebas automatizadas en GitHub Actions, la totalidad de la arquitectura se orquesta dentro de Docker, incluyendo la base de datos PostgreSQL 17.2, MinIO, Redis, los microservicios FastAPI, el Gateway y el Frontend con Bun.

Para coexistir armónicamente con servicios locales (como un PostgreSQL local corriendo en el puerto 5432 de Windows), el puerto expuesto del contenedor de PostgreSQL se mapea a `5433:5432`. El frontend se ejecuta sobre la imagen oficial ultraligera `oven/bun:1.2.4-alpine`.

## 2. Redes y Persistencia
* `data_net` (internal: true): Red aislada para persistencia (Postgres, MinIO, Redis).
* `backend_net`: Comunicación interna entre Gateway, Microservicios y servicios auxiliares.
* `frontend_net`: Exposición al cliente web y Gateway.

## 3. Contenedores del Ecosistema
1. `library_postgres` (PostgreSQL 17.2 Alpine)
2. `library_minio` (MinIO Object Storage S3 pgsty/minio:RELEASE.2026-08-04T00-00-00Z)
3. `library_minio_init` (Inicializador automático del bucket privado)
4. `library_redis` (Redis 7.2.6 Alpine)
5. `svc_auth` (FastAPI + AsyncPG, Python 3.12.8)
6. `svc_catalog` (FastAPI + AsyncPG + MinIO SDK, Python 3.12.8)
7. `svc_loans` (FastAPI + AsyncPG + MinIO SDK, Python 3.12.8)
8. `library_gateway` (FastAPI Proxy + Seguridad perimetral, Python 3.12.8)
9. `library_frontend` (Bun 1.2.4 + Vite + React 18/19 + Tailwind)
