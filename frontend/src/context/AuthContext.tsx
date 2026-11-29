import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authService, type User, type LoginCredentials, type RegisterData } from '../services/authService';
import { Clock, RefreshCw, LogOut, ShieldCheck } from 'lucide-react';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  refreshSession: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Extrae el timestamp de expiración (ms) desde el payload del JWT
function getJwtExpirationMs(jwtToken: string): number | null {
  try {
    const parts = jwtToken.split('.');
    if (parts.length !== 3) return null;
    const payload = JSON.parse(atob(parts[1].replace(/-/g, '+').replace(/_/g, '/')));
    return payload.exp ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Estado del modal de aviso de expiración / extensión de sesión
  const [showExpiryPrompt, setShowExpiryPrompt] = useState<boolean>(false);
  const [secondsLeft, setSecondsLeft] = useState<number>(120);
  const [refreshing, setRefreshing] = useState<boolean>(false);

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
    setShowExpiryPrompt(false);
    localStorage.removeItem('utp_token');
    localStorage.removeItem('utp_user');
  }, []);

  useEffect(() => {
    // Restaurar sesión desde almacenamiento local
    const savedToken = localStorage.getItem('utp_token');
    const savedUser = localStorage.getItem('utp_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
      } catch {
        localStorage.removeItem('utp_token');
        localStorage.removeItem('utp_user');
      }
    }
    setIsLoading(false);
  }, []);

  // Vigilar el tiempo de expiración del JWT y avisar 2 minutos antes (o cuando el API devuelva 401)
  useEffect(() => {
    if (!token) {
      setShowExpiryPrompt(false);
      return;
    }

    const expMs = getJwtExpirationMs(token);
    const WARNING_MS = 2 * 60 * 1000; // Avisar 2 minutos antes de que venza el token

    const checkExpiration = () => {
      if (!expMs) return;
      const remainingMs = expMs - Date.now();
      const remainingSec = Math.max(0, Math.floor(remainingMs / 1000));

      if (remainingMs <= WARNING_MS) {
        setShowExpiryPrompt(true);
        setSecondsLeft(remainingSec);
      }
    };

    checkExpiration();
    const intervalId = window.setInterval(checkExpiration, 1000);

    const handleSessionExpiringEvent = () => {
      setShowExpiryPrompt(true);
      setSecondsLeft(0);
    };

    window.addEventListener('utp:session-expiring', handleSessionExpiringEvent);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('utp:session-expiring', handleSessionExpiringEvent);
    };
  }, [token]);

  const login = async (credentials: LoginCredentials) => {
    const res = await authService.login(credentials);
    setToken(res.access_token);
    setUser(res.user);
    setShowExpiryPrompt(false);
    localStorage.setItem('utp_token', res.access_token);
    localStorage.setItem('utp_user', JSON.stringify(res.user));
  };

  const register = async (data: RegisterData) => {
    await authService.register(data);
    await login({ email: data.email, password: data.password });
  };

  const refreshSession = async () => {
    setRefreshing(true);
    try {
      const res = await authService.refreshToken();
      setToken(res.access_token);
      setUser(res.user);
      setShowExpiryPrompt(false);
      localStorage.setItem('utp_token', res.access_token);
      localStorage.setItem('utp_user', JSON.stringify(res.user));
    } catch {
      logout();
    } finally {
      setRefreshing(false);
    }
  };

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token && !!user,
        isLoading,
        login,
        register,
        refreshSession,
        logout,
      }}
    >
      {children}

      {/* Modal Institucional de Renovación de Sesión (Refresco de Token JWT) */}
      {showExpiryPrompt && user && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#0f172a]/70 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6 border border-slate-200 flex flex-col gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-[#4e45d5] shrink-0">
                <Clock className="w-5 h-5" />
              </div>
              <div className="flex-1">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-800 mb-1">
                  Seguridad de Sesión SIUTP
                </span>
                <h3 className="text-base font-bold text-[#1e1b4b]">
                  {secondsLeft > 0
                    ? 'Tu sesión institucional está por expirar'
                    : 'Tu sesión de seguridad ha alcanzado su tiempo límite'}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {secondsLeft > 0 ? (
                    <>
                      Por protección de tu cuenta (<strong>Ley 81 de 2019</strong>), el token JWT actual vencerá en{' '}
                      <strong className="font-mono text-[#4e45d5]">{formatCountdown(secondsLeft)}</strong>. ¿Deseas extender tu sesión activa sin perder tu lectura actual?
                    </>
                  ) : (
                    <>
                      El tiempo de tu token actual ha finalizado. Haz clic en <strong>Extender Sesión</strong> para emitir un nuevo token JWT y continuar donde estabas.
                    </>
                  )}
                </p>
              </div>
            </div>

            <div className="bg-[#eff4ff] rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
              <span className="text-slate-600 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#4e45d5]" />
                Usuario activo:
              </span>
              <span className="font-bold text-[#1e1b4b] font-mono">{user.email}</span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-1">
              <button
                type="button"
                onClick={logout}
                disabled={refreshing}
                className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-rose-600 hover:bg-slate-100 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar Sesión</span>
              </button>
              <button
                type="button"
                onClick={refreshSession}
                disabled={refreshing}
                className="px-5 py-2.5 bg-[#4e45d5] hover:bg-[#1e1b4b] text-white text-xs font-bold rounded-lg shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                <span>{refreshing ? 'Renovando Token...' : 'Extender Sesión'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe ser utilizado dentro de un AuthProvider');
  }
  return context;
};
