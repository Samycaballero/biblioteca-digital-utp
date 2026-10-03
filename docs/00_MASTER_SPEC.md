# 00_MASTER_SPEC.md — Plan Maestro de Arquitectura y Desarrollo

## 1. Visión General del Proyecto
Plataforma de Biblioteca Digital Distribuida desarrollada para la Universidad Tecnológica de Panamá (UTP). El sistema solventa las limitaciones de concurrencia y seguridad documental de arquitecturas monolíticas tradicionales mediante una topología desacoplada de microservicios con el patrón **Database per Service** implementado mediante esquemas dedicados en PostgreSQL 18.

## 2. Pila Tecnológica Homologada
* **Backend Runtime:** Python 3.12+
* **Framework de Microservicios:** FastAPI 0.111+ sobre servidor ASGI Uvicorn
* **Motor de Base de Datos:** PostgreSQL 17.2
* **Almacenamiento de Objetos:** MinIO (Compatible con API AWS S3)
* **Gestor de Caché y Sesión:** Redis 7.2+
* **Frontend Runtime & Package Manager:** Bun v1.2+
* **Frontend Framework:** React 18+ empaquetado con Vite, TypeScript, Tailwind CSS y componentes de Watermelon UI / shadcn
* **Orquestación Local:** Docker Engine v26+ y Docker Compose v2.27+
* **Integración y Despliegue Continuo:** GitHub Actions

## 3. Topología de Datos Preconfigurada
La base de datos relacional se titula `biblioteca_db` sobre el motor PostgreSQL 17.2. Mantiene tres esquemas aislados sin claves foráneas físicas entre ellos para preservar la autonomía de los microservicios:

```sql
-- Estructura de esquemas y tablas activas
auth_schema.roles (id SERIAL PK, name VARCHAR(50) UNIQUE, description VARCHAR(255))
auth_schema.users (id UUID PK, role_id INT FK, email VARCHAR(150) UNIQUE, password_hash VARCHAR(255), first_name VARCHAR(100), last_name VARCHAR(100), is_active BOOLEAN, created_at TIMESTAMP, updated_at TIMESTAMP)

catalog_schema.categories (id SERIAL PK, name VARCHAR(100) UNIQUE, description TEXT)
catalog_schema.authors (id SERIAL PK, full_name VARCHAR(200), biography TEXT)
catalog_schema.books (id UUID PK, category_id INT FK, title VARCHAR(255), isbn VARCHAR(20) UNIQUE, publication_year INT, publisher VARCHAR(150), description TEXT, cover_image_key VARCHAR(255), file_object_key VARCHAR(255) UNIQUE, file_size_bytes BIGINT, is_available BOOLEAN, created_at TIMESTAMP)
catalog_schema.book_authors (book_id UUID FK, author_id INT FK, PRIMARY KEY (book_id, author_id))

loans_schema.loans (id UUID PK, user_id UUID, book_id UUID, loan_date TIMESTAMP, expiration_date TIMESTAMP, status VARCHAR(20), ip_address VARCHAR(45), user_agent VARCHAR(255))
```

## 4. Estructura de Directorios del Repositorio
```text
sistema-biblioteca-digital/
├── .github/
│   └── workflows/
│       └── ci-cd.yml
├── docs/
│   ├── 00_MASTER_SPEC.md
│   ├── 01_FRONTEND_UI_SPEC.md
│   ├── 02_BACKEND_SECURITY_SPEC.md
│   └── 03_DOCKER_INFRA_SPEC.md
├── docker-compose.yml
├── .env.example
├── init-scripts/
│   └── init.sql
├── gateway/
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       └── main.py
├── services/
│   ├── auth/
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── app/
│   ├── catalog/
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── app/
│   └── loans/
│       ├── Dockerfile
│       ├── requirements.txt
│       └── app/
└── frontend/
    ├── Dockerfile
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    └── src/
        ├── components/
        ├── pages/
        └── services/
```

## 5. Fases de Ejecución Paso a Paso
1. **Fase 1 (Aprovisionamiento Docker):** Levantar servicios auxiliares y validar persistencia según `03_DOCKER_INFRA_SPEC.md`.
2. **Fase 2 (Auth Service):** Implementar modelos SQLAlchemy mapeados a `auth_schema`, hashing con Passlib/Bcrypt y generación de tokens JWT.
3. **Fase 3 (Catalog Service):** Modelar `catalog_schema`, endpoints de búsqueda y subida multipart hacia MinIO vía SDK de Python.
4. **Fase 4 (Loans Service):** Modelar `loans_schema`, transacciones atómicas de préstamo y emisión del ticket efímero de acceso.
5. **Fase 5 (API Gateway):** Configurar reverse proxy centralizado con reescritura de cabeceras (`X-User-Id`, `X-User-Role`) y CORS perimetral.
6. **Fase 6 (Frontend UI):** Construcción del cliente web según `01_FRONTEND_UI_SPEC.md` utilizando Bun y Watermelon UI.
7. **Fase 7 (CI/CD):** Creación del flujo de trabajo automatizado en GitHub Actions.
