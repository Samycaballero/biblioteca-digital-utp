import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Input } from '../components/ui/input';
import { Alert } from '../components/ui/alert';
import { Mail, Lock, User, GraduationCap } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { login, register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      if (isRegisterMode) {
        if (!firstName.trim() || !lastName.trim()) {
          throw new Error('Por favor completa tu nombre y apellido.');
        }
        await register({
          email,
          password,
          first_name: firstName,
          last_name: lastName,
          role_name: 'STUDENT',
        });
      } else {
        await login({ email, password });
      }
      navigate('/catalog');
    } catch (err: any) {
      console.error('Error de autenticación:', err);
      const detail = err.response?.data?.detail || err.message || 'Error en las credenciales.';
      setErrorMsg(detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-[#f8fafc]">
      <div className="w-full max-w-md">
        {/* Cabecera UTP con Logo Oficial Minimalista Centrado */}
        <div className="flex flex-col items-center justify-center text-center mb-6">
          <div className="inline-flex items-center justify-center gap-3.5 mb-2.5">
            <img
              src="/logo-icon.svg"
              alt="UTP Isotipo"
              className="w-13 h-13 rounded-xl shadow-md shrink-0"
            />
            <div className="flex flex-col items-start text-left">
              <span className="text-2xl font-extrabold text-[#1e1b4b] tracking-[0.12em] leading-none">
                UTP
              </span>
              <span className="text-[11px] font-semibold text-slate-500 tracking-[0.1em] uppercase mt-1 leading-none">
                BIBLIOTECA DIGITAL
              </span>
            </div>
          </div>
          <p className="text-xs text-[#4e45d5] font-bold tracking-wider uppercase mt-1">
            Universidad Tecnológica de Panamá (SIUTP)
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl border border-slate-200/80 p-6 sm:p-8">
          <div className="flex bg-[#eff4ff] p-1 rounded-xl mb-5">
            <button
              type="button"
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                !isRegisterMode
                  ? 'bg-white text-[#1e1b4b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => {
                setIsRegisterMode(false);
                setErrorMsg(null);
              }}
            >
              Iniciar Sesión
            </button>
            <button
              type="button"
              className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                isRegisterMode
                  ? 'bg-white text-[#1e1b4b] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              onClick={() => {
                setIsRegisterMode(true);
                setErrorMsg(null);
              }}
            >
              Registrar Cuenta
            </button>
          </div>

          <div className="mb-4">
            <h2 className="text-base font-bold text-slate-900">
              {isRegisterMode ? 'Crear Cuenta Institucional' : 'Acceso a la Plataforma'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isRegisterMode
                ? 'Ingresa tus datos para acceder al catálogo digital y solicitar préstamos.'
                : 'Ingresa con tu correo institucional registrado para consultar y leer libros.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {errorMsg && (
              <Alert variant="destructive" className="py-2.5 text-xs">
                {errorMsg}
              </Alert>
            )}

            {isRegisterMode && (
              <>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Nombre</label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                      <Input
                        placeholder="Samir"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        className="pl-9 text-xs"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Apellido</label>
                    <Input
                      placeholder="Caballero"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className="text-xs"
                      required
                    />
                  </div>
                </div>

                <div className="bg-indigo-50/70 border border-indigo-200/70 rounded-lg px-3 py-2 flex items-center gap-2 text-xs text-[#1e1b4b]">
                  <GraduationCap className="w-4 h-4 text-[#4e45d5] shrink-0" />
                  <span>
                    Registro habilitado con perfil institucional de <strong>Estudiante UTP</strong>.
                  </span>
                </div>
              </>
            )}

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Correo Electrónico</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  type="email"
                  placeholder="usuario@utp.ac.pa"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-9 text-xs"
                  required
                />
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700">Contraseña</label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-9 text-xs"
                  minLength={6}
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 bg-[#4e45d5] hover:bg-[#1e1b4b] text-white text-xs font-bold rounded-lg shadow-sm transition-all mt-2 cursor-pointer disabled:opacity-50"
            >
              {loading
                ? 'Validando...'
                : isRegisterMode
                ? 'Completar Registro'
                : 'Ingresar al Catálogo'}
            </button>
          </form>

          {/* Cuentas Demo de prueba */}
          <div className="mt-5 pt-4 border-t border-slate-100">
            <span className="text-[11px] font-semibold text-slate-500 block mb-2 text-center">
              Cuentas de demostración UTP:
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setEmail('admin@utp.ac.pa');
                  setPassword('admin123');
                  setIsRegisterMode(false);
                }}
                className="flex-1 py-1.5 px-2 bg-slate-50 hover:bg-indigo-50 text-[11px] text-slate-700 rounded-md border border-slate-200 text-center font-mono transition-colors"
              >
                admin@utp.ac.pa
              </button>
              <button
                type="button"
                onClick={() => {
                  setEmail('estudiante@utp.ac.pa');
                  setPassword('estudiante123');
                  setIsRegisterMode(false);
                }}
                className="flex-1 py-1.5 px-2 bg-slate-50 hover:bg-indigo-50 text-[11px] text-slate-700 rounded-md border border-slate-200 text-center font-mono transition-colors"
              >
                estudiante@utp.ac.pa
              </button>
            </div>
          </div>
        </div>

        {/* Nota legal */}
        <p className="text-[11px] text-center text-slate-400 mt-4">
          Salvaguarda conforme a la <strong>Ley 81 de 2019</strong> sobre Protección de Datos Personales (República de Panamá).
        </p>
      </div>
    </div>
  );
};
