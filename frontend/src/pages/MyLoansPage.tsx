import React, { useState, useEffect, useCallback } from 'react';
import { loansService, type Loan } from '../services/loansService';
import { catalogService, type Book } from '../services/catalogService';
import { ProtectedViewer } from '../components/ProtectedViewer';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { Spinner } from '../components/ui/spinner';
import { BookMarked, Eye, RotateCcw, Clock, Calendar, CheckCircle2 } from 'lucide-react';

export const MyLoansPage: React.FC = () => {
  const [loans, setLoans] = useState<Loan[]>([]);
  const [booksMap, setBooksMap] = useState<Map<string, Book>>(new Map());
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'destructive'; text: string } | null>(null);

  // Estado del visor protegido
  const [viewerTicket, setViewerTicket] = useState<{ url: string; title: string } | null>(null);

  const loadLoans = useCallback(async () => {
    setLoading(true);
    try {
      const data = await loansService.getMyLoans();
      setLoans(data);

      // Cargar información de libros asociados para títulos y detalles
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

  // Manejar apertura de lectura protegida
  const handleOpenViewer = async (loan: Loan) => {
    setActionLoadingId(loan.id);
    setFeedback(null);
    try {
      const ticketRes = await loansService.getEphemeralTicket(loan.id);
      const book = booksMap.get(loan.book_id);
      setViewerTicket({
        url: ticketRes.ticket_url,
        title: book?.title || 'Documento Académico UTP',
      });
    } catch (err: any) {
      console.error('Error obteniendo ticket efímero:', err);
      const detail = err.response?.data?.detail || 'No se pudo emitir el enlace criptográfico de lectura.';
      setFeedback({ type: 'destructive', text: detail });
    } finally {
      setActionLoadingId(null);
    }
  };

  // Manejar devolución de libro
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

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'ACTIVE':
        return <Badge variant="success">Activo</Badge>;
      case 'RETURNED':
        return <Badge variant="secondary">Devuelto</Badge>;
      case 'EXPIRED':
        return <Badge variant="destructive">Expirado</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  };

  // Si el visor está activo, renderizar en pantalla completa
  if (viewerTicket) {
    return (
      <ProtectedViewer
        accessTicketUrl={viewerTicket.url}
        bookTitle={viewerTicket.title}
        onClose={() => setViewerTicket(null)}
      />
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 my-0">Mis Préstamos Digitales</h1>
          <p className="text-xs text-slate-500 mt-1">
            Gestiona tus lecturas vigentes y accede al visor protegido mediante tickets efímeros.
          </p>
        </div>
      </div>

      {feedback && (
        <div className="mb-6">
          <Alert variant={feedback.type} title={feedback.type === 'success' ? 'Éxito' : 'Aviso'}>
            {feedback.text}
          </Alert>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
          <Spinner size="lg" />
          <p className="text-sm font-medium">Cargando tus préstamos...</p>
        </div>
      ) : loans.length === 0 ? (
        <div className="text-center py-16 bg-white rounded-2xl border border-slate-200 p-8 shadow-xs">
          <BookMarked className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="text-base font-semibold text-slate-800">No tienes préstamos registrados</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
            Explora el catálogo de la biblioteca y solicita un libro para comenzar a leer.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {loans.map((loan) => {
            const book = booksMap.get(loan.book_id);
            const isLoanActive = loan.status === 'ACTIVE';

            return (
              <Card key={loan.id} className="p-4 sm:p-5 border-slate-200 shadow-xs hover:border-slate-300 transition-all">
                <CardContent className="p-0 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-12 h-14 bg-indigo-50 border border-indigo-200 rounded-lg flex items-center justify-center text-indigo-700 shrink-0">
                      <BookMarked className="w-6 h-6" />
                    </div>

                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        {getStatusBadge(loan.status)}
                        {book?.category && (
                          <span className="text-[11px] text-indigo-700 font-semibold">
                            {book.category.name}
                          </span>
                        )}
                      </div>

                      <h3 className="text-sm sm:text-base font-bold text-slate-900 leading-snug">
                        {book?.title || 'Libro del Catálogo UTP'}
                      </h3>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 mt-1">
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" />
                          Préstamo: {new Date(loan.loan_date).toLocaleDateString()}
                        </span>
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          Vence: {new Date(loan.expiration_date).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Acciones */}
                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end border-t sm:border-t-0 pt-3 sm:pt-0 border-slate-100">
                    {isLoanActive ? (
                      <>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleReturnLoan(loan.id)}
                          disabled={actionLoadingId === loan.id}
                          className="gap-1.5 text-xs text-slate-600 hover:text-red-600"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Devolver
                        </Button>

                        <Button
                          variant="default"
                          size="sm"
                          onClick={() => handleOpenViewer(loan)}
                          disabled={actionLoadingId === loan.id}
                          className="gap-1.5 text-xs bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Leer en Visor
                        </Button>
                      </>
                    ) : (
                      <span className="text-xs text-slate-400 font-medium flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4 text-slate-400" />
                        Finalizado
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
