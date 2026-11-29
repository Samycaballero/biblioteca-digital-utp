import React, { useState, useEffect, useCallback } from 'react';
import { loansService, type Loan } from '../services/loansService';
import { catalogService, type Book } from '../services/catalogService';
import { ProtectedViewer } from '../components/ProtectedViewer';
import { Spinner } from '../components/ui/spinner';
import {
  BookMarked,
  Eye,
  RotateCcw,
  Clock,
  Calendar,
  CheckCircle2,
  AlertCircle,
  Shield,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { Link } from 'react-router-dom';

export const MyLoansPage: React.FC = () => {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [booksMap, setBooksMap] = useState<Map<string, Book>>(new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(null);

  // Estado del visor protegido
  const [viewerTicket, setViewerTicket] = useState<{
    url: string;
    title: string;
    expirationDate?: string;
  } | null>(null);

  const loadLoans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loansService.getMyLoans();
      setLoans(data);

      const uniqueBookIds = Array.from(new Set(data.map((l) => l.book_id)));
      const bookPromises = uniqueBookIds.map(async (id) => {
        try {
          return await catalogService.getBookById(id);
        } catch {
          return null;
        }
      });

      const fetchedBooks = await Promise.all(bookPromises);
      const bMap = new Map<string, Book>();
      fetchedBooks.forEach((b) => {
        if (b) bMap.set(b.id, b);
      });
      setBooksMap(bMap);
    } catch (err) {
      console.error('Error cargando préstamos:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLoans();
  }, [loadLoans]);

  const handleOpenViewer = async (loan: Loan) => {
    setActionLoadingId(loan.id);
    setFeedback(null);
    try {
      const ticketRes = await loansService.getEphemeralTicket(loan.id);
      const book = booksMap.get(loan.book_id);
      setViewerTicket({
        url: ticketRes.ticket_url,
        title: book?.title || 'Documento Académico UTP',
        expirationDate: ticketRes.expiration_date || loan.expiration_date,
      });
    } catch (err: any) {
      console.error('Error obteniendo ticket efímero:', err);
      const detail = err.response?.data?.detail || 'No se pudo emitir el enlace criptográfico de lectura.';
      setFeedback({ type: 'destructive', text: detail });
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleReturnLoan = async (loanId: string) => {
    setActionLoadingId(loanId);
    setFeedback(null);
    try {
      const res = await loansService.returnLoan(loanId);
      setFeedback({
        type: 'success',
        text: res.message || 'Libro devuelto satisfactoriamente al catálogo.',
      });
      await loadLoans();
    } catch (err: any) {
      console.error('Error devolviendo libro:', err);
      const detail = err.response?.data?.detail || 'Error al procesar la devolución.';
      setFeedback({ type: 'destructive', text: detail });
    } finally {
      setActionLoadingId(null);
    }
  };

  if (viewerTicket) {
    return (
      <ProtectedViewer
        accessTicketUrl={viewerTicket.url}
        bookTitle={viewerTicket.title}
        expirationDate={viewerTicket.expirationDate}
        onClose={() => setViewerTicket(null)}
      />
    );
  }

  const getRemainingDaysLabel = (expirationDateStr: string) => {
    const utcStr = expirationDateStr.endsWith('Z') ? expirationDateStr : `${expirationDateStr}Z`;
    const diffMs = new Date(utcStr).getTime() - Date.now();
    const diffDays = Math.min(7, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
    if (diffDays <= 0) return 'Vence hoy';
    if (diffDays === 1) return '1 día restante';
    return `${diffDays} días restantes`;
  };

  return (
    <div className="w-full min-h-screen bg-[#f8fafc] py-8">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Cabecera de la sección */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#eff4ff] text-[#4e45d5] mb-2 uppercase tracking-wide">
              <Shield className="w-3 h-3" />
              Gestión Personal de Préstamos
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1e1b4b] my-0">
              Mis Préstamos Digitales
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Consulta tus títulos en curso, vigencias reglamentarias y accede al visor protegido mediante DRM.
            </p>
          </div>

          <Link
            to="/catalog"
            className="px-4 py-2 bg-white hover:bg-slate-50 text-[#1e1b4b] border border-slate-200 text-xs font-semibold rounded-lg shadow-xs flex items-center gap-1.5 transition-colors"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Explorar Catálogo</span>
          </Link>
        </div>

        {/* Notificaciones */}
        {feedback && (
          <div
            className={`p-3.5 rounded-xl text-xs font-medium flex items-center gap-2.5 mb-6 ${
              feedback.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                : 'bg-rose-50 text-rose-800 border border-rose-200'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="flex-1">{feedback.text}</span>
          </div>
        )}

        {/* Lista de préstamos */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
            <Spinner className="w-8 h-8 text-[#4e45d5]" />
            <p className="text-xs font-medium">Sincronizando tus préstamos activos con el SIUTP...</p>
          </div>
        ) : loans.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs max-w-lg mx-auto">
            <div className="w-16 h-16 rounded-full bg-indigo-50 flex items-center justify-center text-[#4e45d5] mx-auto mb-3">
              <BookMarked className="w-8 h-8" />
            </div>
            <h3 className="text-base font-bold text-slate-900">No tienes préstamos activos</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-5">
              Explora el catálogo universitario de la UTP y solicita un libro digital para comenzar a leer.
            </p>
            <Link
              to="/catalog"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#4e45d5] hover:bg-[#1e1b4b] text-white text-xs font-semibold rounded-lg shadow-sm transition-all"
            >
              <span>Ver Catálogo Bibliográfico</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {loans.map((loan) => {
              const book = booksMap.get(loan.book_id);
              const isLoanActive = loan.status === 'ACTIVE';

              return (
                <div
                  key={loan.id}
                  className="bg-white rounded-xl p-5 border border-slate-200/80 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-4">
                    <div className="w-12 h-16 bg-gradient-to-br from-[#1e1b4b] to-[#4e45d5] rounded-lg flex items-center justify-center text-white shrink-0 shadow-xs">
                      <BookOpen className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                            isLoanActive
                              ? 'bg-[#d1fae5] text-[#065f46]'
                              : loan.status === 'RETURNED'
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-[#fee2e2] text-[#991b1b]'
                          }`}
                        >
                          {isLoanActive ? 'Préstamo Activo' : loan.status === 'RETURNED' ? 'Devuelto' : 'Expirado'}
                        </span>
                        {isLoanActive && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-[#4e45d5] border border-indigo-200/60">
                            {getRemainingDaysLabel(loan.expiration_date)}
                          </span>
                        )}
                        {book?.category && (
                          <span className="text-[11px] text-[#4e45d5] font-bold uppercase">
                            {book.category.name}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {book?.title || 'Libro del Catálogo UTP'}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5 text-slate-400" />
                          Préstamo: {new Date(loan.loan_date).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          Vigencia hasta: {new Date(loan.expiration_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    {isLoanActive ? (
                      <>
                        <button
                          onClick={() => handleReturnLoan(loan.id)}
                          disabled={actionLoadingId === loan.id}
                          className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-slate-50 rounded-lg border border-slate-200 transition-colors flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Devolver</span>
                        </button>

                        <button
                          onClick={() => handleOpenViewer(loan)}
                          disabled={actionLoadingId === loan.id}
                          className="px-4 py-2 text-xs font-semibold bg-[#4e45d5] hover:bg-[#1e1b4b] text-white rounded-lg shadow-xs transition-all flex items-center gap-1.5"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Leer en Visor</span>
                        </button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                        <span>Préstamo Concluido</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
