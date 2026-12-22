import React, { useMemo, useState } from 'react';
import {
  AlarmClock,
  Armchair,
  BellRing,
  CalendarCheck2,
  CalendarPlus,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  MapPin,
  PackageCheck,
  PartyPopper,
  Phone,
  Trash2,
  Truck,
  XCircle,
} from 'lucide-react';
import { InventoryItem, RentalOrder, UserRole } from '../types/rental';
import {
  addDays,
  formatCurrency,
  formatOrderEquipmentSummary,
  formatSpanishLongDate,
  getMonthCalendarDays,
  getReservedQuantitiesOnDate,
  isAlarmDueNow,
  toLocalDateString,
} from '../utils/dateUtils';

interface CalendarAgendaViewProps {
  orders: RentalOrder[];
  inventory: InventoryItem[];
  selectedDate: string;
  userRole: UserRole;
  onSelectDate: (dateStr: string) => void;
  onNewOrderForDate: (dateStr: string) => void;
  onSelectOrder: (order: RentalOrder) => void;
  onMarkInProgress: (orderId: string) => void;
  onMarkDelivered: (orderId: string) => void;
  onMarkPickedUp: (orderId: string) => void;
  onRequestCancelOrder: (order: RentalOrder) => void;
  onRequestDeleteOrder: (order: RentalOrder) => void;
  onBroadcastOrderAlert: (order: RentalOrder) => void;
  leadHours: number;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

export const CalendarAgendaView: React.FC<CalendarAgendaViewProps> = ({
  orders,
  inventory,
  selectedDate,
  userRole,
  onSelectDate,
  onNewOrderForDate,
  onSelectOrder,
  onMarkInProgress,
  onMarkDelivered,
  onMarkPickedUp,
  onRequestCancelOrder,
  onRequestDeleteOrder,
  onBroadcastOrderAlert,
  leadHours,
}) => {
  const todayStr = toLocalDateString(new Date());
  const tomorrowStr = addDays(todayStr, 1);

  const initialYear = Number(selectedDate.slice(0, 4));
  const initialMonth = Number(selectedDate.slice(5, 7)) - 1;
  const [viewYear, setViewYear] = useState(initialYear);
  const [viewMonth, setViewMonth] = useState(initialMonth);

  const monthCells = useMemo(
    () => getMonthCalendarDays(viewYear, viewMonth),
    [viewYear, viewMonth]
  );

  const monthLabel = useMemo(() => {
    const dt = new Date(viewYear, viewMonth, 1);
    const label = dt.toLocaleDateString('es-MX', { month: 'long', year: 'numeric' });
    return label.charAt(0).toUpperCase() + label.slice(1);
  }, [viewYear, viewMonth]);

  const metrics = useMemo(() => {
    const deliveriesToday = orders.filter(
      (o) => o.deliveryDate === todayStr && o.status !== 'cancelado'
    ).length;
    const deliveriesTomorrow = orders.filter(
      (o) => o.deliveryDate === tomorrowStr && (o.status === 'pendiente' || o.status === 'en_curso')
    ).length;

    const reservedToday = getReservedQuantitiesOnDate(orders, todayStr);
    let sillasHoy = 0;
    let equipoMayorHoy = 0;
    for (const item of inventory) {
      const qty = reservedToday[item.id] || 0;
      if (item.category === 'sillas') sillasHoy += qty;
      else equipoMayorHoy += qty;
    }

    return { deliveriesToday, deliveriesTomorrow, sillasHoy, equipoMayorHoy };
  }, [orders, inventory, todayStr, tomorrowStr]);

  const dayEvents = useMemo(() => {
    const deliveries = orders
      .filter((o) => o.deliveryDate === selectedDate && o.status !== 'cancelado')
      .sort((a, b) => a.deliveryTime.localeCompare(b.deliveryTime));

    const pickups = orders
      .filter(
        (o) =>
          o.pickupDate === selectedDate &&
          o.status !== 'cancelado' &&
          o.deliveryDate !== selectedDate
      )
      .sort((a, b) => a.pickupTime.localeCompare(b.pickupTime));

    return { deliveries, pickups };
  }, [orders, selectedDate]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleGoToday = () => {
    const now = new Date();
    setViewYear(now.getFullYear());
    setViewMonth(now.getMonth());
    onSelectDate(toLocalDateString(now));
  };

  return (
    <div className="space-y-6">
      {/* KPI strip - vibrant cheerful Party Time cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-gradient-to-br from-rose-100 via-pink-50 to-white border-2 border-rose-200 rounded-3xl p-4 sm:p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <p className="text-xs font-extrabold text-rose-800">Entregas de hoy</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-rose-950 tabular-nums">
              {metrics.deliveriesToday}
            </p>
            <p className="mt-1 text-xs font-medium text-rose-800/80">Eventos programados hoy</p>
          </div>
          <div className="p-3 rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shrink-0 shadow-xs">
            <CalendarCheck2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-amber-100 via-yellow-50 to-white border-2 border-amber-200 rounded-3xl p-4 sm:p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <p className="text-xs font-extrabold text-amber-800">Mañana (Alarma 24h)</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-amber-950 tabular-nums">
              {metrics.deliveriesTomorrow}
            </p>
            <p className="mt-1 text-xs font-medium text-amber-800/80">Con aviso anticipado activo</p>
          </div>
          <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shrink-0 shadow-xs">
            <AlarmClock className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-violet-100 via-fuchsia-50 to-white border-2 border-violet-200 rounded-3xl p-4 sm:p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <p className="text-xs font-extrabold text-violet-800">Sillas en renta hoy</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-violet-950 tabular-nums">
              {metrics.sillasHoy}
            </p>
            <p className="mt-1 text-xs font-medium text-violet-800/80">Asignadas para hoy</p>
          </div>
          <div className="p-3 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white shrink-0 shadow-xs">
            <Armchair className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-gradient-to-br from-teal-100 via-emerald-50 to-white border-2 border-teal-200 rounded-3xl p-4 sm:p-5 flex items-start justify-between gap-3 shadow-xs">
          <div>
            <p className="text-xs font-extrabold text-teal-800">Mesas y equipo hoy</p>
            <p className="mt-1.5 font-display text-3xl font-extrabold text-teal-950 tabular-nums">
              {metrics.equipoMayorHoy}
            </p>
            <p className="mt-1 text-xs font-medium text-teal-800/80">Resto de equipo en salida</p>
          </div>
          <div className="p-3 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 text-white shrink-0 shadow-xs">
            <PartyPopper className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Split: Calendar (left) + Selected Day Schedule (right) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Calendar Panel */}
        <section className="xl:col-span-7 bg-white border-2 border-rose-200/80 rounded-3xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-rose-200/70 bg-gradient-to-r from-violet-100 via-pink-100/80 to-amber-100 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-base sm:text-lg font-bold text-stone-900">
              {monthLabel}
            </h2>

            <div className="flex items-center gap-3 flex-wrap">
              <div className="flex items-center gap-3 text-[11px] font-bold">
                <span className="inline-flex items-center gap-1.5 text-red-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" />
                  <span>Por preparar / Pendiente</span>
                </span>
                <span className="inline-flex items-center gap-1.5 text-emerald-700">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-600 inline-block" />
                  <span>Entregada / Lista</span>
                </span>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleGoToday}
                  className="px-3.5 py-1.5 rounded-xl border border-rose-200 bg-white text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap"
                >
                  Hoy
                </button>
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  aria-label="Mes anterior"
                  className="p-2 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-rose-50 transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  aria-label="Mes siguiente"
                  className="p-2 rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-rose-50 transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-7 border-b border-stone-200 bg-violet-50/55">
            {WEEKDAYS.map((day) => (
              <div
                key={day}
                className="py-2.5 text-center text-xs font-bold text-violet-800"
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-stone-100">
            {monthCells.map((cell) => {
              const dayDeliveries = orders.filter(
                (o) => o.deliveryDate === cell.dateStr && o.status !== 'cancelado'
              );
              const dayPickups = orders.filter(
                (o) =>
                  o.pickupDate === cell.dateStr &&
                  o.status !== 'cancelado' &&
                  o.deliveryDate !== cell.dateStr
              );
              const hasDueAlarm = dayDeliveries.some((o) =>
                isAlarmDueNow(o, new Date(), leadHours)
              );
              const isSelected = cell.dateStr === selectedDate;
              const isToday = cell.dateStr === todayStr;

              return (
                <button
                  key={cell.dateStr}
                  type="button"
                  onClick={() => onSelectDate(cell.dateStr)}
                  className={`min-h-[92px] sm:min-h-[106px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors focus-visible:outline-2 focus-visible:outline-rose-600 ${
                    isSelected
                      ? 'bg-rose-100/70 ring-2 ring-inset ring-rose-500'
                      : cell.inCurrentMonth
                        ? 'bg-white hover:bg-amber-50/60'
                        : 'bg-stone-50/70 text-stone-400 hover:bg-stone-100/70'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span
                      className={`font-mono text-xs tabular-nums ${
                        isToday
                          ? 'px-2 py-0.5 rounded-lg bg-rose-600 text-white font-bold'
                          : isSelected
                            ? 'font-bold text-rose-800'
                            : cell.inCurrentMonth
                              ? 'font-semibold text-stone-700'
                              : 'text-stone-400'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {hasDueAlarm && (
                      <AlarmClock
                        className="w-3.5 h-3.5 text-red-600 shrink-0"
                        aria-label="Alarma activa"
                      />
                    )}
                  </div>

                  <div className="space-y-1 mt-1.5 w-full">
                    {dayDeliveries.slice(0, 2).map((ord) => {
                      const isDone = ord.status === 'entregado' || ord.status === 'recogido';
                      return (
                        <div
                          key={ord.id}
                          title={`${ord.deliveryTime} · ${ord.eventType} (${ord.clientName})`}
                          className={`text-[11px] leading-tight truncate px-1.5 py-0.5 rounded-md font-semibold ${
                            isDone
                              ? 'bg-emerald-600 text-white'
                              : 'bg-red-600 text-white'
                          }`}
                        >
                          <span className="font-mono">{ord.deliveryTime}</span>{' '}
                          <span>{ord.eventType}</span>
                        </div>
                      );
                    })}
                    {dayDeliveries.length > 2 && (
                      <div className="text-[11px] font-bold text-rose-600 px-1 tabular-nums">
                        +{dayDeliveries.length - 2} fiestas más
                      </div>
                    )}
                    {dayDeliveries.length === 0 && dayPickups.length > 0 && (
                      <div className="text-[11px] truncate px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-900 font-medium">
                        {dayPickups.length}{' '}
                        {dayPickups.length === 1 ? 'recolección' : 'recolecciones'}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day Agenda Detail */}
        <section className="xl:col-span-5 bg-white border-2 border-rose-200/80 rounded-3xl overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-rose-200/70 flex items-center justify-between gap-3 bg-gradient-to-r from-rose-600 via-fuchsia-600 to-amber-500 text-white">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-rose-100">Eventos del día</p>
              <h3 className="font-display text-base font-bold text-white capitalize truncate">
                {formatSpanishLongDate(selectedDate)}
              </h3>
            </div>
            {userRole === 'admin' && (
              <button
                type="button"
                onClick={() => onNewOrderForDate(selectedDate)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-rose-700 text-xs font-bold hover:bg-rose-50 transition-colors whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-3.5 h-3.5" />
                <span>Agendar aquí</span>
              </button>
            )}
          </div>

          <div className="divide-y divide-stone-100">
            {dayEvents.deliveries.length === 0 && dayEvents.pickups.length === 0 ? (
              <div className="px-6 py-14 text-center space-y-3 bg-gradient-to-b from-white to-rose-50/35">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
                  <PartyPopper className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-sm font-bold text-stone-800">
                    Día libre para nuevas fiestas
                  </p>
                  <p className="text-xs text-stone-500 mt-1">
                    No hay entregas ni recolecciones registradas para esta fecha.
                  </p>
                </div>
                {userRole === 'admin' && (
                  <button
                    type="button"
                    onClick={() => onNewOrderForDate(selectedDate)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    <span>Agendar renta para este día</span>
                  </button>
                )}
              </div>
            ) : (
              <>
                {dayEvents.deliveries.map((order) => {
                  const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
                  const alarmActive = isAlarmDueNow(order, new Date(), leadHours);
                  const balance = Math.max(0, order.totalAmount - order.depositAmount);
                  const isDone = order.status === 'entregado' || order.status === 'recogido';

                  return (
                    <div key={order.id} className="p-5 hover:bg-rose-50/35 transition-colors">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-stone-500">
                            <span className="font-mono font-bold text-violet-700 tabular-nums">
                              Entrega {order.deliveryTime}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-rose-600">
                              {order.folio}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-bold text-stone-800">{order.eventType}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className="mt-1 font-display text-base font-bold text-stone-900 hover:text-rose-600 text-left block truncate"
                          >
                            {order.clientName}
                          </button>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-xs font-bold shrink-0 ${
                            isDone ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {order.status === 'entregado' ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Entregada</span>
                            </>
                          ) : order.status === 'recogido' ? (
                            <>
                              <PackageCheck className="w-3.5 h-3.5" />
                              <span>Recogida</span>
                            </>
                          ) : order.status === 'en_curso' ? (
                            <>
                              <Truck className="w-3.5 h-3.5" />
                              <span>Preparando / En ruta</span>
                            </>
                          ) : alarmActive ? (
                            <>
                              <AlarmClock className="w-3.5 h-3.5" />
                              <span>Alarma 24h</span>
                            </>
                          ) : (
                            <>
                              <Truck className="w-3.5 h-3.5" />
                              <span>Por preparar</span>
                            </>
                          )}
                        </span>
                      </div>

                      <div className="mt-2.5 space-y-1 text-xs text-stone-600">
                        <p className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          <span className="truncate">{order.address}</span>
                        </p>
                        <p className="flex items-center gap-1.5 font-mono tabular-nums">
                          <Phone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                          <span>{order.clientPhone}</span>
                        </p>
                      </div>

                      <div className="mt-3 pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="text-stone-800 font-semibold tabular-nums">
                          {equipmentSummary}
                        </div>
                        {userRole === 'admin' && (
                          <div className="font-mono text-stone-900 font-bold tabular-nums">
                            {formatCurrency(order.totalAmount)}
                            {balance > 0 && (
                              <span className="text-amber-700 font-semibold ml-1.5">
                                (Resta {formatCurrency(balance)})
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSelectOrder(order)}
                          className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
                        >
                          {userRole === 'admin' ? 'Ver / Editar precio' : 'Ver detalle'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onBroadcastOrderAlert(order)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                          title="Enviar alerta sonora de este pedido a todos los dispositivos"
                        >
                          <BellRing className="w-3.5 h-3.5 text-amber-700" />
                          <span>Alertar equipo</span>
                        </button>
                        {order.status === 'pendiente' && (
                          <button
                            type="button"
                            onClick={() => onMarkInProgress(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
                          >
                            Iniciar preparación
                          </button>
                        )}
                        {(order.status === 'pendiente' || order.status === 'en_curso') && (
                          <button
                            type="button"
                            onClick={() => onMarkDelivered(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                          >
                            Marcar entregada
                          </button>
                        )}
                        {order.status === 'entregado' && (
                          <button
                            type="button"
                            onClick={() => onMarkPickedUp(order.id)}
                            className="px-3 py-1.5 rounded-xl bg-teal-700 text-white text-xs font-bold hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
                          >
                            Marcar recogida
                          </button>
                        )}
                        {userRole === 'admin' && order.status !== 'recogido' && (
                          <button
                            type="button"
                            onClick={() => onRequestCancelOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-amber-300 bg-amber-50 text-xs font-bold text-amber-800 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Cancelar renta</span>
                          </button>
                        )}
                        {userRole === 'admin' && (
                          <button
                            type="button"
                            onClick={() => onRequestDeleteOrder(order)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-rose-300 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}

                {dayEvents.pickups.map((order) => {
                  const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
                  return (
                    <div
                      key={`pickup-${order.id}`}
                      className="p-5 bg-amber-50/45 hover:bg-amber-50/75 transition-colors"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 text-xs text-stone-600">
                            <span className="font-mono font-bold text-amber-800 tabular-nums">
                              Recolección {order.pickupTime}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{order.folio}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-semibold text-stone-800">{order.eventType}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectOrder(order)}
                            className="mt-1 font-display text-sm font-bold text-stone-900 hover:text-rose-600"
                          >
                            {order.clientName}
                          </button>
                          <p className="text-xs text-stone-600 mt-1 tabular-nums">
                            Recoger {equipmentSummary} en {order.address}
                          </p>
                        </div>
                        {order.status === 'entregado' && (
                          <button
                            type="button"
                            onClick={() => onMarkPickedUp(order.id)}
                            className="px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                          >
                            Marcar recogida
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
