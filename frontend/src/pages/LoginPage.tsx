import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/card';
import { Input } from '../components/ui/input';
import { Button } from '../components/ui/button';
import { Alert } from '../components/ui/alert';
import { BookOpen, ShieldCheck, Mail, Lock, User, GraduationCap } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const [isRegisterMode, setIsRegisterMode] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [firstName, setFirstName] = useState<string>('');
  const [lastName, setLastName] = useState<string>('');
  const [role, setRole] = useState<'STUDENT' | 'ADMIN'>('STUDENT');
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
          role_name: role,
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
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 bg-slate-50">
      <div className="w-full max-w-md">
        {/* Cabecera UTP */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-indigo-700 text-white shadow-md mb-3">
            <BookOpen className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight my-0">
            Biblioteca Digital UTP
          </h1>
          <p className="text-xs text-indigo-700 font-semibold tracking-wider uppercase mt-1">
            Universidad Tecnológica de Panamá
          </p>
        </div>

        <Card className="shadow-lg border-slate-200">
          <CardHeader className="pb-4">
            <div className="flex bg-slate-100 p-1 rounded-lg mb-3">
              <button
                type="button"
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  !isRegisterMode
                    ? 'bg-white text-indigo-700 shadow-xs'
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
                className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                  isRegisterMode
                    ? 'bg-white text-indigo-700 shadow-xs'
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

            <CardTitle className="text-lg">
              {isRegisterMode ? 'Crear Cuenta Institucional' : 'Acceso a la Plataforma'}
            </CardTitle>
            <CardDescription className="text-xs">
              {isRegisterMode
                ? 'Ingresa tus datos para acceder al acervo digital y solicitar préstamos.'
                : 'Ingresa con tu correo institucional registrado para consultar y leer libros.'}
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-3 pt-0">
              {errorMsg && (
                <Alert variant="destructive" className="py-2.5 text-xs">
                  {errorMsg}
                </Alert>
              )}

              {isRegisterMode && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <label className="text-xs font-medium text-slate-700">Nombre</label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                        <Input
                          placeholder="Juan"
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
                        placeholder="Pérez"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        className="text-xs"
                        required
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-medium text-slate-700">Rol en el Sistema</label>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setRole('STUDENT')}
                        className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                          role === 'STUDENT'
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-700 font-semibold'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <GraduationCap className="w-4 h-4" />
                        Estudiante
                      </button>
                      <button
                        type="button"
                        onClick={() => setRole('ADMIN')}
                        className={`flex-1 py-1.5 px-3 rounded-md text-xs font-medium border flex items-center justify-center gap-1.5 cursor-pointer ${
                          role === 'ADMIN'
                            ? 'bg-indigo-50 border-indigo-600 text-indigo-700 font-semibold'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Administrador
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700">Correo Electrónico</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <Input
                    type="email"
                    placeholder="estudiante@utp.ac.pa"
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
                    placeholder="Mínimo 6 caracteres"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9 text-xs"
                    minLength={6}
                    required
                  />
                </div>
              </div>
            </CardContent>

            <CardFooter className="pt-2">
              <Button type="submit" className="w-full" disabled={loading}>
                {loading
                  ? 'Procesando...'
                  : isRegisterMode
                  ? 'Completar Registro'
                  : 'Ingresar al Catálogo'}
              </Button>
            </CardFooter>
          </form>
        </Card>

        {/* Nota de Ley 81 */}
        <p className="text-[11px] text-center text-slate-400 mt-4">
          Protegido bajo la Ley 81 de 2019 de Protección de Datos Personales (República de Panamá).
        </p>
      </div>
    </div>
  );
};
