# Sistema de Biblioteca Digital Distribuida — Universidad Tecnológica de Panamá (UTP)

Plataforma de biblioteca digital distribuida desarrollada como proyecto de tesis de grado. Implementa una arquitectura desacoplada de microservicios, aislamiento de datos por esquema (*Database per Service*), seguridad documental criptográfica efímera y renderizado en lienzo HTML5 Canvas para mitigar la descarga persistente de obras protegidas.

---

## 🏛️ Marco Legal y Normativo (República de Panamá)

* **Ley 15 del 8 de agosto de 1994 (Derechos de Autor):** Implementación de **Medidas Tecnológicas de Protección (MTP)**. Los libros no se exponen como URLs estáticas de descarga ni se incrustan en etiquetas `<iframe>` nativas; se entregan mediante enlaces pre-firmados (*Presigned URLs*) con expiración estricta de **60 segundos** generados con el algoritmo HMAC-SHA256, renderizándose exclusivamente sobre `<canvas>` con controles de descarga e impresión bloqueados.
* **Ley 81 del 26 de marzo de 2019 (Protección de Datos Personales):**
  * Hashing unidireccional de contraseñas mediante **Bcrypt** con factor de costo 12.
  * Trazabilidad técnica y auditoría perimétrica registrando la **dirección IP** y **User-Agent** de cada préstamo para prevención de incidentes y control de accesos simultáneos.
  * Autenticación sin estado (*Stateless*) basada en tokens **JWT (HS256)** con Control de Acceso Basado en Roles (**RBAC**).

---

## ⚙️ Pila Tecnológica

| Componente | Tecnología | Versión | Propósito |
| :--- | :--- | :--- | :--- |
| **Backend Framework** | FastAPI | 0.111+ | Microservicios REST de alto rendimiento |
| **Servidor ASGI** | Uvicorn | 0.30+ | Servidor asíncrono no bloqueante |
| **ORM Asíncrono** | SQLAlchemy | 2.0+ | Mapeo objeto-relacional asíncrono |
| **Driver BD** | AsyncPG | 0.29+ | Conector PostgreSQL de alta concurrencia |
| **Base de Datos** | PostgreSQL | 17.2 (Alpine) | Esquemas aislados (`auth`, `catalog`, `loans`) |
| **Almacenamiento S3** | MinIO (pgsty) | RELEASE.2026-08-04 | Servidor de objetos para PDFs y portadas |
| **Caché y Sesiones** | Redis | 7.2.6 (Alpine) | Almacén en memoria |
| **Frontend Runtime** | Bun | 1.2.4 (Alpine) | Gestor de paquetes y ejecutor ultrarrápido |
| **Frontend SPA** | React + Vite + TypeScript | 18/19 | Interfaz de usuario reactiva |
| **Diseño y Componentes** | Tailwind CSS + Watermelon UI | Stable | Sistema de diseño institucional UTP |
| **Visor Documental** | PDF.js (`pdfjs-dist`) | 4.x/6.x | Renderizado seguro sobre `<canvas>` |

---

## 🏗️ Arquitectura de Microservicios

```
                                [ Cliente Web (React + Bun :5173) ]
                                                │
                                                ▼  (Puerto Público :8000)
┌─────────────────────────────────────────────────────────────────────────────────────────────┐
│                                   API GATEWAY PERIMETRAL                                    │
│   • Proxy Reverso con HTTPX                                                                 │
│   • Verificación de JWT y Saneamiento de Cabeceras (Anti-Spoofing: X-User-Id / X-User-Role)  │
│   • Cabeceras de Seguridad Web (CSP, X-Frame-Options: DENY, nosniff, Referrer-Policy)       │
└───────────────────────┬───────────────────────┬───────────────────────┬─────────────────────┘
                        │                       │                       │
      ┌─────────────────┴──────────┐   ┌────────┴──────────┐   ┌────────┴──────────┐
      ▼                            ▼   ▼                   ▼   ▼                   ▼
┌──────────────┐                 ┌──────────────┐            ┌──────────────┐
│  svc_auth    │                 │ svc_catalog  │◄───────────┤  svc_loans   │
│ (Puerto 8001)│                 │ (Puerto 8002)│ Disponib.  │ (Puerto 8003)│
└──────┬───────┘                 └──────┬───────┘            └──────┬───────┘
       │                                │                           │
       │                                ├──────────────┐            │
       ▼                                ▼              ▼            ▼
┌────────────────────────────────────────────────────────┐   ┌─────────────────────────┐
│               PostgreSQL 18 (biblioteca_db)            │   │        MinIO S3         │
│  • auth_schema     • catalog_schema    • loans_schema  │   │  (Bucket Documental     │
└────────────────────────────────────────────────────────┘   │   Privado y Enlaces 60s)│
                                                             └─────────────────────────┘
```

---

## 🚀 Puesta en Marcha Rápida con Docker Compose

1. **Asegúrate de que Docker Desktop esté abierto y ejecutándose en tu equipo.**
2. **Levanta la totalidad del ecosistema con un solo comando:**
   ```bash
   docker compose up --build -d
   ```
3. **Poblar el sistema con usuarios y libros de demostración:**
   ```bash
   python scripts/seed_demo_data.py
   ```
4. **Acceder a los servicios:**
   * **Frontend Web:** [http://localhost:5173](http://localhost:5173)
   * **API Gateway (Swagger / OpenAPI):** [http://localhost:8000/docs](http://localhost:8000/docs)
   * **Consola de Almacenamiento MinIO:** [http://localhost:9001](http://localhost:9001) (`minioadmin` / `minioadmin`)

---

## 🔑 Credenciales de Prueba

| Rol | Correo Electrónico | Contraseña | Permisos |
| :--- | :--- | :--- | :--- |
| **Administrador** | `admin@utp.ac.pa` | `admin123` | Carga de libros en MinIO, auditoría de préstamos |
| **Estudiante** | `estudiante@utp.ac.pa` | `estudiante123` | Búsqueda en catálogo, solicitud y lectura en visor |
