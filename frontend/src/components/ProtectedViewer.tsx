import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui/spinner';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  X,
  Shield,
  ShieldAlert,
} from 'lucide-react';

// Worker local de PDF.js servido directamente por Vite
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface ProtectedViewerProps {
  accessTicketUrl: string;
  bookTitle?: string;
  onClose?: () => void;
}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({
  accessTicketUrl,
  bookTitle = 'Ingeniería de Software: Un Enfoque Práctico',
  onClose,
}) => {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.3);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showSidebar, setShowSidebar] = useState<boolean>(false);

  const currentDate = new Date().toISOString().split('T')[0];
  const studentName = user ? `${user.first_name} ${user.last_name}`.toUpperCase() : 'ESTUDIANTE UTP';
  const studentId = user ? user.email : 'ID: UTP-2026';

  const renderPage = useCallback(
    async (num: number, doc: pdfjsLib.PDFDocumentProxy, currentScale: number) => {
      try {
        const page = await doc.getPage(num);
        const canvas = canvasRef.current;
        if (!canvas) return;

        const viewport = page.getViewport({ scale: currentScale });
        const context = canvas.getContext('2d');
        if (!context) return;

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

  // Re-render al cambiar página o escala
  useEffect(() => {
    if (pdfDoc) {
      renderPage(pageNum, pdfDoc, scale);
    }
  }, [pageNum, scale, pdfDoc, renderPage]);

  // Protección contra copias y atajos (Ley 15 de 1994)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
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

  const handlePrevPage = () => {
    if (pageNum > 1) setPageNum((prev) => prev - 1);
  };

  const handleNextPage = () => {
    if (pageNum < totalPages) setPageNum((prev) => prev + 1);
  };

  const handleZoomIn = () => {
    setScale((prev) => Math.min(prev + 0.2, 2.5));
  };

  const handleZoomOut = () => {
    setScale((prev) => Math.max(prev - 0.2, 0.7));
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(console.error);
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(console.error);
    }
  };

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed inset-0 z-50 flex flex-col bg-[#0f172a] text-white select-none overflow-hidden"
    >
      {/* Sub-barra fija de Control de Lectura Protegida (Stitch UI) */}
      <header className="sticky top-0 z-40 w-full bg-[#070235] text-white shadow-xl border-b border-white/10">
        <div className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Izquierda: Regreso, Metadata y Préstamo Activo */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#4e45d5] text-white transition-colors text-xs font-semibold shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catálogo</span>
            </button>

            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-indigo-300 shrink-0" />
                <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs md:max-w-md lg:max-w-lg">
                  {bookTitle}
                </h1>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46] text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse"></span>
                  Préstamo Activo: 7 días restantes
                </span>
                <span className="hidden md:inline text-[11px] text-indigo-200">
                  SIUTP • Colección Digital Autorizada
                </span>
              </div>
            </div>
          </div>

          {/* Centro: Controles de Paginación y Zoom */}
          <div className="flex items-center gap-2 bg-white/10 px-3 py-1 rounded-xl shadow-inner mx-auto lg:mx-0">
            {/* Paginación */}
            <div className="flex items-center gap-1">
              <button
                onClick={handlePrevPage}
                disabled={pageNum <= 1}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/20 disabled:opacity-30 transition-colors"
                title="Página anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex items-center gap-1 px-1.5 text-xs font-semibold">
                <input
                  type="number"
                  value={pageNum}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    if (val >= 1 && val <= totalPages) setPageNum(val);
                  }}
                  className="w-8 h-6 text-center rounded bg-white/20 text-white font-mono text-xs focus:outline-none"
                />
                <span className="text-indigo-200 text-xs font-mono">/ {totalPages || 1}</span>
              </div>
              <button
                onClick={handleNextPage}
                disabled={pageNum >= totalPages}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/20 disabled:opacity-30 transition-colors"
                title="Página siguiente"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <span className="w-px h-4 bg-white/20 mx-1"></span>

            {/* Zoom y Fullscreen */}
            <div className="flex items-center gap-1">
              <button
                onClick={handleZoomOut}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/20 transition-colors"
                title="Reducir Zoom"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono w-10 text-center text-indigo-200">
                {Math.round(scale * 100)}%
              </span>
              <button
                onClick={handleZoomIn}
                className="w-7 h-7 flex items-center justify-center rounded hover:bg-white/20 transition-colors"
                title="Aumentar Zoom"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={toggleFullscreen}
                className="w-7 h-7 hidden sm:flex items-center justify-center rounded hover:bg-white/20 transition-colors"
                title="Pantalla Completa"
              >
                {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {/* Derecha: DRM y Salida Segura */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="hidden xl:flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-950/80 border border-indigo-400/30 text-indigo-200 text-[10px] font-bold">
              <Shield className="w-3.5 h-3.5 text-[#85f8c4]" />
              <span>DRM Encriptado | Canvas HTML5</span>
            </div>

            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors text-xs font-semibold"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Área Central de Lectura */}
      <div className="flex-1 flex overflow-hidden relative bg-[#0b0f19]">
        {/* Barra Lateral Opcional */}
        {showSidebar && (
          <aside className="w-64 bg-[#070235] border-r border-white/10 p-4 flex flex-col gap-3 text-xs z-30 animate-in slide-in-from-left duration-200">
            <div className="flex items-center justify-between pb-2 border-b border-white/10">
              <span className="font-bold text-white uppercase tracking-wider text-[11px]">Navegación</span>
              <button onClick={() => setShowSidebar(false)} className="text-white/60 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1">
              <button className="w-full text-left p-2 rounded bg-[#4e45d5] text-white font-medium">
                Página {pageNum}
              </button>
            </div>
          </aside>
        )}

        {/* Lienzo del Documento con Marca de Agua Forense (Stitch UI) */}
        <main className="flex-1 overflow-auto p-4 sm:p-8 flex justify-center items-start relative">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-32 gap-3">
              <Spinner className="w-10 h-10 text-indigo-400" />
              <span className="text-xs text-indigo-200">Cargando páginas seguras en memoria...</span>
            </div>
          ) : errorMessage ? (
            <div className="bg-rose-950/70 border border-rose-500/50 rounded-xl p-6 text-center max-w-md my-auto">
              <ShieldAlert className="w-10 h-10 text-rose-400 mx-auto mb-2" />
              <h3 className="font-bold text-sm text-white mb-1">Acceso Restringido</h3>
              <p className="text-xs text-rose-200">{errorMessage}</p>
            </div>
          ) : (
            <article className="relative bg-white rounded-xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85)] overflow-hidden transition-transform duration-200">
              {/* Capa de Marca de Agua Diagonal Forense Continua (Stitch UI) */}
              <div className="absolute inset-0 pointer-events-none select-none z-20 flex flex-col justify-around overflow-hidden opacity-[0.09] mix-blend-multiply">
                <div className="transform -rotate-45 whitespace-nowrap text-slate-900 text-xs sm:text-sm font-black text-center tracking-widest leading-loose">
                  COPIA AUTORIZADA UTP — ESTUDIANTE: {studentName} — CÉDULA: {studentId} — FECHA: {currentDate} — PROHIBIDA SU REPRODUCCIÓN (LEY 15 DE 1994)
                </div>
                <div className="transform -rotate-45 whitespace-nowrap text-slate-900 text-xs sm:text-sm font-black text-center tracking-widest leading-loose">
                  UNIVERSIDAD TECNOLÓGICA DE PANAMÁ — SIUTP REPOSITORIO DIGITAL — USO EXCLUSIVO ACADÉMICO — PROHIBIDA DISTRIBUCIÓN
                </div>
                <div className="transform -rotate-45 whitespace-nowrap text-slate-900 text-xs sm:text-sm font-black text-center tracking-widest leading-loose">
                  COPIA AUTORIZADA UTP — ESTUDIANTE: {studentName} — CÉDULA: {studentId} — FECHA: {currentDate} — PROHIBIDA SU REPRODUCCIÓN (LEY 15 DE 1994)
                </div>
                <div className="transform -rotate-45 whitespace-nowrap text-slate-900 text-xs sm:text-sm font-black text-center tracking-widest leading-loose">
                  LICENCIA PROTEGIDA DIGITAL POR MARCO JURÍDICO NACIONAL — LEY 81 DE 2019 — CAMPUS CENTRAL DR. VÍCTOR LEVI SASSO
                </div>
              </div>

              {/* Lienzo Canvas HTML5 */}
              <canvas ref={canvasRef} className="block max-w-full h-auto" />
            </article>
          )}

          {/* Toast / Aviso Flotante de Seguridad UTP (Stitch UI) */}
          <div className="fixed bottom-4 right-4 z-40 bg-[#070235]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-xl p-3 flex items-center gap-2.5 max-w-sm pointer-events-none">
            <Shield className="w-5 h-5 text-[#85f8c4] shrink-0" />
            <span className="text-[11px] text-indigo-100 leading-tight">
              <strong>AVISO DE SEGURIDAD UTP:</strong> Captura de pantalla y menú contextual restringidos por política institucional SIUTP.
            </span>
          </div>
        </main>
      </div>
    </div>
  );
};
