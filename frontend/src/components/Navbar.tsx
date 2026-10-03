import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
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
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between h-16">
          {/* Logo & Marca Institucional UTP */}
          <div className="flex items-center gap-6">
            <Link to="/catalog" className="flex items-center gap-3 group">
              <div className="w-10 h-10 rounded-lg bg-indigo-700 flex items-center justify-center text-white shadow-sm group-hover:bg-indigo-800 transition-colors">
                <BookOpen className="w-6 h-6" />
              </div>
              <div>
                <span className="font-bold text-slate-900 text-base leading-tight block">
                  Biblioteca Digital
                </span>
                <span className="text-xs text-indigo-700 font-semibold tracking-wider block">
                  UNIVERSIDAD TECNOLÓGICA DE PANAMÁ
                </span>
              </div>
            </Link>

            {/* Enlaces de Navegación */}
            {isAuthenticated && (
              <div className="hidden md:flex items-center gap-2">
                <Link to="/catalog">
                  <Button
                    variant={isActive('/catalog') ? 'default' : 'ghost'}
                    size="sm"
                    className="gap-2"
                  >
                    <BookOpen className="w-4 h-4" />
                    Catálogo
                  </Button>
                </Link>

                <Link to="/my-loans">
                  <Button
                    variant={isActive('/my-loans') ? 'default' : 'ghost'}
                    size="sm"
                    className="gap-2"
                  >
                    <BookMarked className="w-4 h-4" />
                    Mis Préstamos
                  </Button>
                </Link>

                {user?.role === 'ADMIN' && (
                  <Link to="/admin/upload">
                    <Button
                      variant={isActive('/admin/upload') ? 'default' : 'ghost'}
                      size="sm"
                      className="gap-2 text-indigo-700"
                    >
                      <UploadCloud className="w-4 h-4" />
                      Cargar Libro
                    </Button>
                  </Link>
                )}
              </div>
            )}
          </div>

          {/* Menú de Usuario / Autenticación */}
          <div className="flex items-center gap-3">
            {isAuthenticated && user ? (
              <div className="flex items-center gap-3">
                <div className="hidden sm:flex flex-col text-right">
                  <span className="text-sm font-semibold text-slate-800">
                    {user.first_name} {user.last_name}
                  </span>
                  <div className="flex items-center justify-end gap-1.5">
                    <Badge variant={user.role === 'ADMIN' ? 'default' : 'secondary'}>
                      {user.role}
                    </Badge>
                    <span className="text-xs text-slate-500 font-mono truncate max-w-[140px]">
                      {user.email}
                    </span>
                  </div>
                </div>

                <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                  <UserIcon className="w-5 h-5" />
                </div>

                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleLogout}
                  title="Cerrar Sesión"
                  className="text-slate-500 hover:text-red-600"
                >
                  <LogOut className="w-5 h-5" />
                </Button>
              </div>
            ) : (
              <Link to="/login">
                <Button variant="default" size="sm">
                  Iniciar Sesión
                </Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
};
