import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { Button } from './ui/button';
import { Spinner } from './ui/spinner';
import { Alert } from './ui/alert';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, ShieldAlert } from 'lucide-react';

// Configuración del worker de PDF.js
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`;

interface ProtectedViewerProps {
  accessTicketUrl: string;
  bookTitle?: string;
  onClose?: () => void;
}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({
  accessTicketUrl,
  bookTitle = 'Documento Protegido - UTP',
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.4);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const renderPage = useCallback(
    async (num: number, doc: pdfjsLib.PDFDocumentProxy, currentScale: number) => {
      try {
        const page = await doc.getPage(num);
        const canvas = canvasRef.current;
        if (!canvas) return;

        const viewport = page.getViewport({ scale: currentScale });
        const context = canvas.getContext('2d');
        if (!context) return;

        // Limpiar canvas anterior
        context.clearRect(0, 0, canvas.width, canvas.height);

        canvas.height = viewport.height;
        canvas.width = viewport.width;

        await page.render({
          canvasContext: context,
          viewport: viewport,
          canvas: canvas,
        }).promise;
      } catch (err) {
        console.error('Error renderizando página en canvas:', err);
      }
    },
    []
  );

  useEffect(() => {
    let isMounted = true;

    const loadPdf = async () => {
      try {
        setLoading(true);
        setErrorMessage(null);

        const loadingTask = pdfjsLib.getDocument({
          url: accessTicketUrl,
          withCredentials: false,
        });

        const doc = await loadingTask.promise;
        if (!isMounted) return;

        setPdfDoc(doc);
        setTotalPages(doc.numPages);
        setPageNum(1);
        await renderPage(1, doc, scale);
      } catch (error: any) {
        if (!isMounted) return;
        console.error('Error cargando documento protegido:', error);
        setErrorMessage(
          'El ticket efímero de lectura ha expirado o no es válido. Vuelve a solicitar acceso desde tu panel de préstamos.'
        );
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    if (accessTicketUrl) {
      loadPdf();
    }

    return () => {
      isMounted = false;
    };
  }, [accessTicketUrl, renderPage]);

  // Re-render al cambiar página o zoom
  useEffect(() => {
    if (pdfDoc) {
      renderPage(pageNum, pdfDoc, scale);
    }
  }, [pageNum, scale, pdfDoc, renderPage]);

  // Medidas de Protección Tecnológica (Ley 15 de 1994)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Bloquear Ctrl+S (guardar), Ctrl+P (imprimir), Ctrl+U (ver fuente), F12
      if (
        (e.ctrlKey || e.metaKey) &&
        ['s', 'p', 'u', 'c'].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div
      className="flex flex-col items-center bg-slate-900/95 min-h-screen select-none p-4 w-full"
      onContextMenu={(e) => e.preventDefault()} // Bloqueo de clic derecho para evitar guardar imagen
    >
      {/* Barra de Herramientas Superior Flotante */}
      <header className="flex flex-wrap items-center justify-between gap-4 bg-white/95 backdrop-blur px-5 py-3 rounded-xl shadow-lg mb-4 sticky top-4 z-20 w-full max-w-4xl border border-slate-200">
        <div className="flex items-center gap-3">
          <ShieldAlert className="w-5 h-5 text-indigo-600" />
          <h2 className="text-sm font-semibold text-slate-800 truncate max-w-xs md:max-w-md">
            {bookTitle}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            disabled={pageNum <= 1 || loading}
            onClick={() => setPageNum((prev) => Math.max(prev - 1, 1))}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Anterior</span>
          </Button>

          <span className="text-xs sm:text-sm font-medium text-slate-600 px-2">
            Pág. {pageNum} de {totalPages || 1}
          </span>

          <Button
            size="sm"
            variant="outline"
            disabled={pageNum >= totalPages || loading}
            onClick={() => setPageNum((prev) => Math.min(prev + 1, totalPages))}
          >
            <span className="hidden sm:inline">Siguiente</span>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="ghost"
            disabled={scale <= 0.8 || loading}
            onClick={() => setScale((s) => Math.max(s - 0.2, 0.8))}
            title="Reducir zoom"
          >
            <ZoomOut className="w-4 h-4" />
          </Button>
          <span className="text-xs text-slate-500 font-mono">
            {Math.round((scale / 1.4) * 100)}%
          </span>
          <Button
            size="sm"
            variant="ghost"
            disabled={scale >= 2.4 || loading}
            onClick={() => setScale((s) => Math.min(s + 0.2, 2.4))}
            title="Aumentar zoom"
          >
            <ZoomIn className="w-4 h-4" />
          </Button>

          {onClose && (
            <Button size="sm" variant="destructive" onClick={onClose}>
              Cerrar
            </Button>
          )}
        </div>
      </header>

      {/* Contenedor del Visor */}
      <main className="w-full flex justify-center items-center flex-1 pb-10">
        {errorMessage && (
          <div className="max-w-md">
            <Alert variant="destructive" title="Error de Acceso Criptográfico">
              {errorMessage}
            </Alert>
          </div>
        )}

        {loading && !errorMessage && (
          <div className="flex flex-col items-center gap-3 py-20 text-white">
            <Spinner size="lg" />
            <p className="text-sm text-slate-300">Descifrando y preparando vista en canvas...</p>
          </div>
        )}

        <div
          className={`border border-slate-700 rounded-lg shadow-2xl bg-white overflow-hidden transition-opacity ${
            loading || errorMessage ? 'hidden' : 'block'
          }`}
        >
          <canvas ref={canvasRef} className="block pointer-events-none" />
        </div>
      </main>
    </div>
  );
};
