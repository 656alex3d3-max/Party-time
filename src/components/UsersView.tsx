import React, { useEffect, useState } from 'react';
import { BellRing, MonitorSmartphone, ShieldCheck, UserCheck, UserPlus } from 'lucide-react';
import { ConnectedDevice, ManagedUser, UserRole } from '../types/rental';
import { fetchManagedUsers, saveManagedUser } from '../utils/apiClient';
import { formatRelativeTime } from '../utils/dateUtils';

interface UsersViewProps {
  devices: ConnectedDevice[];
  onBroadcastAlert: () => void;
  onUserSavedToast: (msg: string) => void;
}

export const UsersView: React.FC<UsersViewProps> = ({
  devices,
  onBroadcastAlert,
  onUserSavedToast,
}) => {
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [username, setUsername] = useState('trabajador');
  const [displayName, setDisplayName] = useState('Trabajador (Bodega y Entregas)');
  const [role, setRole] = useState<UserRole>('trabajador');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    fetchManagedUsers()
      .then((res) => {
        if (active) setUsers(res.users);
      })
      .catch(() => {
        // ignore
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await saveManagedUser({
        username,
        displayName,
        password,
        role,
      });
      setUsers(res.users);
      setPassword('');
      onUserSavedToast(`Acceso guardado para "${username}".`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el usuario.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Connected Devices */}
      <section className="bg-white border border-teal-200/80 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-teal-200/60 bg-gradient-to-r from-teal-50/90 via-white to-violet-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-600 text-white shrink-0">
              <MonitorSmartphone className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-stone-900">
                Dispositivos conectados ahora ({devices.length})
              </h2>
              <p className="text-xs text-stone-600">
                Cada pedido nuevo o alerta enviada sonará al instante en todos los dispositivos abiertos aquí.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onBroadcastAlert}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
          >
            <BellRing className="w-4 h-4" />
            <span>Alertar a todos los dispositivos</span>
          </button>
        </div>

        {devices.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-stone-500">
            Conectando canal en tiempo real...
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {devices.map((dev) => (
              <div
                key={dev.clientId}
                className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-teal-50/30"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`p-2 rounded-xl shrink-0 ${
                      dev.role === 'admin'
                        ? 'bg-violet-100 text-violet-700'
                        : 'bg-teal-100 text-teal-700'
                    }`}
                  >
                    {dev.role === 'admin' ? (
                      <ShieldCheck className="w-4 h-4" />
                    ) : (
                      <UserCheck className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {dev.displayName}{' '}
                      <span className="font-mono text-xs font-medium text-stone-500">
                        (@{dev.username})
                      </span>
                    </p>
                    <p className="text-xs text-stone-500">
                      {dev.role === 'admin' ? 'Administrador' : 'Trabajador'} · Sesión{' '}
                      <span className="font-mono">{dev.clientId}</span>
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-teal-700 font-semibold whitespace-nowrap tabular-nums">
                  En línea · {formatRelativeTime(dev.connectedAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Account Management */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-6 bg-white border border-violet-200/80 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center gap-2.5 border-b border-stone-100 pb-3.5">
            <div className="p-2 rounded-xl bg-violet-600 text-white shrink-0">
              <UserPlus className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-stone-900">
                Crear o actualizar contraseña
              </h3>
              <p className="text-xs text-stone-500">
                Configura el acceso para trabajadores en celular/tableta o cambia la clave de administrador.
              </p>
            </div>
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="u-role" className="block text-xs font-semibold text-stone-700 mb-1">
                  Tipo de cuenta
                </label>
                <select
                  id="u-role"
                  value={role}
                  onChange={(e) => {
                    const nextRole = e.target.value as UserRole;
                    setRole(nextRole);
                    if (nextRole === 'admin') {
                      setUsername('admin');
                      setDisplayName('Administrador');
                    } else {
                      setUsername('trabajador');
                      setDisplayName('Trabajador (Bodega y Entregas)');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
                >
                  <option value="trabajador">Trabajador (entregas y preparación)</option>
                  <option value="admin">Administrador (control completo)</option>
                </select>
              </div>

              <div>
                <label htmlFor="u-username" className="block text-xs font-semibold text-stone-700 mb-1">
                  Usuario
                </label>
                <input
                  id="u-username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
                />
              </div>
            </div>

            <div>
              <label htmlFor="u-display" className="block text-xs font-semibold text-stone-700 mb-1">
                Nombre visible
              </label>
              <input
                id="u-display"
                type="text"
                required
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
              />
            </div>

            <div>
              <label htmlFor="u-password" className="block text-xs font-semibold text-stone-700 mb-1">
                Nueva contraseña (mínimo 4 caracteres)
              </label>
              <input
                id="u-password"
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Escribe la contraseña"
                className="w-full px-3 py-2 rounded-xl border border-stone-200 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 disabled:opacity-60 transition-colors"
            >
              {saving ? 'Guardando...' : 'Guardar cuenta y contraseña'}
            </button>
          </form>
        </section>

        <section className="lg:col-span-6 bg-white border border-stone-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-stone-200 bg-gradient-to-r from-violet-50/70 to-rose-50/60">
            <h3 className="font-display text-base font-bold text-stone-900">
              Cuentas registradas
            </h3>
          </div>
          {loading ? (
            <div className="px-5 py-10 text-center text-xs text-stone-500">Cargando cuentas...</div>
          ) : users.length === 0 ? (
            <div className="px-5 py-10 text-center text-xs text-stone-500">
              Las cuentas están administradas por variables de entorno o aún no se registra un trabajador.
            </div>
          ) : (
            <div className="divide-y divide-stone-100">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-stone-50/70"
                >
                  <div>
                    <p className="text-sm font-bold text-stone-900">{u.displayName}</p>
                    <p className="text-xs text-stone-500">
                      Usuario: <span className="font-mono font-semibold text-stone-700">{u.username}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUsername(u.username);
                      setDisplayName(u.displayName);
                      setRole(u.role);
                    }}
                    className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors whitespace-nowrap"
                  >
                    {u.role === 'admin' ? 'Administrador' : 'Trabajador'} · Editar clave
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
