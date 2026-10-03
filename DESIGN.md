---
version: "alpha"
name: "Biblioteca Digital UTP"
description: "Sistema académico de gestión y lectura digital segura con arquitectura de microservicios para la Universidad Tecnológica de Panamá (UTP)"
colors:
  primary: "#1e1b4b"
  secondary: "#4338ca"
  accent: "#059669"
  warning: "#d97706"
  danger: "#dc2626"
  surface: "#ffffff"
  background: "#f8fafc"
  muted: "#64748b"
  border: "#e2e8f0"
  dark: "#0f172a"
typography:
  h1:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "2.25rem"
    fontWeight: "700"
    lineHeight: "2.5rem"
  h2:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.5rem"
    fontWeight: "600"
    lineHeight: "2rem"
  h3:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "1.25rem"
    fontWeight: "600"
    lineHeight: "1.75rem"
  body-md:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.875rem"
    fontWeight: "400"
    lineHeight: "1.25rem"
  body-sm:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: "400"
    lineHeight: "1rem"
  label-caps:
    fontFamily: "Inter, system-ui, -apple-system, sans-serif"
    fontSize: "0.75rem"
    fontWeight: "700"
    letterSpacing: "0.05em"
rounded:
  sm: "4px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
  xxl: "48px"
components:
  navbar:
    backgroundColor: "{colors.primary}"
    textColor: "#ffffff"
    rounded: "0px"
    height: "64px"
  book-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "{spacing.md}"
  button-primary:
    backgroundColor: "{colors.secondary}"
    textColor: "#ffffff"
    rounded: "{rounded.md}"
    padding: "10px 16px"
  badge-available:
    backgroundColor: "#d1fae5"
    textColor: "#065f46"
    rounded: "{rounded.full}"
  badge-borrowed:
    backgroundColor: "#fee2e2"
    textColor: "#991b1b"
    rounded: "{rounded.full}"
  viewer-canvas:
    backgroundColor: "{colors.dark}"
    rounded: "{rounded.lg}"
---

## Overview

La Biblioteca Digital de la Universidad Tecnológica de Panamá (UTP) es una plataforma académica de misión crítica diseñada bajo una estética institucional moderna, sobria y accesible. El sistema equilibra la facilidad de exploración del catálogo bibliográfico con estrictos estándares de seguridad y protección de derechos de autor (Ley 15 de 1994 y Ley 81 de 2019 de Panamá).

La interfaz de usuario prioriza:
1. **Claridad y jerarquía visual:** Facilidad para que estudiantes y docentes busquen, filtren y lean material bibliográfico sin fricción.
2. **Identidad Institucional UTP:** Tonos índigo profundos, azul académico y acentos esmeralda que transmiten rigor técnico y prestigio universitario.
3. **Seguridad y Confidencialidad:** El visor de lectura segura renderiza en canvas HTML5 sin exponer URLs directas a los archivos PDF, incorporando marcas de agua dinámicas y bloqueando descargas no autorizadas.
4. **Diseño Adaptativo (Mobile-First y Desktop):** Cuadrículas responsivas de tarjetas de libros, navegación fluida y modales centrados.

## Colors

La paleta cromática utiliza contrastes de nivel WCAG AA/AAA para garantizar accesibilidad en entornos académicos y de lectura prolongada.

- **Primary (`#1e1b4b` - Indigo 950):** Color institucional dominante utilizado en la barra de navegación superior (Navbar), pie de página y títulos de máxima jerarquía.
- **Secondary (`#4338ca` - Indigo 700):** Tono de interacción primario. Se utiliza en botones de acción principal (CTA), enlaces activos y elementos destacados.
- **Accent / Success (`#059669` - Emerald 600):** Utilizado para indicar disponibilidad inmediata de libros, préstamos otorgados y confirmaciones del sistema.
- **Warning (`#d97706` - Amber 600):** Indicador de alerta para préstamos próximos a vencer o stock crítico de copias bibliográficas.
- **Danger (`#dc2626` - Red 600):** Señalización de ejemplares agotados, errores de autenticación o acciones de cancelación.
- **Surface (`#ffffff`):** Fondo de tarjetas de libros, modales, menús desplegables e inputs de formularios.
- **Background (`#f8fafc` - Slate 50):** Lienzo principal de la aplicación, ofreciendo un contraste suave y relajante a la vista.
- **Muted (`#64748b` - Slate 500):** Metadatos de libros (ISBN, autor, fecha de publicación, contador de páginas).
- **Dark (`#0f172a` - Slate 900):** Color del texto de lectura principal y fondo del contenedor del visor PDF seguro para resaltar las páginas del libro.

## Typography

Tipografía basada en la familia **Inter** con renderizado optimizado para pantallas de alta densidad de píxeles:

- **H1 (2.25rem / 36px, Bold 700):** Encabezados principales del catálogo ("Catálogo Bibliográfico", "Panel de Administración").
- **H2 (1.5rem / 24px, Semibold 600):** Títulos de secciones, encabezados de modales y nombres de libros en el visor.
- **H3 (1.25rem / 20px, Semibold 600):** Títulos de tarjetas (`BookCard`) y títulos de formularios.
- **Body-md (0.875rem / 14px, Regular 400):** Texto de lectura general, descripciones, campos de texto y tablas.
- **Body-sm (0.75rem / 12px, Regular 400):** Metadatos, etiquetas secundarias, timestamps de auditoría y notas al pie.
- **Label-caps (0.75rem / 12px, Bold 700, Uppercase, Tracking 0.05em):** Categorías temáticas (Ingeniería de Software, Redes, Ciencias Básicas) y roles de usuario (`STUDENT`, `ADMIN`).

## Layout

La distribución espacial sigue un sistema de rejilla fluido de 12 columnas:

- **Header / Navbar:** Barra fija superior de 64px con logo UTP, navegación de secciones, perfil de usuario autenticado con badge de rol, y botón de cierre de sesión.
- **Hero & Filtros:** Contenedor superior con barra de búsqueda en tiempo real, selector de categorías por pills interactivos y conmutador de ordenamiento.
- **Catálogo Grid:** Cuadrícula responsiva:
  - Móvil (`sm`): 1 columna.
  - Tablet (`md`): 2 columnas.
  - Laptop (`lg`): 3 columnas.
  - Desktop grande (`xl`): 4 columnas con espacio (`gap: 24px`).
- **Modal Visor Protegido (`ProtectedViewer`):** Modal de pantalla casi completa (95vw / 92vh) con barra de herramientas superior flotante (controles de zoom, selector de página, pantalla completa y botón de cerrar).

## Elevation & Depth

Se utilizan 4 niveles de elevación con sombras sutiles que generan sensación de profundidad sin sobrecargar la interfaz:

- **Elevation 0 (Flat):** Fondos de página y campos de entrada inactivos (`border: 1px solid #e2e8f0`).
- **Elevation 1 (Card Default):** `box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)`. Aplicado a tarjetas de libros e ítems de lista.
- **Elevation 2 (Card Hover):** `box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1)`. Transición al pasar el cursor sobre un libro en el catálogo (`transform: translateY(-2px)`).
- **Elevation 3 (Modals & Dialogs):** `box-shadow: 0 25px 50px -12px rgb(0 0 0 / 0.25)`. Aplicado a modales de inicio de sesión, visor de lectura y diálogos de confirmación de préstamo.

## Shapes

- **Bordes redondeados:**
  - `rounded-sm (4px)`: Tooltips, etiquetas de código e inputs pequeños.
  - `rounded-md (8px)`: Botones primarios, campos de texto y tarjetas estándar.
  - `rounded-lg (12px)`: Paneles modales, contenedor del visor seguro y contenedores de administración.
  - `rounded-full (9999px)`: Badges de disponibilidad ("Disponible", "En Préstamo"), avatares y pills de categorías.
- **Bordes perimetrales:** Delgados (`1px solid #e2e8f0`) con contraste limpio entre la superficie y el fondo grisáceo.

## Components

### 1. Barra de Navegación (`Navbar`)
- Logotipo institucional y texto "Biblioteca Digital UTP".
- Enlaces de navegación rápida: "Catálogo", "Mis Préstamos", y para administradores "Subir Libro".
- Sección de usuario a la derecha con nombre del estudiante/profesor, badge identificador de rol (`STUDENT` en azul suave, `ADMIN` en violeta), y botón para cerrar sesión.

### 2. Tarjeta de Libro (`BookCard`)
- Portada de libro con relación de aspecto 3:4 o thumbnail con icono temático de ingeniería.
- Título truncado a 2 líneas para mantener uniformidad de altura.
- Nombre del autor en tono atenuado (`#64748b`).
- Pill de categoría bibliográfica.
- Indicador numérico de ejemplares ("3/5 disponibles").
- Badge de estado dinámico: Verde ("Disponible") o Rojo ("Agotado").
- Botón interactivo: "Solicitar Préstamo" (habilitado si hay stock) o "No disponible" (deshabilitado).

### 3. Visor Protegido de Lectura (`ProtectedViewer`)
- Cabecera con título de la obra y controles de lectura:
  - Botones Anterior/Siguiente de página y display numérico (`Página 3 de 42`).
  - Controles de ampliación (`Zoom +`, `Zoom -`, `Ajustar a ancho`).
  - Botón de cierre `×`.
- Área de renderizado central con lienzo `<canvas>` HTML5 mediante `pdfjs-dist`.
- Capa de seguridad superpuesta: marca de agua translúcida con la cédula/correo del usuario y fecha exacta.
- Bloqueo de menú contextual (`contextmenu`), atajos de descarga (`Ctrl+S`, `Ctrl+P`) e inspección no autorizada.

### 4. Página de Préstamos Activos (`MyLoansPage`)
- Listado de libros que el estudiante tiene actualmente en préstamo.
- Fecha límite de entrega y contador visual regresivo de días disponibles.
- Botón directo "Abrir Lectura Protegida" para invocar el visor.
- Botón "Devolver Libro" para liberar la copia atómicamente en la base de datos.

### 5. Formulario de Carga Administrativa (`AdminUploadPage`)
- Zona Drag & Drop para subir archivos PDF.
- Campos de metadatos: Título, Autor, ISBN, Categoría, Número de copias totales.
- Barra de progreso de carga hacia el almacenamiento de objetos S3 (MinIO).

## Do's and Don'ts

### Do's (Prácticas Recomendadas)
- Mantener la sobriedad académica y la paleta institucional azul/índigo.
- Mostrar retroalimentación inmediata (Spinners o barras de carga) al solicitar un préstamo o renderizar una página PDF.
- Indicar siempre al usuario cuántas copias están disponibles y la fecha exacta de expiración de su préstamo.
- Asegurar que cualquier interacción con el visor de lectura cumpla con la protección contra copias no autorizadas.
- Diseñar pensando en accesibilidad (WCAG AA) para lectores con visibilidad reducida o lectores de pantalla.

### Don'ts (Prácticas Prohibidas)
- **Nunca** colocar botones de "Descargar PDF" o permitir la descarga directa del archivo fuente al equipo local.
- **Nunca** exponer las URLs internas directas de MinIO/S3 en el frontend; toda lectura se debe realizar a través del ticket efímero de 60 segundos del API Gateway.
- No utilizar combinaciones de colores estridentes (neones, degradados excesivos) que desvíen la atención de la lectura y el estudio.
- No romper la coherencia de espaciado: ceñirse a múltiplos de 4px/8px definidos en los tokens de diseño.
