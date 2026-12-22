import React, { useState } from 'react';
import { Eye, EyeOff, KeyRound, PartyPopper, ShieldCheck, UserCheck, Users } from 'lucide-react';
import { SessionUser } from '../types/rental';
import { loginWithCredentials, setupInitialAccounts } from '../utils/apiClient';
import { unlockAudio } from '../utils/soundEngine';

interface AuthScreenProps {
  needsSetup: boolean;
  hasWorkerConfigured: boolean;
  envManaged: boolean;
  onAuthenticated: (user: SessionUser) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  needsSetup,
  hasWorkerConfigured,
  envManaged,
  onAuthenticated,
}) => {
  const [username, setUsername] = useState('admin');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // First-run setup fields
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [workerUsername, setWorkerUsername] = useState('trabajador');
  const [workerPassword, setWorkerPassword] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      unlockAudio();
      const res = await loginWithCredentials(username, password);
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo iniciar sesión.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      unlockAudio();
      const res = await setupInitialAccounts({
        adminUsername,
        adminPassword,
        workerUsername,
        workerPassword,
      });
      onAuthenticated(res.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-rose-100 via-amber-50 to-teal-100 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-md bg-white border-2 border-rose-200 rounded-3xl overflow-hidden shadow-lg">
        {/* Vibrant Party Time Header */}
        <div className="px-6 py-6 bg-gradient-to-r from-rose-600 via-fuchsia-600 to-amber-500 text-white">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/20 text-white shrink-0">
              <PartyPopper className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-display text-xl font-extrabold tracking-tight text-white">
                Party Time Agenda
              </h1>
              <p className="text-xs text-rose-50 mt-0.5">
                {needsSetup
                  ? 'Configura las cuentas de Administrador y Trabajador'
                  : 'Acceso sincronizado para Administrador y Trabajador'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          {needsSetup ? (
            <form onSubmit={handleSetupSubmit} className="space-y-4">
              <div className="p-3.5 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 leading-relaxed">
                Crea las contraseñas iniciales para usar la agenda en varios dispositivos con alertas sonoras en tiempo real.
              </div>

              <div className="space-y-3 p-4 rounded-xl border border-violet-200 bg-violet-50/40">
                <div className="flex items-center gap-2 text-xs font-bold text-violet-900">
                  <ShieldCheck className="w-4 h-4 text-violet-600" />
                  <span>Cuenta de Administrador</span>
                </div>

                <div>
                  <label htmlFor="setup-admin-user" className="block text-xs font-semibold text-stone-700 mb-1">
                    Usuario administrador
                  </label>
                  <input
                    id="setup-admin-user"
                    type="text"
                    required
                    value={adminUsername}
                    onChange={(e) => setAdminUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
                  />
                </div>

                <div>
                  <label htmlFor="setup-admin-pass" className="block text-xs font-semibold text-stone-700 mb-1">
                    Contraseña administrador *
                  </label>
                  <input
                    id="setup-admin-pass"
                    type="password"
                    required
                    minLength={4}
                    value={adminPassword}
                    onChange={(e) => setAdminPassword(e.target.value)}
                    placeholder="Ej. partytime"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
                  />
                </div>
              </div>

              <div className="space-y-3 p-4 rounded-xl border border-teal-200 bg-teal-50/40">
                <div className="flex items-center gap-2 text-xs font-bold text-teal-900">
                  <Users className="w-4 h-4 text-teal-600" />
                  <span>Cuenta de Trabajador (Bodega y Entregas)</span>
                </div>

                <div>
                  <label htmlFor="setup-worker-user" className="block text-xs font-semibold text-stone-700 mb-1">
                    Usuario trabajador
                  </label>
                  <input
                    id="setup-worker-user"
                    type="text"
                    value={workerUsername}
                    onChange={(e) => setWorkerUsername(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                  />
                </div>

                <div>
                  <label htmlFor="setup-worker-pass" className="block text-xs font-semibold text-stone-700 mb-1">
                    Contraseña trabajador (opcional, editable luego)
                  </label>
                  <input
                    id="setup-worker-pass"
                    type="password"
                    value={workerPassword}
                    onChange={(e) => setWorkerPassword(e.target.value)}
                    placeholder="Mínimo 4 caracteres"
                    className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-500/25 focus:border-teal-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Guardando cuentas...' : 'Guardar y entrar a Party Time'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleLoginSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setUsername('admin')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    username === 'admin'
                      ? 'border-violet-500 bg-violet-50 text-violet-800'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Administrador</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUsername('trabajador')}
                  className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors ${
                    username === 'trabajador'
                      ? 'border-teal-500 bg-teal-50 text-teal-800'
                      : 'border-stone-200 bg-white text-stone-600 hover:bg-stone-50'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                  <span>Trabajador</span>
                </button>
              </div>

              <div>
                <label htmlFor="login-username" className="block text-xs font-semibold text-stone-700 mb-1">
                  Usuario
                </label>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="admin o trabajador"
                  className="w-full px-3 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
                />
              </div>

              <div>
                <label htmlFor="login-password" className="block text-xs font-semibold text-stone-700 mb-1">
                  Contraseña
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Ingresa tu contraseña"
                    className="w-full pl-3 pr-10 py-2.5 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-stone-400 hover:text-stone-700"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 text-white text-sm font-bold hover:bg-rose-700 disabled:opacity-60 transition-colors flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" />
                <span>{submitting ? 'Verificando...' : 'Entrar a la agenda'}</span>
              </button>

              <p className="text-[11px] text-stone-500 text-center leading-relaxed">
                {hasWorkerConfigured
                  ? 'Conecta 2, 3 o más dispositivos al mismo tiempo; todos recibirán las alertas sonoras al instante.'
                  : envManaged
                    ? 'Acceso administrado por variables de entorno.'
                    : 'El administrador puede crear o cambiar la contraseña del trabajador desde la pestaña Usuarios.'}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
