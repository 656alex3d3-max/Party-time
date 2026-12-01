import React from 'react';
import { Bell, BellRing, CalendarPlus, CheckCheck, Trash2, Volume2, X } from 'lucide-react';
import { AppNotification } from '../types/rental';
import { formatRelativeTime } from '../utils/dateUtils';
import { SystemPermissionState } from '../utils/notifications';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notifications: AppNotification[];
  osPermission: SystemPermissionState;
  onRequestOsPermission: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onSelectOrderById: (orderId: string) => void;
  onTestAlert: () => void;
}

export const NotificationDrawer: React.FC<NotificationDrawerProps> = ({
  open,
  onClose,
  notifications,
  osPermission,
  onRequestOsPermission,
  onMarkAllRead,
  onClearAll,
  onSelectOrderById,
  onTestAlert,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-stone-900/35 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Centro de notificaciones"
        className="relative z-10 w-full max-w-md bg-white h-full border-l border-stone-200 flex flex-col"
      >
        <div className="px-5 py-4 border-b border-stone-200 flex items-center justify-between gap-3 bg-amber-50/40">
          <div>
            <h2 className="font-display text-base font-bold text-stone-900">
              Barra de notificaciones
            </h2>
            <p className="text-xs text-stone-500">
              Historial de agendas, temporizador y alarmas de entrega
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-stone-500 hover:bg-white hover:text-stone-900 transition-colors"
            aria-label="Cerrar notificaciones"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3.5 bg-stone-50 border-b border-stone-200 space-y-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-stone-600 font-semibold">
              Notificaciones en barra del sistema:
            </span>
            <span
              className={`font-semibold ${
                osPermission === 'granted'
                  ? 'text-teal-700'
                  : osPermission === 'denied'
                    ? 'text-rose-600'
                    : 'text-amber-700'
              }`}
            >
              {osPermission === 'granted'
                ? 'Activadas'
                : osPermission === 'denied'
                  ? 'Bloqueadas en navegador'
                  : osPermission === 'unsupported'
                    ? 'Solo en aplicación'
                    : 'Pendiente de permiso'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {osPermission !== 'granted' && osPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestOsPermission}
                className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                Activar barra de notificaciones
              </button>
            )}
            <button
              type="button"
              onClick={onTestAlert}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors whitespace-nowrap"
            >
              <Volume2 className="w-3.5 h-3.5 text-rose-600" />
              <span>Probar sonido y alerta</span>
            </button>
          </div>
        </div>

        <div className="px-5 py-2.5 border-b border-stone-200 flex items-center justify-between text-xs">
          <button
            type="button"
            onClick={onMarkAllRead}
            className="inline-flex items-center gap-1.5 text-stone-600 hover:text-stone-900 font-semibold"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            <span>Marcar leídas</span>
          </button>
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex items-center gap-1.5 text-stone-500 hover:text-rose-600 font-semibold"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Limpiar historial</span>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-stone-100">
          {notifications.length === 0 ? (
            <div className="px-6 py-16 text-center space-y-2">
              <Bell className="w-8 h-8 text-stone-300 mx-auto" />
              <p className="text-sm font-semibold text-stone-700">Sin notificaciones recientes</p>
              <p className="text-xs text-stone-500">
                Cada vez que agendes mobiliario, termine el temporizador o suene una alarma 1 día antes de entrega, aparecerá aquí y en la barra de notificaciones.
              </p>
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`px-5 py-4 transition-colors ${
                  n.read ? 'bg-white' : 'bg-rose-50/35'
                }`}
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`p-2 rounded-xl shrink-0 mt-0.5 ${
                      n.type === 'alarma_24h'
                        ? 'bg-amber-100 text-amber-800'
                        : n.type === 'agenda_nueva'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-teal-100 text-teal-700'
                    }`}
                  >
                    {n.type === 'alarma_24h' ? (
                      <BellRing className="w-4 h-4" />
                    ) : (
                      <CalendarPlus className="w-4 h-4" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-sm font-bold text-stone-900">{n.title}</p>
                      <span className="text-[11px] text-stone-400 whitespace-nowrap tabular-nums">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>
                    <p className="text-xs text-stone-600 mt-1 leading-relaxed">{n.message}</p>
                    <div className="mt-2 flex items-center gap-3 text-[11px] text-stone-500">
                      <span>{n.osDelivered ? 'Enviada al sistema' : 'Solo en app'}</span>
                      {n.orderId && (
                        <>
                          <span aria-hidden="true">·</span>
                          <button
                            type="button"
                            onClick={() => {
                              onSelectOrderById(n.orderId!);
                              onClose();
                            }}
                            className="font-semibold text-rose-600 hover:text-rose-800"
                          >
                            Ver pedido
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </aside>
    </div>
  );
};
