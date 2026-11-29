import React, { useEffect, useRef, useState, useCallback } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import { useAuth } from '../context/AuthContext';
import { Spinner } from './ui/spinner';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  X,
  Shield,
  ShieldAlert,
  Layers,
} from 'lucide-react';

// Worker local de PDF.js servido directamente por Vite
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

interface ProtectedViewerProps {
  accessTicketUrl: string;
  bookTitle?: string;
  expirationDate?: string;
  onClose?: () => void;
}

export const ProtectedViewer: React.FC<ProtectedViewerProps> = ({
  accessTicketUrl,
  bookTitle = 'Ingeniería de Software: Un Enfoque Práctico',
  expirationDate,
  onClose,
}) => {
  const { user } = useAuth();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mainScrollRef = useRef<HTMLElement | null>(null);
  const watermarkRef = useRef<SVGSVGElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageNum, setPageNum] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.3);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [showSidebar, setShowSidebar] = useState<boolean>(false);
  const [showSecurityNotice, setShowSecurityNotice] = useState<boolean>(true);
  const [isCaptureAttempt, setIsCaptureAttempt] = useState<boolean>(false);

  // Ocultar automáticamente el aviso de seguridad tras 3 segundos
  useEffect(() => {
    if (!showSecurityNotice) return;
    const timer = window.setTimeout(() => {
      setShowSecurityNotice(false);
    }, 3000);
    return () => window.clearTimeout(timer);
  }, [showSecurityNotice]);

  const currentDate = new Date().toISOString().split('T')[0];
  const studentName = user ? `${user.first_name} ${user.last_name}`.toUpperCase() : 'ESTUDIANTE UTP';
  const studentId = user ? user.email : 'ID: UTP-2026';

  const remainingDaysText = React.useMemo(() => {
    if (!expirationDate) return '7 días restantes';
    const utcStr = expirationDate.endsWith('Z') ? expirationDate : `${expirationDate}Z`;
    const diffMs = new Date(utcStr).getTime() - Date.now();
    const diffDays = Math.min(7, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    if (diffDays <= 0) return 'Vence hoy';
    if (diffDays === 1) return '1 día restante';
    return `${diffDays} días restantes`;
  }, [expirationDate]);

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

  // Re-render al cambiar página o escala y desplazar suavemente al inicio de la hoja
  useEffect(() => {
    if (pdfDoc) {
      renderPage(pageNum, pdfDoc, scale);
    }
  }, [pageNum, scale, pdfDoc, renderPage]);

  const goToPage = useCallback(
    (target: number) => {
      if (totalPages < 1) return;
      const clamped = Math.max(1, Math.min(target, totalPages));
      setPageNum(clamped);
      if (mainScrollRef.current) {
        mainScrollRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
    },
    [totalPages]
  );

  // Protección contra copias, detección instantánea (0ms) de capturas de pantalla y navegación por teclado
  useEffect(() => {
    let timeoutId: number | undefined;

    // Cambio síncrono directo en el DOM (0ms de latencia, vuelve a atenuarse tras 1 segundo)
    const activateWatermarkInstant = (durationMs = 1000) => {
      if (watermarkRef.current) {
        watermarkRef.current.style.transition = 'none';
        watermarkRef.current.style.opacity = '0.26';
      }
      setIsCaptureAttempt(true);
      if (timeoutId) window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        if (watermarkRef.current) {
          watermarkRef.current.style.transition = 'opacity 250ms ease-out';
          watermarkRef.current.style.opacity = '0.065';
        }
        setIsCaptureAttempt(false);
      }, durationMs);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Activar en 0ms apenas se presiona cualquier tecla modificadora de captura (Win/Meta, Shift, Ctrl, Alt, PrintScreen)
      if (
        e.key === 'PrintScreen' ||
        e.key === 'Meta' ||
        e.key === 'Shift' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.metaKey ||
        e.ctrlKey
      ) {
        activateWatermarkInstant(1000);
      }

      if (
        (e.ctrlKey || e.metaKey) &&
        ['s', 'p', 'u', 'c'].includes(e.key.toLowerCase())
      ) {
        e.preventDefault();
        return;
      }

      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        e.preventDefault();
        if (totalPages > 0) {
          setPageNum((prev) => Math.min(prev + 1, totalPages));
          mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
        }
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setPageNum((prev) => Math.max(prev - 1, 1));
        mainScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'PrintScreen') {
        activateWatermarkInstant(1000);
      }
    };

    // Cuando el cursor sale del visor (ej. hacia DevTools o barra de recortes) o la ventana pierde foco, activar en 0ms por 1s
    const handleWindowBlur = () => activateWatermarkInstant(1000);
    const handleMouseLeave = () => activateWatermarkInstant(1000);
    const handleVisibilityChange = () => {
      if (document.hidden) activateWatermarkInstant(1000);
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('keyup', handleKeyUp, { capture: true });
    window.addEventListener('blur', handleWindowBlur);
    document.addEventListener('mouseleave', handleMouseLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('keyup', handleKeyUp, { capture: true });
      window.removeEventListener('blur', handleWindowBlur);
      document.removeEventListener('mouseleave', handleMouseLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (timeoutId) window.clearTimeout(timeoutId);
    };
  }, [totalPages]);

  const handlePrevPage = () => {
    if (pageNum > 1) goToPage(pageNum - 1);
  };

  const handleNextPage = () => {
    if (pageNum < totalPages) goToPage(pageNum + 1);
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

  const readingProgressPercent = totalPages > 1 ? Math.round(((pageNum - 1) / (totalPages - 1)) * 100) : 100;

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => {
        e.preventDefault();
        if (watermarkRef.current) {
          watermarkRef.current.style.transition = 'none';
          watermarkRef.current.style.opacity = '0.26';
        }
        setIsCaptureAttempt(true);
        setTimeout(() => {
          if (watermarkRef.current) {
            watermarkRef.current.style.transition = 'opacity 250ms ease-out';
            watermarkRef.current.style.opacity = '0.065';
          }
          setIsCaptureAttempt(false);
        }, 1000);
      }}
      className="fixed inset-0 z-50 flex flex-col bg-[#0f172a] text-white select-none overflow-hidden"
    >
      {/* Sub-barra fija de Control de Lectura Protegida (Stitch UI) */}
      <header className="sticky top-0 z-40 w-full bg-[#070235] text-white shadow-xl border-b border-white/10">
        <div className="px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Izquierda: Regreso, Índice de páginas y Metadata */}
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-[#4e45d5] text-white transition-colors text-xs font-semibold shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Catálogo</span>
            </button>

            <button
              onClick={() => setShowSidebar((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg transition-colors text-xs font-semibold shrink-0 cursor-pointer ${
                showSidebar ? 'bg-[#4e45d5] text-white' : 'bg-white/10 hover:bg-white/20 text-indigo-200'
              }`}
              title="Mostrar/Ocultar índice de páginas"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Páginas</span>
            </button>

            <div className="flex flex-col min-w-0 pl-1">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen className="w-4 h-4 text-indigo-300 shrink-0" />
                <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-xs md:max-w-md lg:max-w-lg">
                  {bookTitle}
                </h1>
              </div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#d1fae5] text-[#065f46] text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#059669] animate-pulse"></span>
                  Préstamo Activo: {remainingDaysText}
                </span>
                <span className="hidden md:inline text-[11px] text-indigo-200">
                  SIUTP • Colección Digital Autorizada
                </span>
              </div>
            </div>
          </div>

          {/* Derecha: Salida Segura */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={onClose}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-rose-600 text-white transition-colors text-xs font-semibold cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cerrar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Área Central de Lectura */}
      <div className="flex-1 flex overflow-hidden relative bg-[#0b0f19]">
        {/* Barra Lateral de Navegación Rápida de Páginas */}
        {showSidebar && (
          <aside className="w-60 bg-[#070235]/95 backdrop-blur-md border-r border-white/10 p-4 flex flex-col gap-3 text-xs z-30 animate-in slide-in-from-left duration-200">
            <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-indigo-300" />
                <span className="font-bold text-white uppercase tracking-wider text-[11px]">
                  Índice de Páginas ({totalPages})
                </span>
              </div>
              <button
                onClick={() => setShowSidebar(false)}
                className="text-white/60 hover:text-white p-1 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((p) => {
                const isCurrent = p === pageNum;
                return (
                  <button
                    key={p}
                    onClick={() => goToPage(p)}
                    className={`w-full text-left px-3 py-2 rounded-lg font-medium flex items-center justify-between transition-all cursor-pointer ${
                      isCurrent
                        ? 'bg-[#4e45d5] text-white shadow-sm font-bold'
                        : 'text-indigo-200 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <span>Página {p}</span>
                    {isCurrent && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-white/20 text-white">
                        Actual
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </aside>
        )}

        {/* Botón Lateral Flotante Izquierdo (Página Anterior) */}
        {!loading && !errorMessage && totalPages > 1 && (
          <button
            onClick={handlePrevPage}
            disabled={pageNum <= 1}
            title="Página anterior (←)"
            className="hidden md:flex fixed left-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-[#070235]/80 hover:bg-[#4e45d5] disabled:opacity-20 disabled:hover:bg-[#070235]/80 text-white border border-white/15 shadow-2xl items-center justify-center transition-all hover:scale-105 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
        )}

        {/* Botón Lateral Flotante Derecho (Página Siguiente) */}
        {!loading && !errorMessage && totalPages > 1 && (
          <button
            onClick={handleNextPage}
            disabled={pageNum >= totalPages}
            title="Página siguiente (→)"
            className="hidden md:flex fixed right-6 top-1/2 -translate-y-1/2 z-30 w-11 h-11 rounded-full bg-[#070235]/80 hover:bg-[#4e45d5] disabled:opacity-20 disabled:hover:bg-[#070235]/80 text-white border border-white/15 shadow-2xl items-center justify-center transition-all hover:scale-105 cursor-pointer disabled:cursor-not-allowed"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        )}

        {/* Lienzo del Documento con Marca de Agua Adaptativa */}
        <main
          ref={mainScrollRef}
          className="flex-1 overflow-auto p-4 sm:p-8 pb-24 flex justify-center items-start relative"
        >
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
            <article className="relative bg-white rounded-xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.85)] overflow-hidden transition-all duration-200">
              {/*
                Capa de Marca de Agua Diagonal Forense Adaptativa (0ms Latency via DOM Ref):
                - En lectura normal mantiene opacidad suave (0.065) y 3 líneas compactas que nunca se cortan.
                - Al presionar cualquier tecla de captura (Win, Shift, Ctrl, PrintScreen) o sacar el cursor hacia
                  DevTools/Recortes, salta síncronamente en 0ms a opacidad 0.26 antes de que el SO congele la pantalla.
              */}
              <svg
                ref={watermarkRef}
                viewBox="0 0 800 1100"
                preserveAspectRatio="xMidYMid slice"
                style={{ opacity: isCaptureAttempt ? 0.26 : 0.065 }}
                className="absolute inset-0 w-full h-full pointer-events-none select-none z-20 mix-blend-multiply"
              >
                {[230, 550, 870].map((yPos) => (
                  <g key={yPos} transform={`rotate(-32 400 ${yPos})`}>
                    <text
                      x="400"
                      y={yPos - 18}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontFamily="Inter, system-ui, sans-serif"
                      fontSize="12"
                      fontWeight="800"
                      letterSpacing="2"
                    >
                      COPIA AUTORIZADA UTP — SIUTP REPOSITORIO DIGITAL
                    </text>
                    <text
                      x="400"
                      y={yPos}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontFamily="Inter, system-ui, sans-serif"
                      fontSize="12.5"
                      fontWeight="900"
                      letterSpacing="1.8"
                    >
                      {`ESTUDIANTE: ${studentName} — CORREO: ${studentId}`}
                    </text>
                    <text
                      x="400"
                      y={yPos + 18}
                      textAnchor="middle"
                      fill="#0f172a"
                      fontFamily="Inter, system-ui, sans-serif"
                      fontSize="11"
                      fontWeight="700"
                      letterSpacing="1.8"
                    >
                      {`FECHA: ${currentDate} — PROHIBIDA SU REPRODUCCIÓN (LEY 15 DE 1994)`}
                    </text>
                  </g>
                ))}
              </svg>

              {/* Lienzo Canvas HTML5 */}
              <canvas ref={canvasRef} className="block max-w-full h-auto" />
            </article>
          )}

          {/* Barra Inferior Flotante Unificada (Navegación de Páginas, Slider, Zoom y Pantalla Completa) */}
          {!loading && !errorMessage && totalPages > 0 && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 bg-[#070235]/95 backdrop-blur-md border border-white/15 shadow-2xl rounded-2xl px-3.5 py-2 flex items-center gap-2 sm:gap-2.5 max-w-[96vw]">
              <button
                onClick={() => goToPage(1)}
                disabled={pageNum <= 1}
                className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
                title="Primera página"
              >
                <ChevronsLeft className="w-4 h-4" />
              </button>
              <button
                onClick={handlePrevPage}
                disabled={pageNum <= 1}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#4e45d5] text-white text-xs font-semibold disabled:opacity-30 flex items-center gap-1 transition-colors cursor-pointer"
                title="Página anterior (←)"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Anterior</span>
              </button>

              {/* Slider interactivo y entrada directa de página */}
              <div className="flex items-center gap-2 px-1">
                <input
                  type="range"
                  min={1}
                  max={totalPages}
                  value={pageNum}
                  onChange={(e) => goToPage(parseInt(e.target.value))}
                  className="hidden sm:block w-24 md:w-32 accent-[#4e45d5] cursor-pointer h-1.5 bg-white/20 rounded-lg"
                  title={`Deslizar a página (${readingProgressPercent}%)`}
                />
                <div className="flex items-center gap-1 text-xs font-semibold whitespace-nowrap">
                  <span className="text-[11px] text-indigo-200 hidden sm:inline">Pág.</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={pageNum}
                    onChange={(e) => {
                      const val = parseInt(e.target.value);
                      if (val >= 1 && val <= totalPages) goToPage(val);
                    }}
                    className="w-8 h-6 text-center rounded bg-white/15 text-white font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#4e45d5]"
                  />
                  <span className="text-indigo-200 text-xs font-mono">/ {totalPages}</span>
                </div>
              </div>

              <button
                onClick={handleNextPage}
                disabled={pageNum >= totalPages}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-[#4e45d5] text-white text-xs font-semibold disabled:opacity-30 flex items-center gap-1 transition-colors cursor-pointer"
                title="Página siguiente (→)"
              >
                <span className="hidden md:inline">Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => goToPage(totalPages)}
                disabled={pageNum >= totalPages}
                className="p-1.5 rounded-lg text-indigo-200 hover:text-white hover:bg-white/10 disabled:opacity-30 transition-colors cursor-pointer"
                title="Última página"
              >
                <ChevronsRight className="w-4 h-4" />
              </button>

              <span className="w-px h-5 bg-white/20 mx-0.5"></span>

              {/* Controles de Zoom y Pantalla Completa */}
              <div className="flex items-center gap-1">
                <button
                  onClick={handleZoomOut}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-indigo-200 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                  title="Reducir Zoom"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-xs font-mono w-10 text-center text-indigo-200 select-none">
                  {Math.round(scale * 100)}%
                </span>
                <button
                  onClick={handleZoomIn}
                  className="w-7 h-7 flex items-center justify-center rounded-lg text-indigo-200 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
                  title="Aumentar Zoom"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={toggleFullscreen}
                  className="w-7 h-7 hidden sm:flex items-center justify-center rounded-lg text-indigo-200 hover:text-white hover:bg-white/15 transition-colors cursor-pointer ml-0.5"
                  title="Pantalla Completa"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          )}

          {/* Toast / Aviso Flotante de Seguridad UTP Ocultable */}
          {showSecurityNotice ? (
            <div className="fixed bottom-4 right-4 z-40 bg-[#070235]/95 backdrop-blur-md border border-white/20 shadow-2xl rounded-xl p-3 flex items-start gap-2.5 max-w-xs sm:max-w-sm animate-in fade-in duration-200">
              <Shield className="w-4 h-4 text-[#85f8c4] shrink-0 mt-0.5" />
              <span className="text-[11px] text-indigo-100 leading-tight flex-1">
                <strong>AVISO DE SEGURIDAD UTP:</strong> Captura de pantalla y menú contextual restringidos por política institucional SIUTP.
              </span>
              <button
                onClick={() => setShowSecurityNotice(false)}
                className="text-indigo-300 hover:text-white p-0.5 rounded hover:bg-white/10 transition-colors cursor-pointer shrink-0"
                title="Ocultar aviso de seguridad"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowSecurityNotice(true)}
              className="fixed bottom-4 right-4 z-40 w-9 h-9 rounded-full bg-[#070235]/90 hover:bg-[#4e45d5] border border-white/20 shadow-xl flex items-center justify-center text-[#85f8c4] transition-all cursor-pointer"
              title="Mostrar aviso de seguridad UTP"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}
        </main>
      </div>
    </div>
  );
};
