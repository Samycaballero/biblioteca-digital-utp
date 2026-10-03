import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { catalogService, type Category } from '../services/catalogService';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { UploadCloud, FileText, Image as ImageIcon, ArrowLeft } from 'lucide-react';

export const AdminUploadPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [title, setTitle] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [authorName, setAuthorName] = useState('');
  const [year, setYear] = useState<number>(new Date().getFullYear());
  const [publisher, setPublisher] = useState('');
  const [description, setDescription] = useState('');
  const [isbn, setIsbn] = useState('');

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (user && user.role !== 'ADMIN') {
      navigate('/catalog');
    }
    catalogService.getCategories().then((cats) => {
      setCategories(cats);
      if (cats.length > 0) setCategoryId(cats[0].id);
    });
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!pdfFile) {
      setErrorMsg('Debes seleccionar un archivo PDF para el contenido del libro.');
      return;
    }
    if (!categoryId) {
      setErrorMsg('Debes seleccionar una categoría temática.');
      return;
    }

    setLoading(true);

    try {
      // 1. Si se escribió nombre de autor, registrarlo primero si no existe
      let authorId: number | null = null;
      if (authorName.trim()) {
        const createdAuthor = await catalogService.createAuthor
          ? await catalogService.createAuthor({ full_name: authorName.trim() })
          : null;
        if (createdAuthor) authorId = createdAuthor.id;
      }

      // 2. Construir FormData
      const formData = new FormData();
      formData.append('title', title.trim());
      formData.append('category_id', String(categoryId));
      formData.append('publication_year', String(year));
      if (authorId) formData.append('author_ids', String(authorId));
      if (publisher.trim()) formData.append('publisher', publisher.trim());
      if (description.trim()) formData.append('description', description.trim());
      if (isbn.trim()) formData.append('isbn', isbn.trim());
      formData.append('file', pdfFile);
      if (coverFile) formData.append('cover', coverFile);

      await catalogService.uploadBook(formData);

      setSuccessMsg('¡Libro y documento PDF cargados con éxito en MinIO S3 y registrados en el catálogo!');
      setTimeout(() => {
        navigate('/catalog');
      }, 1500);
    } catch (err: any) {
      console.error('Error al subir libro:', err);
      const detail = err.response?.data?.detail || 'Error en la subida del documento a MinIO.';
      setErrorMsg(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8">
      <Button
        variant="ghost"
        size="sm"
        onClick={() => navigate('/catalog')}
        className="mb-4 gap-2 text-slate-600 cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        Volver al Catálogo
      </Button>

      <Card className="shadow-md border-slate-200">
        <CardHeader>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-700">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <CardTitle className="text-xl">Carga Administrativa de Libros</CardTitle>
              <CardDescription className="text-xs">
                Sube ejemplares PDF directamente al almacenamiento S3 de MinIO con metadatos asociados.
              </CardDescription>
            </div>
          </div>
        </CardHeader>

        <form onSubmit={handleSubmit}>
          <CardContent className="space-y-4">
            {errorMsg && <Alert variant="destructive">{errorMsg}</Alert>}
            {successMsg && <Alert variant="success">{successMsg}</Alert>}

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Título del Libro *</label>
              <Input
                placeholder="Ej. Fundamentos de Redes de Computadoras"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Categoría Académica *</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(Number(e.target.value))}
                  className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Autor Principal</label>
                <Input
                  placeholder="Ej. Dr. Alexis Tejedor"
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Año de Publicación *</label>
                <Input
                  type="number"
                  value={year}
                  onChange={(e) => setYear(Number(e.target.value))}
                  required
                  min={1800}
                  max={2100}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">Editorial</label>
                <Input
                  placeholder="Editorial Tecnológica UTP"
                  value={publisher}
                  onChange={(e) => setPublisher(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700">ISBN</label>
                <Input
                  placeholder="978-9962-..."
                  value={isbn}
                  onChange={(e) => setIsbn(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-700">Resumen o Sinopsis</label>
              <textarea
                rows={3}
                placeholder="Descripción del contenido, objetivos de aprendizaje y capítulos..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
              />
            </div>

            {/* Subida de Archivos */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-slate-200 pt-4">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  Archivo PDF del Libro *
                </label>
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-slate-500" />
                  Portada Opcional (JPG / PNG)
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setCoverFile(e.target.files?.[0] || null)}
                  className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-slate-100 file:text-slate-700 hover:file:bg-slate-200"
                />
              </div>
            </div>
          </CardContent>

          <CardFooter className="flex justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => navigate('/catalog')}
              disabled={loading}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={loading}>
              {loading ? 'Subiendo a MinIO...' : 'Registrar Libro en Catálogo'}
            </Button>
          </CardFooter>
        </form>
      </Card>
    </div>
  );
};
