import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { BookOpen, LogOut, User as UserIcon, BookMarked, UploadCloud } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <header className="sticky top-0 left-0 right-0 z-50 bg-[#1e1b4b] shadow-[0_1px_8px_rgba(0,0,0,0.18)]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Marca Institucional UTP Oficial */}
        <div className="flex items-center gap-6">
          <Link to="/catalog" className="flex items-center gap-3 group">
            <img
              src="/logo.svg"
              alt="UTP Biblioteca Digital"
              className="h-11 w-auto object-contain group-hover:scale-[1.02] transition-transform"
            />
          </Link>

          {/* Menú de Navegación Principal */}
          {isAuthenticated && (
            <nav className="hidden md:flex items-center gap-1.5 p-1 bg-black/20 rounded-lg backdrop-blur-xs">
              <Link
                to="/catalog"
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
                  isActive('/catalog')
                    ? 'bg-[#4e45d5] text-white shadow-xs'
                    : 'text-[#dce9ff] hover:bg-white/10 hover:text-white'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                Catálogo
              </Link>

              <Link
                to="/my-loans"
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
                  isActive('/my-loans')
                    ? 'bg-[#4e45d5] text-white shadow-xs'
                    : 'text-[#dce9ff] hover:bg-white/10 hover:text-white'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" />
                Mis Préstamos
              </Link>

              {user?.role === 'ADMIN' && (
                <Link
                  to="/admin/upload"
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all flex items-center gap-1.5 ${
                    isActive('/admin/upload')
                      ? 'bg-[#4e45d5] text-white shadow-xs'
                      : 'text-indigo-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <UploadCloud className="w-3.5 h-3.5" />
                  Cargar Libro
                </Link>
              )}
            </nav>
          )}
        </div>

        {/* Zona de Perfil de Usuario */}
        <div className="flex items-center gap-3">
          {isAuthenticated && user ? (
            <div className="flex items-center gap-3">
              {/* Badge de Rol */}
              <span
                className={`hidden sm:inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold tracking-wide uppercase border ${
                  user.role === 'ADMIN'
                    ? 'bg-purple-900/50 text-purple-200 border-purple-400/30'
                    : 'bg-[#d1fae5] text-[#065f46] border-[#065f46]/20'
                }`}
              >
                {user.role === 'ADMIN' ? 'ADMINISTRADOR' : 'ESTUDIANTE'}
              </span>

              {/* Datos de Usuario */}
              <div className="hidden lg:flex flex-col text-right">
                <span className="text-xs font-semibold text-white leading-tight">
                  {user.first_name} {user.last_name}
                </span>
                <span className="text-[11px] text-[#8683ba] leading-tight font-mono">
                  {user.email}
                </span>
              </div>

              {/* Avatar Icon */}
              <div className="w-8 h-8 rounded-full bg-indigo-900 border-2 border-indigo-400/50 flex items-center justify-center text-indigo-200 shadow-xs">
                <UserIcon className="w-4 h-4" />
              </div>

              {/* Botón Logout */}
              <button
                onClick={handleLogout}
                title="Cerrar Sesión"
                className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="px-4 py-1.5 bg-[#4e45d5] hover:bg-indigo-600 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
            >
              Iniciar Sesión
            </Link>
          )}
        </div>
      </div>

      {/* Navegación móvil adaptable para usuarios autenticados */}
      {isAuthenticated && (
        <div className="md:hidden border-t border-white/10 bg-[#17143a] px-4 py-2 flex items-center justify-around gap-1">
          <Link
            to="/catalog"
            className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
              isActive('/catalog')
                ? 'bg-[#4e45d5] text-white shadow-xs'
                : 'text-[#dce9ff] hover:bg-white/10'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Catálogo
          </Link>
          <Link
            to="/my-loans"
            className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
              isActive('/my-loans')
                ? 'bg-[#4e45d5] text-white shadow-xs'
                : 'text-[#dce9ff] hover:bg-white/10'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5" />
            Mis Préstamos
          </Link>
          {user?.role === 'ADMIN' && (
            <Link
              to="/admin/upload"
              className={`flex-1 py-1.5 text-[11px] font-semibold rounded-md transition-all flex items-center justify-center gap-1.5 ${
                isActive('/admin/upload')
                  ? 'bg-[#4e45d5] text-white shadow-xs'
                  : 'text-indigo-200 hover:bg-white/10'
              }`}
            >
              <UploadCloud className="w-3.5 h-3.5" />
              Cargar Libro
            </Link>
          )}
        </div>
      )}
    </header>
  );
};
