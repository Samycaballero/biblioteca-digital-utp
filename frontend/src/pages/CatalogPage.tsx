import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { catalogService, type Book, type Category } from '../services/catalogService';
import { loansService, type Loan } from '../services/loansService';
import { useAuth } from '../context/AuthContext';
import { BookCard } from '../components/BookCard';
import { ProtectedViewer } from '../components/ProtectedViewer';
import { Spinner } from '../components/ui/spinner';
import {
  Search,
  X,
  ArrowRight,
  Shield,
  BookOpen,
  Lock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';

export const CatalogPage: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  // Estados del catálogo
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [myLoans, setMyLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<string>('relevant');

  // Estados de modal de confirmación de préstamo (Stitch UI)
  const [loanModalBook, setLoanModalBook] = useState<Book | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'destructive'; text: string } | null>(null);

  // Estados del Visor Protegido
  const [activeViewerTicket, setActiveViewerTicket] = useState<{ url: string; title: string } | null>(null);

  // 1. Cargar Categorías
  useEffect(() => {
    catalogService
      .getCategories()
      .then(setCategories)
      .catch((err) => console.error('Error cargando categorías:', err));
  }, []);

  // 2. Cargar Préstamos del usuario
  const fetchMyLoans = useCallback(async () => {
    if (!isAuthenticated) return;
    try {
      const loans = await loansService.getMyLoans();
      setMyLoans(loans);
    } catch (err) {
      console.error('Error cargando préstamos activos:', err);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchMyLoans();
  }, [fetchMyLoans]);

  // Mapa de libros en préstamo activo por este usuario
  const activeBorrowedBookMap = useMemo(() => {
    const map = new Map<string, string>(); // book_id -> loan_id
    myLoans.forEach((loan) => {
      if (loan.status === 'ACTIVE') {
        map.set(loan.book_id, loan.id);
      }
    });
    return map;
  }, [myLoans]);

  // 3. Cargar Libros con Debounce (300ms)
  const fetchBooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await catalogService.getBooks({
        query: searchQuery.trim() || undefined,
        category_id: selectedCategory || undefined,
        is_available: onlyAvailable ? true : undefined,
        limit: 50,
      });
      setBooks(res.items);
    } catch (err) {
      console.error('Error cargando libros:', err);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, onlyAvailable]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchBooks();
    }, 300);

    return () => clearTimeout(timer);
  }, [fetchBooks]);

  // Solicitar Préstamo (Apertura de Modal)
  const handleOpenLoanModal = (book: Book) => {
    if (!isAuthenticated) {
      setFeedbackMsg({
        type: 'destructive',
        text: 'Debes iniciar sesión con tu cuenta institucional UTP para solicitar préstamos.',
      });
      return;
    }
    setLoanModalBook(book);
  };

  // Confirmar Préstamo desde Modal
  const handleConfirmLoan = async () => {
    if (!loanModalBook) return;
    const book = loanModalBook;
    setActionLoadingId(book.id);
    setFeedbackMsg(null);

    try {
      await loansService.requestLoan(book.id);
      setFeedbackMsg({
        type: 'success',
        text: `¡Préstamo otorgado con éxito para "${book.title}"! Ya está disponible en tus lecturas.`,
      });
      setLoanModalBook(null);
      await fetchMyLoans();
      await fetchBooks();
    } catch (err: any) {
      console.error('Error solicitando préstamo:', err);
      const detail = err.response?.data?.detail || 'No se pudo procesar la solicitud de préstamo.';
      setFeedbackMsg({ type: 'destructive', text: detail });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Abrir Visor Protegido
  const handleOpenReader = async (book: Book) => {
    const loanId = activeBorrowedBookMap.get(book.id);
    if (!loanId) return;

    setActionLoadingId(book.id);
    setFeedbackMsg(null);

    try {
      const ticketRes = await loansService.getEphemeralTicket(loanId);
      setActiveViewerTicket({
        url: ticketRes.ticket_url,
        title: book.title,
      });
    } catch (err: any) {
      console.error('Error emitiendo ticket de lectura:', err);
      const detail = err.response?.data?.detail || 'No se pudo generar el ticket efímero de lectura.';
      setFeedbackMsg({ type: 'destructive', text: detail });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Libros ordenados según selección
  const sortedBooks = useMemo(() => {
    const list = [...books];
    if (sortBy === 'recent') {
      return list.sort((a, b) => (b.publication_year || 0) - (a.publication_year || 0));
    }
    if (sortBy === 'requested') {
      return list.sort((a, b) => Number(b.is_available) - Number(a.is_available));
    }
    return list;
  }, [books, sortBy]);

  // Si el visor protegido está activo, renderizar en pantalla completa
  if (activeViewerTicket) {
    return (
      <ProtectedViewer
        accessTicketUrl={activeViewerTicket.url}
        bookTitle={activeViewerTicket.title}
        onClose={() => setActiveViewerTicket(null)}
      />
    );
  }

  return (
    <div className="w-full flex flex-col min-h-screen bg-[#f8fafc]">
      {/* Modal Interactivo de Solicitud de Préstamo (Stitch UI) */}
      {loanModalBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f172a]/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full p-6 flex flex-col gap-4 border border-slate-100">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-indigo-50 flex items-center justify-center text-[#4e45d5]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-900 line-clamp-1">
                    {loanModalBook.title}
                  </h3>
                  <span className="text-xs text-slate-500">
                    {loanModalBook.authors?.map((a) => a.full_name).join(', ') || 'Autor UTP'}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setLoanModalBook(null)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-[#eff4ff] p-4 rounded-xl flex flex-col gap-2 text-xs text-slate-700">
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Vigencia reglamentaria:</span>
                <span className="font-bold text-[#1e1b4b]">7 Días Hábiles</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Formato:</span>
                <span className="font-semibold text-[#4e45d5]">Visor Seguro DRM (Canvas HTML5)</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-500">Estudiante solicitante:</span>
                <span className="font-semibold text-slate-900">
                  {user ? `${user.first_name} ${user.last_name}` : 'Estudiante UTP'}
                </span>
              </div>
            </div>

            <div className="flex items-start gap-2.5 text-xs text-slate-600 bg-amber-50/70 p-3 rounded-xl border border-amber-200/50">
              <Shield className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                El documento cargará automáticamente una marca de agua forense intransferible con su cédula/correo universitario conforme a la <strong>Ley 15 de 1994</strong>.
              </span>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setLoanModalBook(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancelar
              </button>
              <button
                onClick={handleConfirmLoan}
                disabled={actionLoadingId === loanModalBook.id}
                className="px-5 py-2.5 bg-[#4e45d5] hover:bg-[#1e1b4b] text-white text-xs font-semibold rounded-lg shadow-md transition-all flex items-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{actionLoadingId === loanModalBook.id ? 'Confirmando...' : 'Confirmar Préstamo'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hero & Buscador Central Institucional (Stitch UI) */}
      <section className="relative w-full bg-gradient-to-b from-[#1e1b4b] via-[#1e1b4b] to-[#f8fafc] px-4 sm:px-6 lg:px-8 pt-10 pb-12 text-white">
        {/* Geometría de fondo técnica sutil */}
        <div className="absolute inset-0 opacity-10 pointer-events-none overflow-hidden">
          <svg className="w-full h-full" fill="none" preserveAspectRatio="none" viewBox="0 0 1000 400">
            <path d="M0,100 Q250,20 500,100 T1000,100 L1000,400 L0,400 Z" fill="currentColor" />
            <circle cx="850" cy="120" r="160" stroke="currentColor" strokeDasharray="8 8" strokeWidth="1.5" />
            <circle cx="150" cy="220" r="110" stroke="currentColor" strokeWidth="1" />
          </svg>
        </div>

        <div className="relative max-w-7xl mx-auto flex flex-col items-center text-center gap-4">
          {/* Tag de Categoría Institucional */}
          <div className="inline-flex items-center gap-2 px-3 py-1 bg-indigo-900/60 border border-indigo-400/30 backdrop-blur-md rounded-full text-indigo-200 text-[11px] font-bold tracking-wider uppercase">
            <span className="w-2 h-2 rounded-full bg-[#85f8c4] animate-pulse"></span>
            Repositorio Académico Oficial SIUTP 2026
          </div>

          {/* Título Principal */}
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white max-w-3xl">
            Catálogo Bibliográfico Universitario
          </h1>

          <p className="text-sm sm:text-base text-indigo-100/90 max-w-2xl leading-relaxed">
            Acceso exclusivo a textos académicos, investigaciones y libros protegidos para la comunidad UTP. Consulta en tiempo real de disponibilidad física y digital.
          </p>

          {/* Caja de Búsqueda Prominente */}
          <div className="w-full max-w-4xl mt-3">
            <div className="bg-white rounded-xl shadow-xl p-1.5 sm:p-2 flex flex-col sm:flex-row items-center gap-2 transition-shadow focus-within:shadow-2xl border border-white/20">
              <div className="flex items-center gap-2.5 w-full px-3 text-slate-800">
                <Search className="w-5 h-5 text-[#4e45d5] shrink-0" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por título, autor, ISBN, materia o código UTP (ej. Estructuras de Datos, Tanenbaum)..."
                  className="w-full bg-transparent border-0 outline-none text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 py-2.5"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="text-slate-400 hover:text-slate-600 p-1"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                onClick={() => fetchBooks()}
                className="w-full sm:w-auto px-6 py-2.5 bg-[#4e45d5] hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 shrink-0 transition-all shadow-md"
              >
                <span>Buscar</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Pills de Categorías en Cuadrícula Fluida (Wrap sin cortes ni truncamiento) */}
          <div className="w-full max-w-5xl mt-4 flex flex-wrap items-center justify-center gap-2.5 px-4">
            <button
              onClick={() => setSelectedCategory(null)}
              className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs ${
                selectedCategory === null
                  ? 'bg-[#4e45d5] text-white shadow-md ring-2 ring-white/80 scale-105'
                  : 'bg-white/95 hover:bg-white text-slate-800 hover:text-[#4e45d5] hover:shadow-sm'
              }`}
            >
              Todos los Títulos
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(selectedCategory === cat.id ? null : cat.id)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-all cursor-pointer shadow-xs ${
                  selectedCategory === cat.id
                    ? 'bg-[#4e45d5] text-white shadow-md ring-2 ring-white/80 scale-105'
                    : 'bg-white/95 hover:bg-white text-slate-800 hover:text-[#4e45d5] hover:shadow-sm'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Alerta de Feedback (si existe) */}
      {feedbackMsg && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-4 w-full">
          <div
            className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2.5 ${
              feedbackMsg.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {feedbackMsg.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="flex-1">{feedbackMsg.text}</span>
            <button onClick={() => setFeedbackMsg(null)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Barra de Filtros y Estadísticas de Inventario */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-white rounded-xl p-4 shadow-xs border border-slate-100">
          <div className="flex items-center gap-2 text-xs sm:text-sm">
            <span className="font-bold text-lg text-[#1e1b4b]">{sortedBooks.length}</span>
            <span className="text-slate-600">títulos indexados en el catálogo central</span>
            <span className="hidden lg:inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-[#e5eeff] text-indigo-900">
              Campus Central Dr. Víctor Levi Sasso
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4 w-full sm:w-auto justify-between sm:justify-end">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="w-4 h-4 rounded text-[#4e45d5] focus:ring-indigo-500 cursor-pointer"
              />
              <span className="text-xs text-slate-700 font-medium">Solo disponibles para préstamo</span>
            </label>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 hidden md:inline">Ordenar por:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-[#eff4ff] text-xs font-semibold text-slate-800 px-3 py-1.5 rounded-lg outline-none cursor-pointer border border-indigo-100"
              >
                <option value="relevant">Más relevantes</option>
                <option value="recent">Recientes</option>
                <option value="requested">Más solicitados</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Grid de Libros */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 flex-1">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 gap-3">
            <Spinner className="w-8 h-8 text-[#4e45d5]" />
            <span className="text-xs text-slate-500">Consultando catálogo bibliográfico en tiempo real...</span>
          </div>
        ) : sortedBooks.length === 0 ? (
          <div className="bg-white rounded-xl p-12 text-center shadow-xs border border-slate-100 max-w-lg mx-auto">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-sm text-slate-800">No se encontraron títulos bibliográficos</h3>
            <p className="text-xs text-slate-500 mt-1">
              Prueba modificando los términos de búsqueda o limpiando el filtro de categorías.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {sortedBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                hasActiveLoan={activeBorrowedBookMap.has(book.id)}
                onRequestLoan={handleOpenLoanModal}
                onOpenReader={handleOpenReader}
                isActionLoading={actionLoadingId === book.id}
              />
            ))}
          </div>
        )}
      </section>

      {/* Banner de Regulaciones Institucionales (Stitch UI) */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-10">
        <div className="bg-[#eff4ff] border border-indigo-100 rounded-2xl p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#1e1b4b] text-white flex items-center justify-center shrink-0 shadow-xs">
              <Shield className="w-5 h-5 text-[#85f8c4]" />
            </div>
            <div>
              <h4 className="font-bold text-xs sm:text-sm text-[#1e1b4b]">
                Regulaciones de Consulta y Préstamos Digitales Temporales (SIUTP)
              </h4>
              <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                Préstamos digitales temporales por <strong>7 días renovables</strong> según cupo bibliográfico activo. Lectura segura mediante el visor protegido HTML5 de la UTP, sin descargas locales para protección estricta de derechos de autor (<strong>Ley 15 de 1994</strong> de la República de Panamá).
              </p>
            </div>
          </div>
          <a
            href="#regulaciones"
            className="text-xs font-bold text-[#4e45d5] hover:text-[#1e1b4b] whitespace-nowrap flex items-center gap-1.5 transition-colors"
          >
            <span>Manual de Préstamo</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </section>

      {/* Footer Institucional UTP (Stitch UI) */}
      <footer className="w-full bg-[#1e1b4b] text-slate-300 text-xs py-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <h5 className="font-bold text-white text-xs uppercase tracking-wider mb-2">
              Biblioteca Digital UTP
            </h5>
            <p className="text-[11px] text-indigo-200/80 leading-relaxed">
              Acceso a bibliografía técnica, revistas arbitradas, repositorios de tesis y colecciones académicas indexadas al servicio de la comunidad universitaria.
            </p>
          </div>
          <div>
            <h5 className="font-bold text-white text-xs uppercase tracking-wider mb-2">
              Marco Jurídico Institucional
            </h5>
            <p className="text-[11px] text-indigo-200/80 leading-relaxed">
              Plataforma en estricto cumplimiento con la <strong>Ley 15 de 1994</strong> (Derecho de Autor de la República de Panamá) y salvaguarda de confidencialidad conforme a la <strong>Ley 81 de 2019</strong> (Protección de Datos Personales).
            </p>
          </div>
          <div>
            <h5 className="font-bold text-white text-xs uppercase tracking-wider mb-2">
              Asistencia y Red Universitaria
            </h5>
            <p className="text-[11px] text-indigo-200/80 leading-relaxed">
              Mesa de Ayuda SIUTP • Red del Sistema de Bibliotecas SIUTP • Guías de Usuario y Préstamo Digital.
            </p>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between text-[11px] text-indigo-300/70 gap-2">
          <span>© 2026 Universidad Tecnológica de Panamá (UTP). Todos los derechos reservados.</span>
          <span>Campus Central Dr. Víctor Levi Sasso • República de Panamá</span>
        </div>
      </footer>
    </div>
  );
};
