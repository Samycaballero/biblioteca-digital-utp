# 01_FRONTEND_UI_SPEC.md — Especificación de Frontend con Watermelon UI & Bun

## 1. Fundamentos y Sistema de Diseño
La interfaz de usuario es una Single Page Application (SPA) desarrollada con **React 18**, **TypeScript**, **Tailwind CSS** y componentes de **Watermelon UI** (`ui.watermelon.sh`) basados en el registro de componentes shadcn/Tailwind y administrados con **Bun**.
La identidad visual prioriza una paleta institucional limpia de la Universidad Tecnológica de Panamá (UTP), con alto contraste y modo lectura de documentos.

### Gestión de Paquetes con Bun
```bash
bun add react react-dom react-router-dom axios pdfjs-dist clsx tailwind-merge lucide-react
bun add -d typescript @types/react @types/react-dom @vitejs/plugin-react tailwindcss postcss autoprefixer vite
```

## 2. Vistas Principales y Componentes Requeridos

### 2.1. Vista de Autenticación (`/login`, `/register`)
* **Componentes Watermelon / UI:** `Card`, `Input`, `Button`, `Alert`, `Tabs`.
* **Reglas:**
  * Formulario con validación en tiempo real para correos institucionales (`@utp.ac.pa`).
  * Almacenamiento del token JWT en el estado en memoria de React (Context API o Zustand) con sincronización de sesión a través de cookies `HttpOnly` provistas por el Gateway.

### 2.2. Vista de Catálogo Interactivo (`/catalog`)
* **Componentes Watermelon / UI:** `Navbar`, `Grid`, `Badge`, `Dropdown`, `Pagination`, `Modal`.
* **Comportamiento:**
  * Barra de búsqueda reactiva con retardo (*debounce*) de 300 ms conectada a `/api/v1/catalog/books`.
  * Filtros laterales colapsables por categoría temática y disponibilidad inmediata.
  * Tarjetas de libro que muestran portada, título, lista de autores y botón condicional:
    * Si el usuario no tiene préstamo activo: Botón "Solicitar Préstamo".
    * Si cuenta con préstamo activo: Botón "Abrir Visor Protegido".

### 2.3. Visor Protegido de Lectura (`/reader/:bookId`)
* **Componentes Watermelon / UI:** `Toolbar`, `Spinner`, `Tooltip`, `Drawer`.
* **Especificación de Implementación:**
  * No utiliza el visor PDF nativo del navegador (ni etiquetas `<iframe>` ni `<embed>`).
  * Utiliza `pdfjs-dist` para descargar el flujo binario desde la Presigned URL temporal e iterar sobre las páginas dibujándolas exclusivamente en elementos `<canvas>` HTML5.
  * Controles de interfaz: Barra de herramientas superior con paginación, nivel de zoom y modo de ajuste de ancho.
  * Mitigación de copias: deshabilitación de clic derecho y bloqueo de combinaciones de teclas (`Ctrl+S`, `Ctrl+P`, `Ctrl+U`).

```tsx
// src/components/ProtectedViewer.tsx
import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { Button } from './ui/button';
import { Spinner } from './ui/spinner';

pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface ProtectedViewerProps {
  accessTicketUrl: string;
}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({ accessTicketUrl }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

    if (accessTicketUrl) {
      loadPdf();
    }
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
    >
      <div className="flex items-center gap-4 bg-white p-3 rounded-lg shadow mb-4 sticky top-4 z-10">
        <Button
          disabled={pageNum <= 1}
          onClick={() => {
            const next = pageNum - 1;
            setPageNum(next);
            if (pdfDoc) renderPage(next, pdfDoc);
          }}
          variant="outline"
        >
          Anterior
        </Button>

        <span className="text-sm font-medium">Página {pageNum} de {totalPages}</span>

        <Button
          disabled={pageNum >= totalPages}
          onClick={() => {
            const next = pageNum + 1;
            setPageNum(next);
            if (pdfDoc) renderPage(next, pdfDoc);
          }}
          variant="outline"
        >
          Siguiente
        </Button>
      </div>

      {loading ? (
        <Spinner size="lg" />
      ) : (
        <div className="border border-gray-300 rounded shadow-lg bg-white overflow-hidden">
          <canvas ref={canvasRef} />
        </div>
      )}
    </div>
  );
};
```
