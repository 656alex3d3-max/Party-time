import React, { useState } from 'react';
import {
  AlarmClock,
  BellRing,
  Check,
  Copy,
  Edit3,
  MapPin,
  PackageCheck,
  Phone,
  RotateCcw,
  Trash2,
  Truck,
  X,
  XCircle,
} from 'lucide-react';
import { RentalOrder, UserRole } from '../types/rental';
import {
  formatCurrency,
  formatSpanishLongDate,
  getAlarmTriggerDate,
} from '../utils/dateUtils';

interface OrderDetailDrawerProps {
  order: RentalOrder | null;
  userRole: UserRole;
  onClose: () => void;
  leadHours: number;
  onEdit: (order: RentalOrder) => void;
  onRequestCancel: (order: RentalOrder) => void;
  onReactivate: (orderId: string) => void;
  onRequestDelete: (order: RentalOrder) => void;
  onMarkInProgress: (orderId: string) => void;
  onMarkDelivered: (orderId: string) => void;
  onMarkPickedUp: (orderId: string) => void;
  onBroadcastOrderAlert: (order: RentalOrder) => void;
}

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = ({
  order,
  userRole,
  onClose,
  leadHours,
  onEdit,
  onRequestCancel,
  onReactivate,
  onRequestDelete,
  onMarkInProgress,
  onMarkDelivered,
  onMarkPickedUp,
  onBroadcastOrderAlert,
}) => {
  const [copied, setCopied] = useState(false);

  if (!order) return null;

  const isAdmin = userRole === 'admin';
  const balance = Math.max(0, order.totalAmount - order.depositAmount);
  const triggerDt = getAlarmTriggerDate(order, leadHours);

  const handleCopySummary = () => {
    const itemsText = order.items
      .map((i) => `• ${i.quantity}x ${i.name}`)
      .join('\n');
    const summary = `Party Time — ${order.folio}\nFiesta: ${order.eventType}\nCliente: ${order.clientName}\nEntrega: ${order.deliveryDate} a las ${order.deliveryTime}\nDirección: ${order.address}\nMobiliario:\n${itemsText}${isAdmin ? `\nTotal: ${formatCurrency(order.totalAmount)} | Resta: ${formatCurrency(balance)}` : ''}`;

    navigator.clipboard?.writeText(summary).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-stone-900/40 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        aria-label="Detalle de renta"
        className="relative z-10 w-full max-w-lg bg-white h-full border-l border-stone-200 flex flex-col"
      >
        <div className="px-6 py-4 border-b border-rose-200/70 flex items-center justify-between gap-4 bg-gradient-to-r from-rose-600 via-pink-600 to-amber-500 text-white">
          <div>
            <p className="font-mono text-xs text-rose-100 font-bold">
              {order.folio} · {order.eventType}
            </p>
            <h2 className="font-display text-lg font-bold text-white">{order.clientName}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-white/90 hover:bg-white/20 transition-colors"
            aria-label="Cerrar detalle"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            {order.status === 'pendiente' && (
              <button
                type="button"
                onClick={() => onMarkInProgress(order.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
              >
                <Truck className="w-4 h-4" />
                <span>Iniciar preparación</span>
              </button>
            )}
            {(order.status === 'pendiente' || order.status === 'en_curso') && (
              <button
                type="button"
                onClick={() => onMarkDelivered(order.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
              >
                <Check className="w-4 h-4" />
                <span>Marcar entregada</span>
              </button>
            )}
            {order.status === 'entregado' && (
              <button
                type="button"
                onClick={() => onMarkPickedUp(order.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 text-white text-xs font-semibold hover:bg-stone-800 transition-colors"
              >
                <PackageCheck className="w-4 h-4" />
                <span>Marcar recogida</span>
              </button>
            )}
            {order.status !== 'cancelado' && (
              <button
                type="button"
                onClick={() => onBroadcastOrderAlert(order)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-semibold hover:bg-amber-100 transition-colors"
              >
                <BellRing className="w-4 h-4 text-amber-600" />
                <span>Alertar dispositivos</span>
              </button>
            )}
            {isAdmin && order.status === 'cancelado' && (
              <button
                type="button"
                onClick={() => onReactivate(order.id)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reactivar renta</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 text-xs font-semibold text-stone-700 hover:bg-stone-50 transition-colors"
            >
              {copied ? <Check className="w-4 h-4 text-teal-600" /> : <Copy className="w-4 h-4" />}
              <span>{copied ? 'Copiado' : 'Copiar resumen'}</span>
            </button>
          </div>

          <div className="space-y-3 border-t border-stone-100 pt-5 text-sm">
            <div>
              <p className="text-xs font-semibold text-stone-500">Fiesta / Evento</p>
              <p className="font-bold text-stone-900 mt-0.5">{order.eventType}</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <p className="text-xs font-semibold text-stone-500">Entrega programada</p>
                <p className="text-stone-900 font-semibold capitalize mt-0.5">
                  {formatSpanishLongDate(order.deliveryDate)}
                </p>
                <p className="font-mono text-xs text-violet-700 font-semibold tabular-nums">
                  {order.deliveryTime} hrs
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-500">Recolección</p>
                <p className="text-stone-900 font-semibold capitalize mt-0.5">
                  {formatSpanishLongDate(order.pickupDate)}
                </p>
                <p className="font-mono text-xs text-stone-600 tabular-nums">
                  {order.pickupTime} hrs
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-1 text-xs text-stone-700">
              <p className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-rose-500 shrink-0" />
                <span>{order.address}</span>
              </p>
              <p className="flex items-center gap-2 font-mono tabular-nums">
                <Phone className="w-4 h-4 text-teal-600 shrink-0" />
                <span>{order.clientPhone}</span>
              </p>
              <p className="flex items-center gap-2">
                <AlarmClock className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  {order.alarmEnabled
                    ? `Alarma configurada para el ${triggerDt.toLocaleDateString('es-MX', {
                        day: '2-digit',
                        month: 'short',
                      })} a las ${triggerDt.toLocaleTimeString('es-MX', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}`
                    : 'Alarma anticipada desactivada'}
                </span>
              </p>
            </div>
          </div>

          <div className="border-t border-stone-100 pt-5 space-y-3">
            <h3 className="text-xs font-bold text-stone-700">Equipo a entregar / preparar</h3>
            <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 overflow-hidden">
              {order.items.map((item) => (
                <div
                  key={item.itemId}
                  className="px-4 py-2.5 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-stone-900 tabular-nums">
                      {item.quantity}x
                    </span>{' '}
                    <span className="text-stone-800">{item.name}</span>
                  </div>
                  {isAdmin && (
                    <span className="font-mono text-stone-900 font-semibold tabular-nums">
                      {formatCurrency(item.quantity * item.unitPrice)}
                    </span>
                  )}
                </div>
              ))}
              {isAdmin && (
                <div className="px-4 py-3 bg-stone-50 space-y-1 text-xs tabular-nums">
                  <div className="flex justify-between text-stone-600">
                    <span>Total de renta</span>
                    <span className="font-mono font-bold text-stone-900">
                      {formatCurrency(order.totalAmount)}
                    </span>
                  </div>
                  <div className="flex justify-between text-stone-600">
                    <span>Anticipo recibido</span>
                    <span className="font-mono">{formatCurrency(order.depositAmount)}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-1 border-t border-stone-200">
                    <span>Saldo pendiente</span>
                    <span className={`font-mono ${balance > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                      {formatCurrency(balance)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {order.notes && (
            <div className="border-t border-stone-100 pt-4">
              <p className="text-xs font-semibold text-stone-500">Notas</p>
              <p className="text-xs text-stone-700 mt-1 leading-relaxed">{order.notes}</p>
            </div>
          )}
        </div>

        {isAdmin && (
          <div className="px-6 py-4 border-t border-rose-200/70 bg-gradient-to-r from-rose-50/70 via-white to-amber-50/70 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {order.status !== 'cancelado' && order.status !== 'recogido' && (
                <button
                  type="button"
                  onClick={() => onRequestCancel(order)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <XCircle className="w-4 h-4" />
                  <span>Cancelar renta</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onRequestDelete(order)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-rose-300 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>Eliminar renta</span>
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(order);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border-2 border-violet-200 bg-white text-xs font-bold text-violet-800 hover:bg-violet-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-4 h-4" />
              <span>Editar pedido</span>
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
