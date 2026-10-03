A continuación tienes el paquete documental completo organizado en cuatro archivos Markdown listos para entregarle a Claude: el plan maestro de inicialización (`00\_MASTER\_SPEC.md`), la especificación de diseño visual y frontend con Watermelon UI (`01\_FRONTEND\_UI\_SPEC.md`), las políticas de seguridad técnica y legal (`02\_BACKEND\_SECURITY\_SPEC.md`), y el aprovisionamiento íntegro de infraestructura mediante Docker (`03\_DOCKER\_INFRA\_SPEC.md`).

\---

\### `00\_MASTER\_SPEC.md`

\```markdown

\# 00\_MASTER\_SPEC.md — Plan Maestro de Arquitectura y Desarrollo

\## 1. Visión General del Proyecto

Plataforma de Biblioteca Digital Distribuida desarrollada para la Universidad Tecnológica de Panamá (UTP). El sistema solventa las limitaciones de concurrencia y seguridad documental de arquitecturas monolíticas tradicionales mediante una topología desacoplada de microservicios con el patrón \*\*Database per Service\*\* implementado mediante esquemas dedicados en PostgreSQL 18.

\## 2. Pila Tecnológica Homologada

* \*\*Backend Runtime:\*\* Python 3.12+
* \*\*Framework de Microservicios:\*\* FastAPI 0.111+ sobre servidor ASGI Uvicorn
* \*\*Motor de Base de Datos:\*\* PostgreSQL 18
* \*\*Almacenamiento de Objetos:\*\* MinIO (Compatible con API AWS S3)
* \*\*Gestor de Caché y Sesión:\*\* Redis 7.2+
* \*\*Frontend:\*\* React 18+ empaquetado con Vite, TypeScript y sistema de diseño Watermelon UI
* \*\*Orquestación Local:\*\* Docker Engine v26+ y Docker Compose v2.27+
* \*\*Integración y Despliegue Continuo:\*\* GitHub Actions

\## 3. Topología de Datos Preconfigurada

La base de datos relacional se titula `biblioteca\_db` sobre el motor PostgreSQL 18[cite: 1, 2]. Mantiene tres esquemas aislados sin claves foráneas físicas entre ellos para preservar la autonomía de los microservicios:

\```sql

-- Estructura de esquemas y tablas activas

auth\_schema.roles (id SERIAL PK, name VARCHAR(50) UNIQUE, description VARCHAR(255))

auth\_schema.users (id UUID PK, role\_id INT FK, email VARCHAR(150) UNIQUE, password\_hash VARCHAR(255), first\_name VARCHAR(100), last\_name VARCHAR(100), is\_active BOOLEAN, created\_at TIMESTAMP, updated\_at TIMESTAMP)

catalog\_schema.categories (id SERIAL PK, name VARCHAR(100) UNIQUE, description TEXT)

catalog\_schema.authors (id SERIAL PK, full\_name VARCHAR(200), biography TEXT)

catalog\_schema.books (id UUID PK, category\_id INT FK, title VARCHAR(255), isbn VARCHAR(20) UNIQUE, publication\_year INT, publisher VARCHAR(150), description TEXT, cover\_image\_key VARCHAR(255), file\_object\_key VARCHAR(255) UNIQUE, file\_size\_bytes BIGINT, is\_available BOOLEAN, created\_at TIMESTAMP)

catalog\_schema.book\_authors (book\_id UUID FK, author\_id INT FK, PRIMARY KEY (book\_id, author\_id))

loans\_schema.loans (id UUID PK, user\_id UUID, book\_id UUID, loan\_date TIMESTAMP, expiration\_date TIMESTAMP, status VARCHAR(20), ip\_address VARCHAR(45), user\_agent VARCHAR(255))

\```

\## 4. Estructura de Directorios del Repositorio

\```text

sistema-biblioteca-digital/

├── .github/

│   └── workflows/

│       └── ci-cd.yml

├── docs/

│   ├── 00\_MASTER\_SPEC.md

│   ├── 01\_FRONTEND\_UI\_SPEC.md

│   ├── 02\_BACKEND\_SECURITY\_SPEC.md

│   └── 03\_DOCKER\_INFRA\_SPEC.md

├── docker-compose.yml

├── .env.example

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

\```

\## 5. Fases de Ejecución Paso a Paso

1. \*\*Fase 1 (Aprovisionamiento Docker):\*\* Levantar servicios auxiliares y validar persistencia según `03\_DOCKER\_INFRA\_SPEC.md`.
1. \*\*Fase 2 (Auth Service):\*\* Implementar modelos SQLAlchemy mapeados a `auth\_schema`, hashing con Passlib/Bcrypt y generación de tokens JWT.
1. \*\*Fase 3 (Catalog Service):\*\* Modelar `catalog\_schema`, endpoints de búsqueda y subida multipart hacia MinIO vía SDK de Python.
1. \*\*Fase 4 (Loans Service):\*\* Modelar `loans\_schema`, transacciones atómicas de préstamo y emisión del ticket efímero de acceso.
1. \*\*Fase 5 (API Gateway):\*\* Configurar reverse proxy centralizado con reescritura de cabeceras (`X-User-Id`, `X-User-Role`) y CORS perimetral.
1. \*\*Fase 6 (Frontend UI):\*\* Construcción del cliente web según `01\_FRONTEND\_UI\_SPEC.md`.
1. \*\*Fase 7 (CI/CD):\*\* Creación del flujo de trabajo automatizado en GitHub Actions.

\```

\---

\### `01\_FRONTEND\_UI\_SPEC.md`

\```markdown

\# 01\_FRONTEND\_UI\_SPEC.md — Especificación de Frontend con Watermelon UI

\## 1. Fundamentos y Sistema de Diseño

La interfaz de usuario es una Single Page Application (SPA) desarrollada con \*\*React 18\*\*, \*\*TypeScript\*\*, \*\*Tailwind CSS\*\* y la librería de componentes \*\*Watermelon UI\*\* (`@watermelon-ui/react`). La identidad visual prioriza una paleta institucional limpia, con alto contraste y soporte de modo claro forzado para lectura de documentos.

\### Dependencias Principales del Frontend

\```json

{

"dependencies": {

"@watermelon-ui/react": "latest",

"@watermelon-ui/icons": "latest",

"react": "^18.3.1",

"react-dom": "^18.3.1",

"react-router-dom": "^6.23.0",

"axios": "^1.7.0",

"pdfjs-dist": "^4.2.67",

"clsx": "^2.1.1",

"tailwind-merge": "^2.3.0"

},

"devDependencies": {

"@types/react": "^18.3.0",

"@types/react-dom": "^18.3.0",

"@vitejs/plugin-react": "^4.2.1",

"autoprefixer": "^10.4.19",

"postcss": "^8.4.38",

"tailwindcss": "^3.4.3",

"typescript": "^5.4.5",

"vite": "^5.2.0"

}

}

\```

\## 2. Vistas Principales y Componentes Requeridos

\### 2.1. Vista de Autenticación (`/login`, `/register`)

* \*\*Componentes Watermelon:\*\* `Card`, `Input`, `Button`, `Alert`, `Tabs`.
* \*\*Reglas:\*\*
* Formulario con validación en tiempo real para correos institucionales.
* Almacenamiento del token JWT en el estado en memoria de React (Context API o Zustand) con sincronización de sesión a través de cookies `HttpOnly` provistas por el Gateway.



\### 2.2. Vista de Catálogo Interactivo (`/catalog`)

* \*\*Componentes Watermelon:\*\* `Navbar`, `Grid`, `Badge`, `Dropdown`, `Pagination`, `Modal`.
* \*\*Comportamiento:\*\*
* Barra de búsqueda reactiva con retardo (\*debounce\*) de 300 ms conectada a `/api/v1/catalog/books`.
* Filtros laterales colapsables por categoría temática y disponibilidad inmediata.
* Tarjetas de libro que muestran portada, título, lista de autores y botón condicional:
* Si el usuario no tiene préstamo activo: Botón "Solicitar Préstamo".
* Si cuenta con préstamo activo: Botón "Abrir Visor Protegido".





\### 2.3. Visor Protegido de Lectura (`/reader/:bookId`)

* \*\*Componentes Watermelon:\*\* `Toolbar`, `Spinner`, `Tooltip`, `Drawer`.
* \*\*Especificación de Implementación:\*\*
* No utiliza el visor PDF nativo del navegador (ni etiquetas `<iframe>` ni `<embed>`).
* Utiliza `pdfjs-dist` para descargar el flujo binario desde la Presigned URL temporal e iterar sobre las páginas dibujándolas exclusivamente en elementos `<canvas>` HTML5.
* Controles de interfaz: Barra de herramientas superior con paginación, nivel de zoom y modo de ajuste de ancho.



\```tsx

// src/components/ProtectedViewer.tsx

import React, { useEffect, useRef, useState } from 'react';

import \* as pdfjsLib from 'pdfjs-dist';

import { Button, Spinner } from '@watermelon-ui/react';

pdfjsLib.GlobalWorkerOptions.workerSrc = `//[cdnjs.cloudflare.com/ajax/libs/pdf.js/$](https://cdnjs.cloudflare.com/ajax/libs/pdf.js/$){pdfjsLib.version}/pdf.worker.min.js`;

interface ProtectedViewerProps {

accessTicketUrl: string;

}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({ accessTicketUrl }) => {

const canvasRef = useRef<HTMLCanvasElement null |>(null);

const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);

const [pageNum, setPageNum] = useState<number>(1);

const [totalPages, setTotalPages] = useState<number>(0);

const [loading, setLoading] = useState<boolean>(true);

useEffect(() => {

const loadPdf = async () => {

try {

setLoading(true);

const loadingTask = pdfjsLib.getDocument({

url: accessTicketUrl,

withCredentials: false

});

const doc = await loadingTask.promise;

setPdfDoc(doc);

setTotalPages(doc.numPages);

renderPage(1, doc);

} catch (error) {

console.error("Error cargando documento protegido:", error);

} finally {

setLoading(false);

}

};

loadPdf();

}, [accessTicketUrl]);

const renderPage = async (num: number, doc: pdfjsLib.PDFDocumentProxy) => {

const page = await doc.getPage(num);

const canvas = canvasRef.current;

if (!canvas) return;

const viewport = page.getViewport({ scale: 1.5 });

const context = canvas.getContext('2d');

if (!context) return;

canvas.height = viewport.height;

canvas.width = viewport.width;

await page.render({

canvasContext: context,

viewport: viewport

}).promise;

};

// Bloqueo de atajos de teclado para evitar guardado o impresión

useEffect(() => {

const handleKeyDown = (e: KeyboardEvent) => {

if ((e.ctrlKey || e.metaKey) && ['s', 'p', 'u'].includes(e.key.toLowerCase())) {

e.preventDefault();

}

};

window.addEventListener('keydown', handleKeyDown);

return () => window.removeEventListener('keydown', handleKeyDown);

}, []);

return (

<div

className="flex flex-col items-center bg-gray-100 min-h-screen select-none p-4"

onContextMenu={(e) => e.preventDefault()} // Bloqueo de menú contextual

\>

<div className="flex items-center gap-4 bg-white p-3 rounded-lg shadow mb-4 sticky top-4 z-10">

<Button <="1}" disabled="{pageNum" onClick="{()" variant="outline"> { setPageNum(p => p - 1); renderPage(pageNum - 1, pdfDoc!); }}

\>

Anterior

</Button>

<span className="text-sm font-medium">Página {pageNum} de {totalPages}</span>

<Button disabled="{pageNum" variant="outline">= totalPages}

onClick={() => { setPageNum(p => p + 1); renderPage(pageNum + 1, pdfDoc!); }}

\>

Siguiente

</Button>

</div>

{loading ? (

<Spinner size="lg"/>

) : (

<div className="border border-gray-300 rounded shadow-lg bg-white overflow-hidden">

<canvas ref={canvasRef} />

</div>

)}

</div>

);

};

\```

\```

\---

\### `02\_BACKEND\_SECURITY\_SPEC.md`

\```markdown

\# 02\_BACKEND\_SECURITY\_SPEC.md — Políticas de Seguridad y Cumplimiento Legal

\## 1. Marco Jurídico Aplicado (Panamá)

\### Ley 81 del 26 de marzo de 2019 (Protección de Datos Personales)

* \*\*Principio de Confidencialidad y Finalidad:\*\* Los registros de usuario (`auth\_schema.users`) deben disociar identificadores directos de los registros de consulta. El hash de contraseñas se implementa con Bcrypt (cost factor = 12).
* \*\*Minimización de Datos:\*\* Los registros de auditoría de préstamos (`loans\_schema.loans`) guardan la dirección IP y User-Agent únicamente para control de incidentes y prevención de sesiones simultáneas no autorizadas, purgándose periódicamente.

\### Ley 15 del 8 de agosto de 1994 (Derecho de Autor)

* \*\*Medidas Tecnológicas de Protección:\*\* Está estrictamente prohibido exponer endpoints REST que transmitan el binario del libro de forma estática o pública.
* \*\*Control de Distribución:\*\* El acceso a los recursos digitales se restringe a un tiempo de lectura acotado mediante mecanismos criptográficos efímeros, garantizando que el usuario solo conserve el derecho de lectura durante la vigencia de su préstamo.

\## 2. Implementación de URLs Pre-firmadas Efímeras

El microservicio de préstamos interactúa con el SDK de MinIO para emitir enlaces protegidos con firma HMAC-SHA256 con expiración estricta de 60 segundos.

\```python

\# services/loans/app/services/document\_security.py

from datetime import timedelta

from minio import Minio

from fastapi import HTTPException, status

import os

minio\_client = Minio(

endpoint=os.getenv("MINIO\_ENDPOINT", "minio\_s3:9000"),

access\_key=os.getenv("MINIO\_ROOT\_USER", "minioadmin"),

secret\_key=os.getenv("MINIO\_ROOT\_PASSWORD", "minioadmin"),

secure=False

)

def issue\_ephemeral\_read\_ticket(bucket\_name: str, file\_object\_key: str) -> str:

"""

Genera una Presigned URL válida por 60 segundos.

Cumple con el requerimiento de mitigación de descarga persistente.

"""

try:

presigned\_url = minio\_client.presigned\_get\_object(

bucket\_name=bucket\_name,

object\_name=file\_object\_key,

expires=timedelta(seconds=60)

)

return presigned\_url

except Exception as exc:

raise HTTPException(

status\_code=status.HTTP\_500\_INTERNAL\_SERVER\_ERROR,

detail=f"Fallo en la resolución de firma criptográfica documental: {str(exc)}"

)

\```

\## 3. Matriz de Autorización y Control de Acceso (RBAC)

Los tokens JWT emitidos por el servicio de autenticación portan el rol del usuario codificado en su carga útil:

| Rol | Catálogo (Lectura) | Catálogo (Creación/Edición) | Préstamos (Solicitud) | Auditoría de Préstamos |

\| --- | --- | --- | --- | --- |

| \*\*ANONYMOUS\*\* | Sí (Público) | No | No | No |

| \*\*STUDENT\*\* | Sí | No | Sí (Recurso propio) | No |

| \*\*ADMIN\*\* | Sí | Sí | Sí | Sí (Global) |

\## 4. Cabeceras de Seguridad Perimetral

El API Gateway inyecta de forma obligatoria las siguientes cabeceras HTTP en todas las respuestas hacia el cliente web:

* `Content-Security-Policy`: `default-src 'self'; img-src 'self' data: blob:; script-src 'self'; style-src 'self' 'unsafe-inline'; connect-src 'self' http://localhost:9000;`
* `X-Frame-Options`: `DENY` (Mitigación total contra Clickjacking)
* `X-Content-Type-Options`: `nosniff`
* `Referrer-Policy`: `strict-origin-when-cross-origin`

\```

\---

\### `03\_DOCKER\_INFRA\_SPEC.md`

\```markdown

\# 03\_DOCKER\_INFRA\_SPEC.md — Aprovisionamiento e Infraestructura Contenerizada

\## 1. Decisiones de Despliegue: Contenedorización Completa

Para asegurar paridad absoluta entre entornos locales, servidores de staging y pruebas automatizadas en GitHub Actions, \*\*la totalidad de la arquitectura se orquesta dentro de Docker\*\*, incluyendo la base de datos PostgreSQL 18. Esto elimina inconsistencias de configuración local y asegura la reproducibilidad de la tesis.

Para reutilizar los datos ya creados en el host local de Windows (`C:\Program Files\PostgreSQL\18\data\`), se proporciona un script de inicialización SQL (`init.sql`) que se ejecuta automáticamente al levantar el contenedor por primera vez en caso de partir de un volumen limpio.

\## 2. Archivo `docker-compose.yml`

\```yaml

version: '3.8'

networks:

frontend\_net:

driver: bridge

backend\_net:

driver: bridge

data\_net:

internal: true

volumes:

postgres\_data:

minio\_data:

redis\_data:

services:

\# Motor de Base de Datos Relacional Homologado

postgres:

image: postgres:18-alpine

container\_name: library\_postgres

restart: always

environment:

POSTGRES\_USER: ${POSTGRES\_USER:-postgres}

POSTGRES\_PASSWORD: ${POSTGRES\_PASSWORD:-postgre123}

POSTGRES\_DB: ${POSTGRES\_DB:-biblioteca\_db}

ports:

- "5432:5432"

volumes:

- postgres\_data:/var/lib/postgresql/data
- ./init-scripts/init.sql:/docker-entrypoint-initdb.d/init.sql

networks:

- data\_net

healthcheck:

test: ["CMD-SHELL", "pg\_isready -U postgres -d biblioteca\_db"]

interval: 10s

timeout: 5s

retries: 5

\# Servidor de Almacenamiento de Objetos

minio:

image: minio/minio:latest

container\_name: library\_minio

restart: always

command: server /data --console-address ":9001"

environment:

MINIO\_ROOT\_USER: ${MINIO\_ROOT\_USER:-minioadmin}

MINIO\_ROOT\_PASSWORD: ${MINIO\_ROOT\_PASSWORD:-minioadmin}

ports:

- "9000:9000"
- "9001:9001"

volumes:

- minio\_data:/data

networks:

- backend\_net
- data\_net

\# Inicializador automático de buckets de MinIO

minio\_init:

image: minio/mc:latest

container\_name: library\_minio\_init

depends\_on:

- minio

entrypoint: >

/bin/sh -c "

/usr/bin/mc alias set local http://minio:9000 minioadmin minioadmin;

/usr/bin/mc mb local/biblioteca-documentos-privados || true;

/usr/bin/mc anonymous set none local/biblioteca-documentos-privados;

exit 0;

"

networks:

- backend\_net

\# Almacén en Memoria y Caché

redis:

image: redis:7.2-alpine

container\_name: library\_redis

restart: always

ports:

- "6379:6379"

volumes:

- redis\_data:/data

networks:

- backend\_net

\# Microservicio de Autenticación

auth\_service:

build:

context: ./services/auth

dockerfile: Dockerfile

container\_name: svc\_auth

restart: always

environment:

DATABASE\_URL: postgresql+asyncpg://${POSTGRES\_USER:-postgres}:${POSTGRES\_PASSWORD:-postgre123}@postgres:5432/biblioteca\_db?currentSchema=auth\_schema

JWT\_SECRET\_KEY: ${JWT\_SECRET\_KEY:-thesis\_jwt\_secret\_dev\_key}

depends\_on:

postgres:

condition: service\_healthy

networks:

- backend\_net
- data\_net

\# Microservicio de Catálogo

catalog\_service:

build:

context: ./services/catalog

dockerfile: Dockerfile

container\_name: svc\_catalog

restart: always

environment:

DATABASE\_URL: postgresql+asyncpg://${POSTGRES\_USER:-postgres}:${POSTGRES\_PASSWORD:-postgre123}@postgres:5432/biblioteca\_db?currentSchema=catalog\_schema

MINIO\_ENDPOINT: minio:9000

MINIO\_ROOT\_USER: ${MINIO\_ROOT\_USER:-minioadmin}

MINIO\_ROOT\_PASSWORD: ${MINIO\_ROOT\_PASSWORD:-minioadmin}

MINIO\_BUCKET\_NAME: biblioteca-documentos-privados

depends\_on:

postgres:

condition: service\_healthy

minio:

condition: service\_started

networks:

- backend\_net
- data\_net

\# Microservicio de Préstamos y Acceso Documental

loans\_service:

build:

context: ./services/loans

dockerfile: Dockerfile

container\_name: svc\_loans

restart: always

environment:

DATABASE\_URL: postgresql+asyncpg://${POSTGRES\_USER:-postgres}:${POSTGRES\_PASSWORD:-postgre123}@postgres:5432/biblioteca\_db?currentSchema=loans\_schema

MINIO\_ENDPOINT: minio:9000

MINIO\_ROOT\_USER: ${MINIO\_ROOT\_USER:-minioadmin}

MINIO\_ROOT\_PASSWORD: ${MINIO\_ROOT\_PASSWORD:-minioadmin}

MINIO\_BUCKET\_NAME: biblioteca-documentos-privados

depends\_on:

postgres:

condition: service\_healthy

networks:

- backend\_net
- data\_net

\# API Gateway Perimetral

api\_gateway:

build:

context: ./gateway

dockerfile: Dockerfile

container\_name: library\_gateway

restart: always

ports:

- "8000:8000"

environment:

AUTH\_SERVICE\_URL: http://auth\_service:8001

CATALOG\_SERVICE\_URL: http://catalog\_service:8002

LOANS\_SERVICE\_URL: http://loans\_service:8003

depends\_on:

- auth\_service
- catalog\_service
- loans\_service

networks:

- frontend\_net
- backend\_net

\# Frontend Web SPA (React + Vite)

frontend:

build:

context: ./frontend

dockerfile: Dockerfile

container\_name: library\_frontend

restart: always

ports:

- "5173:5173"

environment:

VITE\_API\_GATEWAY\_URL: http://localhost:8000

depends\_on:

- api\_gateway

networks:

- frontend\_net

\```

\## 3. Script de Aprovisionamiento Inicial (`init-scripts/init.sql`)

\```sql

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE SCHEMA IF NOT EXISTS auth\_schema;

CREATE SCHEMA IF NOT EXISTS catalog\_schema;

CREATE SCHEMA IF NOT EXISTS loans\_schema;

CREATE TABLE IF NOT EXISTS auth\_schema.roles (

id SERIAL PRIMARY KEY,

name VARCHAR(50) UNIQUE NOT NULL,

description VARCHAR(255)

);

CREATE TABLE IF NOT EXISTS auth\_schema.users (

id UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),

role\_id INT NOT NULL REFERENCES auth\_schema.roles(id) ON DELETE RESTRICT,

email VARCHAR(150) UNIQUE NOT NULL,

password\_hash VARCHAR(255) NOT NULL,

first\_name VARCHAR(100) NOT NULL,

last\_name VARCHAR(100) NOT NULL,

is\_active BOOLEAN NOT NULL DEFAULT TRUE,

created\_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT\_TIMESTAMP,

updated\_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT\_TIMESTAMP

);

INSERT INTO auth\_schema.roles (name, description)

VALUES

('ADMIN', 'Administrador del sistema con control total'),

('STUDENT', 'Usuario lector con permisos de consulta y préstamo')

ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS catalog\_schema.categories (

id SERIAL PRIMARY KEY,

name VARCHAR(100) UNIQUE NOT NULL,

description TEXT

);

CREATE TABLE IF NOT EXISTS catalog\_schema.authors (

id SERIAL PRIMARY KEY,

full\_name VARCHAR(200) NOT NULL,

biography TEXT

);

CREATE TABLE IF NOT EXISTS catalog\_schema.books (

id UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),

category\_id INT NOT NULL REFERENCES catalog\_schema.categories(id) ON DELETE RESTRICT,

title VARCHAR(255) NOT NULL,

isbn VARCHAR(20) UNIQUE,

publication\_year INT NOT NULL,

publisher VARCHAR(150),

description TEXT,

cover\_image\_key VARCHAR(255),

file\_object\_key VARCHAR(255) UNIQUE NOT NULL,

file\_size\_bytes BIGINT NOT NULL,

is\_available BOOLEAN NOT NULL DEFAULT TRUE,

created\_at TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT\_TIMESTAMP

);

CREATE TABLE IF NOT EXISTS catalog\_schema.book\_authors (

book\_id UUID NOT NULL REFERENCES catalog\_schema.books(id) ON DELETE CASCADE,

author\_id INT NOT NULL REFERENCES catalog\_schema.authors(id) ON DELETE RESTRICT,

PRIMARY KEY (book\_id, author\_id)

);

CREATE INDEX IF NOT EXISTS idx\_books\_title ON catalog\_schema.books(title);

CREATE TABLE IF NOT EXISTS loans\_schema.loans (

id UUID PRIMARY KEY DEFAULT gen\_random\_uuid(),

user\_id UUID NOT NULL,

book\_id UUID NOT NULL,

loan\_date TIMESTAMP WITHOUT TIME ZONE DEFAULT CURRENT\_TIMESTAMP NOT NULL,

expiration\_date TIMESTAMP WITHOUT TIME ZONE NOT NULL,

status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',

ip\_address VARCHAR(45),

user\_agent VARCHAR(255)

);

CREATE INDEX IF NOT EXISTS idx\_loans\_user\_id ON loans\_schema.loans(user\_id);

CREATE INDEX IF NOT EXISTS idx\_loans\_book\_id ON loans\_schema.loans(book\_id);

\```

\```

\```
