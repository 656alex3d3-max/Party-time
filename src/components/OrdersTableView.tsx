import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  BellRing,
  CheckCircle2,
  PackageCheck,
  Search,
  Truck,
  XCircle,
} from 'lucide-react';
import { InventoryItem, OrderStatus, RentalOrder, UserRole } from '../types/rental';
import {
  formatCurrency,
  formatOrderEquipmentSummary,
  formatSpanishDate,
  isAlarmDueNow,
} from '../utils/dateUtils';

interface OrdersTableViewProps {
  orders: RentalOrder[];
  inventory: InventoryItem[];
  userRole: UserRole;
  leadHours: number;
  onSelectOrder: (order: RentalOrder) => void;
  onBroadcastOrderAlert: (order: RentalOrder) => void;
  onMarkInProgress: (orderId: string) => void;
  onMarkDelivered: (orderId: string) => void;
  onMarkPickedUp: (orderId: string) => void;
  onNewOrder: () => void;
}

type FilterMode = 'todas' | 'pendiente' | 'alarma_24h' | 'entregado' | 'recogido';

const STATUS_LABELS: Record<OrderStatus, string> = {
  pendiente: 'Por preparar',
  en_curso: 'Preparando / En ruta',
  entregado: 'Entregada',
  recogido: 'Recogida',
  cancelado: 'Cancelada',
};

export const OrdersTableView: React.FC<OrdersTableViewProps> = ({
  orders,
  inventory,
  userRole,
  leadHours,
  onSelectOrder,
  onBroadcastOrderAlert,
  onMarkInProgress,
  onMarkDelivered,
  onMarkPickedUp,
  onNewOrder,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterMode>('todas');

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((order) => {
        if (filter === 'alarma_24h') {
          if (!isAlarmDueNow(order, new Date(), leadHours)) return false;
        } else if (filter === 'pendiente') {
          if (order.status !== 'pendiente' && order.status !== 'en_curso') return false;
        } else if (filter !== 'todas' && order.status !== filter) {
          return false;
        }

        if (!q) return true;
        return (
          order.clientName.toLowerCase().includes(q) ||
          order.folio.toLowerCase().includes(q) ||
          order.address.toLowerCase().includes(q) ||
          order.eventType.toLowerCase().includes(q) ||
          order.clientPhone.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  }, [orders, search, filter, leadHours]);

  const counts = useMemo(() => {
    return {
      todas: orders.length,
      pendiente: orders.filter((o) => o.status === 'pendiente' || o.status === 'en_curso').length,
      alarma_24h: orders.filter((o) => isAlarmDueNow(o, new Date(), leadHours)).length,
      entregado: orders.filter((o) => o.status === 'entregado').length,
      recogido: orders.filter((o) => o.status === 'recogido').length,
    };
  }, [orders, leadHours]);

  return (
    <div className="space-y-5">
      {/* Toolbar: Search + Segmented Status Filter */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-gradient-to-r from-violet-50/80 via-white to-rose-50/70 border border-violet-200/80 rounded-2xl p-4">
        <div className="relative w-full lg:max-w-sm">
          <Search className="w-4 h-4 text-violet-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar fiesta, cliente, folio o dirección..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-violet-200 bg-white text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-violet-500/25 focus:border-violet-500"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-violet-100/70 rounded-xl overflow-x-auto">
          {(
            [
              { id: 'todas', label: `Todas (${counts.todas})` },
              { id: 'pendiente', label: `Pendientes (${counts.pendiente})` },
              { id: 'alarma_24h', label: `Alarma 24h (${counts.alarma_24h})` },
              { id: 'entregado', label: `Entregadas (${counts.entregado})` },
              { id: 'recogido', label: `Recogidas (${counts.recogido})` },
            ] as Array<{ id: FilterMode; label: string }>
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                filter === tab.id
                  ? 'bg-violet-600 text-white shadow-xs'
                  : 'text-violet-900 hover:bg-white/70'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Table Surface */}
      <div className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        {filteredOrders.length === 0 ? (
          <div className="px-6 py-16 text-center space-y-3">
            <Truck className="w-8 h-8 text-rose-300 mx-auto" />
            <div>
              <p className="text-sm font-semibold text-stone-800">
                No se encontraron rentas con ese filtro
              </p>
              <p className="text-xs text-stone-500 mt-1">
                Prueba limpiando la búsqueda para ver todos los pedidos.
              </p>
            </div>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={onNewOrder}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
              >
                Nueva renta
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-stone-200 bg-gradient-to-r from-violet-50/80 via-rose-50/60 to-amber-50/60 text-xs font-bold text-stone-700">
                  <th className="py-3.5 px-4 whitespace-nowrap">Folio</th>
                  <th className="py-3.5 px-4">Fiesta / Cliente</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Fecha de entrega</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Equipo a preparar</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Alarma 1 día antes</th>
                  <th className="py-3.5 px-4 whitespace-nowrap">Estado</th>
                  {userRole === 'admin' && (
                    <th className="py-3.5 px-4 text-right whitespace-nowrap">Total / Saldo</th>
                  )}
                  <th className="py-3.5 px-4 text-right whitespace-nowrap">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {filteredOrders.map((order) => {
                  const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
                  const alarmDue = isAlarmDueNow(order, new Date(), leadHours);
                  const balance = Math.max(0, order.totalAmount - order.depositAmount);

                  return (
                    <tr
                      key={order.id}
                      className="hover:bg-rose-50/35 transition-colors"
                    >
                      <td className="py-3.5 px-4 font-mono text-xs font-bold text-violet-700 whitespace-nowrap">
                        {order.folio}
                      </td>
                      <td className="py-3.5 px-4 min-w-[210px]">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          className="font-bold text-stone-900 hover:text-rose-600 text-left block"
                        >
                          {order.eventType} — {order.clientName}
                        </button>
                        <p className="text-xs text-stone-500 truncate max-w-[270px]">
                          {order.address}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="text-stone-900 font-semibold text-xs tabular-nums">
                          {formatSpanishDate(order.deliveryDate)}
                        </div>
                        <div className="font-mono text-xs text-stone-500 tabular-nums">
                          Entrega {order.deliveryTime} · Recoge {order.pickupTime}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-stone-800 font-medium tabular-nums max-w-[250px]">
                        {equipmentSummary}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {!order.alarmEnabled ? (
                          <span className="text-stone-400">Desactivada</span>
                        ) : alarmDue ? (
                          <span className="inline-flex items-center gap-1 text-red-600 font-bold">
                            <AlarmClock className="w-3.5 h-3.5" />
                            <span>Activa ahora</span>
                          </span>
                        ) : order.alarmAckAt ? (
                          <span className="text-stone-500">Atendida</span>
                        ) : (
                          <span className="text-violet-700 font-semibold">Programada (24h)</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs font-bold">
                        {order.status === 'entregado' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[order.status]}</span>
                          </span>
                        ) : order.status === 'recogido' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <PackageCheck className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[order.status]}</span>
                          </span>
                        ) : order.status === 'cancelado' ? (
                          <span className="inline-flex items-center gap-1 text-stone-500">
                            <XCircle className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[order.status]}</span>
                          </span>
                        ) : order.status === 'en_curso' ? (
                          <span className="inline-flex items-center gap-1 text-amber-700">
                            <Truck className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[order.status]}</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-red-600">
                            <Truck className="w-3.5 h-3.5" />
                            <span>{STATUS_LABELS[order.status]}</span>
                          </span>
                        )}
                      </td>
                      {userRole === 'admin' && (
                        <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono text-xs tabular-nums">
                          <div className="font-bold text-stone-900">
                            {formatCurrency(order.totalAmount)}
                          </div>
                          <div className={balance > 0 ? 'text-amber-700' : 'text-emerald-700'}>
                            {balance > 0 ? `Resta ${formatCurrency(balance)}` : 'Liquidado'}
                          </div>
                        </td>
                      )}
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onBroadcastOrderAlert(order)}
                            title="Alertar en todos los dispositivos sobre este pedido"
                            className="p-1.5 rounded-xl border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors"
                          >
                            <BellRing className="w-3.5 h-3.5" />
                          </button>
                          {order.status === 'pendiente' && (
                            <button
                              type="button"
                              onClick={() => onMarkInProgress(order.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
                            >
                              Preparar
                            </button>
                          )}
                          {(order.status === 'pendiente' || order.status === 'en_curso') && (
                            <button
                              type="button"
                              onClick={() => onMarkDelivered(order.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                            >
                              Entregar
                            </button>
                          )}
                          {order.status === 'entregado' && (
                            <button
                              type="button"
                              onClick={() => onMarkPickedUp(order.id)}
                              className="px-2.5 py-1.5 rounded-xl bg-stone-800 text-white text-xs font-semibold hover:bg-stone-900 transition-colors"
                            >
                              Recoger
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className="px-2.5 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
                          >
                            Detalle
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
