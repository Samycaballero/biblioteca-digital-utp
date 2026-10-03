import React from 'react';
import type { Book } from '../services/catalogService';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { BookOpen, Calendar, Eye, BookmarkCheck } from 'lucide-react';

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
  const authorNames = book.authors?.length
    ? book.authors.map((a) => a.full_name).join(', ')
    : 'Autor institucional';

  const categoryName = book.category?.name || 'General';

  return (
    <Card className="flex flex-col h-full hover:shadow-md transition-shadow border-slate-200 overflow-hidden group">
      {/* Cabecera / Portada */}
      <div className="relative h-44 bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 flex items-center justify-center p-4 text-white overflow-hidden">
        <BookOpen className="w-16 h-16 text-indigo-300/30 absolute -right-2 -bottom-2 transform rotate-12" />
        
        <div className="relative z-10 text-center flex flex-col items-center">
          <Badge variant="secondary" className="mb-2 bg-white/20 text-white border-none backdrop-blur-xs text-[11px]">
            {categoryName}
          </Badge>
          <span className="font-semibold text-sm line-clamp-2 px-2 text-indigo-50">
            {book.title}
          </span>
        </div>

        {/* Indicador de Disponibilidad */}
        <div className="absolute top-3 right-3 z-10">
          <Badge variant={book.is_available ? 'success' : 'destructive'} className="shadow-xs">
            {book.is_available ? 'Disponible' : 'En préstamo'}
          </Badge>
        </div>
      </div>

      <CardHeader className="p-4 pb-2">
        <CardTitle className="text-base font-bold text-slate-900 line-clamp-2 leading-snug">
          {book.title}
        </CardTitle>
        <p className="text-xs text-indigo-700 font-medium truncate mt-1">
          {authorNames}
        </p>
      </CardHeader>

      <CardContent className="p-4 pt-1 flex-1 flex flex-col justify-between">
        <p className="text-xs text-slate-500 line-clamp-3 mb-3">
          {book.description || 'Sin resumen registrado para este ejemplar bibliográfico.'}
        </p>

        <div className="flex items-center justify-between text-[11px] text-slate-400 border-t border-slate-100 pt-2">
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {book.publication_year}
          </span>
          {book.isbn && <span className="font-mono">ISBN: {book.isbn}</span>}
        </div>
      </CardContent>

      <CardFooter className="p-4 pt-0">
        {hasActiveLoan ? (
          <Button
            variant="default"
            size="sm"
            className="w-full bg-emerald-600 hover:bg-emerald-700 text-white gap-2 shadow-xs"
            onClick={() => onOpenReader && onOpenReader(book)}
            disabled={isActionLoading}
          >
            <Eye className="w-4 h-4" />
            Abrir Visor Protegido
          </Button>
        ) : book.is_available ? (
          <Button
            variant="default"
            size="sm"
            className="w-full gap-2 shadow-xs"
            onClick={() => onRequestLoan && onRequestLoan(book)}
            disabled={isActionLoading}
          >
            <BookmarkCheck className="w-4 h-4" />
            Solicitar Préstamo
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            className="w-full text-slate-400 border-slate-200 cursor-not-allowed"
            disabled
          >
            No disponible actualmente
          </Button>
        )}
      </CardFooter>
    </Card>
  );
};
