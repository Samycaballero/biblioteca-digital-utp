import React, { useState } from 'react';
import type { Book } from '../services/catalogService';
import { API_BASE_URL } from '../services/api';
import { BookOpen, Eye, BookmarkCheck, Key, ShieldCheck } from 'lucide-react';

interface BookCardProps {
  book: Book;
  hasActiveLoan?: boolean;
  onRequestLoan?: (book: Book) => void;
  onOpenReader?: (book: Book) => void;
  isActionLoading?: boolean;
}

export const BookCard: React.FC<BookCardProps> = ({
  book,
  hasActiveLoan = false,
  onRequestLoan,
  onOpenReader,
  isActionLoading = false,
}) => {
  const [imgError, setImgError] = useState(false);

  const authorNames = book.authors?.length
    ? book.authors.map((a) => a.full_name).join(', ')
    : 'Autor Institucional UTP';

  const categoryName = book.category?.name || 'Ciencias de la Computación';
  const editorial = book.publisher || 'Editorial Tecnológica UTP';
  const coverUrl =
    book.cover_image_key && !imgError
      ? `${API_BASE_URL}/catalog/books/${book.id}/cover`
      : null;

  return (
    <div className="bg-white rounded-xl shadow-xs hover:shadow-lg transition-all duration-300 p-4 flex flex-col justify-between group border border-slate-100">
      <div className="flex flex-col gap-2.5">
        {/* Portada Aspecto 3:4 con Gráfica Académica y Badges DRM */}
        <div className="relative w-full aspect-[3/4] bg-gradient-to-br from-[#1e1b4b] via-[#2e2a72] to-[#0f172a] rounded-lg overflow-hidden group-hover:scale-[1.01] transition-transform duration-300 flex flex-col items-center justify-center p-4 text-center select-none shadow-inner">
          {coverUrl ? (
            <img
              src={coverUrl}
              alt={book.title}
              onError={() => setImgError(true)}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <>
              {/* Fondo sutil geométrico */}
              <div className="absolute inset-0 opacity-10 pointer-events-none">
                <BookOpen className="w-48 h-48 -right-12 -bottom-12 absolute text-white" />
              </div>

              {/* Título en la portada gráfica */}
              <div className="relative z-10 px-2 flex flex-col items-center">
                <div className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center mb-2.5 text-indigo-200 border border-white/20">
                  <BookOpen className="w-5 h-5" />
                </div>
                <span className="font-bold text-xs text-white line-clamp-3 leading-snug tracking-tight">
                  {book.title}
                </span>
                <span className="text-[10px] text-indigo-200 mt-1 line-clamp-1 italic">
                  {authorNames}
                </span>
              </div>
            </>
          )}

          {/* Badge superior: Edición */}
          <div className="absolute top-2.5 left-2.5 z-20 px-2 py-0.5 rounded bg-[#1e1b4b]/90 text-white font-bold text-[10px] uppercase backdrop-blur-xs shadow-xs border border-white/10">
            {book.publication_year ? `Edición ${book.publication_year}` : 'Edición UTP'}
          </div>

          {/* Badge inferior: Online DRM */}
          <div className="absolute bottom-2.5 right-2.5 z-20 px-2 py-0.5 rounded bg-white/95 text-slate-800 font-bold text-[10px] flex items-center gap-1 shadow-xs border border-slate-200">
            <Key className="w-3 h-3 text-[#4e45d5]" />
            <span>Online DRM</span>
          </div>
        </div>

        {/* Categoría y Año */}
        <div className="flex items-center justify-between text-xs pt-1">
          <span className="font-bold text-[11px] text-[#4e45d5] uppercase tracking-wider line-clamp-1 max-w-[70%]">
            {categoryName}
          </span>
          <span className="text-slate-400 font-medium text-[11px]">
            {book.publication_year || '2024'}
          </span>
        </div>

        {/* Título y Autor */}
        <div>
          <h2
            className="font-bold text-sm text-slate-900 line-clamp-2 leading-snug group-hover:text-[#4e45d5] transition-colors"
            title={book.title}
          >
            {book.title}
          </h2>
          <p className="text-xs text-slate-500 mt-1 line-clamp-1">
            {authorNames}
          </p>
        </div>

        {/* Metadatos (Editorial e ISBN) */}
        <div className="bg-[#eff4ff] p-2.5 rounded-lg text-xs text-slate-600 space-y-1 border border-indigo-50/50">
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">Editorial:</span>
            <span className="font-medium text-slate-800 truncate max-w-[140px]">
              {editorial}
            </span>
          </div>
          <div className="flex justify-between text-[11px]">
            <span className="text-slate-400">ISBN:</span>
            <span className="font-mono text-[11px] text-slate-700">
              {book.isbn || '978-9962-698-01-2'}
            </span>
          </div>
        </div>
      </div>

      {/* Pie de la tarjeta y Botón de acción */}
      <div className="mt-4 pt-2 flex flex-col gap-2.5 border-t border-slate-100">
        <div className="flex items-center justify-between">
          <span
            className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] tracking-wide uppercase ${
              hasActiveLoan
                ? 'bg-[#e0e7ff] text-[#3730a3]'
                : book.is_available
                  ? 'bg-[#d1fae5] text-[#065f46]'
                  : 'bg-[#fee2e2] text-[#991b1b]'
            }`}
          >
            {hasActiveLoan ? 'En Préstamo' : book.is_available ? 'Disponible' : 'No Habilitado'}
          </span>
          <span
            className={`text-xs font-semibold ${
              hasActiveLoan
                ? 'text-[#3730a3]'
                : book.is_available
                  ? 'text-[#065f46]'
                  : 'text-[#991b1b]'
            }`}
          >
            {hasActiveLoan
              ? 'En tu biblioteca'
              : book.is_available
                ? 'Acceso Multiusuario'
                : 'Deshabilitado'}
          </span>
        </div>

        {hasActiveLoan ? (
          <button
            onClick={() => onOpenReader && onOpenReader(book)}
            disabled={isActionLoading}
            className="w-full py-2 bg-[#059669] hover:bg-[#047857] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>Abrir Visor Protegido</span>
          </button>
        ) : book.is_available ? (
          <button
            onClick={() => onRequestLoan && onRequestLoan(book)}
            disabled={isActionLoading}
            className="w-full py-2 bg-[#4e45d5] hover:bg-[#1e1b4b] text-white rounded-lg text-xs font-semibold shadow-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
          >
            <BookmarkCheck className="w-3.5 h-3.5" />
            <span>{isActionLoading ? 'Procesando...' : 'Solicitar Préstamo'}</span>
          </button>
        ) : (
          <button
            disabled
            className="w-full py-2 bg-slate-100 text-slate-400 rounded-lg text-xs font-medium cursor-not-allowed flex items-center justify-center gap-1"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>En Lista de Espera</span>
          </button>
        )}
      </div>
    </div>
  );
};
