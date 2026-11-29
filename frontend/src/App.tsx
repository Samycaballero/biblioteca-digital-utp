import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { LoginPage } from './pages/LoginPage';
import { CatalogPage } from './pages/CatalogPage';
import { MyLoansPage } from './pages/MyLoansPage';
import { AdminUploadPage } from './pages/AdminUploadPage';
import { Spinner } from './components/ui/spinner';

// Componente para proteger rutas que requieren autenticación
const ProtectedRoute: React.FC<{ children: React.ReactNode; requireAdmin?: boolean }> = ({
  children,
  requireAdmin = false,
}) => {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (requireAdmin && user?.role !== 'ADMIN') {
    return <Navigate to="/catalog" replace />;
  }

  return <>{children}</>;
};

export const AppContent: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Navbar />
      <main className="flex-1">
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/catalog" element={<CatalogPage />} />
          <Route
            path="/my-loans"
            element={
              <ProtectedRoute>
                <MyLoansPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/upload"
            element={
              <ProtectedRoute requireAdmin>
                <AdminUploadPage />
              </ProtectedRoute>
            }
          />
          <Route path="/" element={<Navigate to="/catalog" replace />} />
          <Route path="*" element={<Navigate to="/catalog" replace />} />
        </Routes>
      </main>

      {/* Footer Institucional UTP Unificado (Stitch UI) */}
      <footer className="w-full bg-[#1e1b4b] text-slate-300 text-xs py-10 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-3 gap-8 mb-8">
          <div>
            <div className="flex items-center gap-2.5 mb-2.5">
              <img src="/logo-icon.svg" alt="Isotipo UTP" className="w-7 h-7 rounded-md" />
              <h5 className="font-bold text-white text-xs uppercase tracking-wider my-0">
                Biblioteca Digital UTP
              </h5>
            </div>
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

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
