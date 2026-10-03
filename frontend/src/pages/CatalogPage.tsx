import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { catalogService, type Book, type Category } from '../services/catalogService';
import { loansService, type Loan } from '../services/loansService';
import { useAuth } from '../context/AuthContext';
import { BookCard } from '../components/BookCard';
import { ProtectedViewer } from '../components/ProtectedViewer';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Spinner } from '../components/ui/spinner';
import { Search, Filter, BookOpen, RefreshCw } from 'lucide-react';

export const CatalogPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // Estados del catálogo
  const [books, setBooks] = useState<Book[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [myLoans, setMyLoans] = useState<Loan[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [onlyAvailable, setOnlyAvailable] = useState<boolean>(false);

  // Estados de acciones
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

  // 2. Cargar Préstamos del usuario para verificar cuáles ya tiene prestados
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

  // Solicitar Préstamo
  const handleRequestLoan = async (book: Book) => {
    if (!isAuthenticated) {
      setFeedbackMsg({
        type: 'destructive',
        text: 'Debes iniciar sesión para solicitar préstamos de libros.',
      });
      return;
    }

    setActionLoadingId(book.id);
    setFeedbackMsg(null);

    try {
      await loansService.requestLoan(book.id);
      setFeedbackMsg({
        type: 'success',
        text: `¡Préstamo otorgado con éxito para "${book.title}"! Ya puedes abrir el visor protegido.`,
      });
      // Actualizar préstamos y catálogo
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
      // Obtener Presigned URL temporal de 60 segundos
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Banner Superior */}
      <div className="bg-gradient-to-r from-indigo-900 to-indigo-800 rounded-2xl p-6 sm:p-8 text-white shadow-md mb-8">
        <div className="max-w-3xl">
          <span className="text-xs uppercase tracking-widest text-indigo-300 font-bold">
            Acervo Bibliográfico Digital UTP
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-1 mb-2 text-white">
            Catálogo Interactivo de Textos y Tesis
          </h1>
          <p className="text-xs sm:text-sm text-indigo-100">
            Explora títulos de ingeniería y ciencias aplicadas. Solicita préstamos activos y
            disfruta de lectura protegida en línea conforme a la Ley de Derechos de Autor.
          </p>
        </div>
      </div>

      {/* Alertas de Notificación */}
      {feedbackMsg && (
        <div className="mb-6">
          <Alert
            variant={feedbackMsg.type}
            title={feedbackMsg.type === 'success' ? 'Operación Exitosa' : 'Aviso del Sistema'}
          >
            {feedbackMsg.text}
          </Alert>
        </div>
      )}

      {/* Barra de Filtros y Búsqueda */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs mb-8 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
            <Input
              placeholder="Buscar por título, autor, editorial o ISBN (ej. Cálculo, Redes, 978...)"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 text-sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-3 py-2 rounded-lg cursor-pointer hover:bg-slate-100">
              <input
                type="checkbox"
                checked={onlyAvailable}
                onChange={(e) => setOnlyAvailable(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Solo disponibles</span>
            </label>

            <Button
              variant="outline"
              size="sm"
              onClick={fetchBooks}
              className="gap-1.5"
              title="Actualizar catálogo"
            >
              <RefreshCw className="w-4 h-4" />
            </Button>
          </div>
        </div>

        {/* Píldoras de Categorías */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
          <Filter className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <button
            onClick={() => setSelectedCategory(null)}
            className={`px-3 py-1.5 rounded-full font-medium transition-all shrink-0 cursor-pointer ${
              selectedCategory === null
                ? 'bg-indigo-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Todas las áreas
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-full font-medium transition-all shrink-0 cursor-pointer ${
                selectedCategory === cat.id
                  ? 'bg-indigo-700 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>
      </div>

      {/* Grid de Libros */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
          <Spinner size="lg" />
          <p className="text-sm font-medium">Buscando ejemplares en el catálogo...</p>
        </div>
      ) : books.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8">
          <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No se encontraron libros</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
            Intenta con otros términos de búsqueda o selecciona otra categoría temática.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
          {books.map((book) => {
            const hasLoan = activeBorrowedBookMap.has(book.id);
            return (
              <BookCard
                key={book.id}
                book={book}
                hasActiveLoan={hasLoan}
                onRequestLoan={handleRequestLoan}
                onOpenReader={handleOpenReader}
                isActionLoading={actionLoadingId === book.id}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
