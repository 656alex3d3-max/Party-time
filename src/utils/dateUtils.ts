import { InventoryItem, RentalOrder } from '../types/rental';

export function toLocalDateString(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  return toLocalDateString(dt);
}

export function parseDeliveryDateTime(dateStr: string, timeStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = (timeStr || '09:00').split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, 0, 0);
}

/**
 * Calcula el momento exacto en que debe sonar la alarma anticipada (por defecto 24h / 1 día antes).
 */
export function getAlarmTriggerDate(order: RentalOrder, leadHours = 24): Date {
  const deliveryDt = parseDeliveryDateTime(order.deliveryDate, order.deliveryTime);
  return new Date(deliveryDt.getTime() - leadHours * 60 * 60 * 1000);
}

/**
 * Determina si una orden tiene la alarma de "1 día antes" activa en este momento.
 */
export function isAlarmDueNow(
  order: RentalOrder,
  now: Date = new Date(),
  leadHours = 24
): boolean {
  if (!order.alarmEnabled) return false;
  if (order.status === 'entregado' || order.status === 'recogido' || order.status === 'cancelado') {
    return false;
  }
  if (order.alarmAckAt) return false;
  if (order.alarmSnoozedUntil && new Date(order.alarmSnoozedUntil).getTime() > now.getTime()) {
    return false;
  }

  const triggerDt = getAlarmTriggerDate(order, leadHours);
  const deliveryDt = parseDeliveryDateTime(order.deliveryDate, order.deliveryTime);

  // Activa desde (entrega - 24h) hasta 6 horas después de la hora de entrega por si hubo retraso
  const windowEnd = new Date(deliveryDt.getTime() + 6 * 60 * 60 * 1000);
  return now.getTime() >= triggerDt.getTime() && now.getTime() <= windowEnd.getTime();
}

export function isDeliveryTomorrow(deliveryDate: string, now: Date = new Date()): boolean {
  const tomorrowStr = addDays(toLocalDateString(now), 1);
  return deliveryDate === tomorrowStr;
}

export function isDeliveryToday(deliveryDate: string, now: Date = new Date()): boolean {
  return deliveryDate === toLocalDateString(now);
}

export function formatSpanishDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatSpanishLongDate(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Ahora mismo';
  if (mins < 60) return `Hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Hace ${hours} h`;
  const days = Math.floor(hours / 24);
  return `Hace ${days} d`;
}

/**
 * Calcula cuántas unidades de cada artículo están reservadas para una fecha dada.
 */
export function getReservedQuantitiesOnDate(
  orders: RentalOrder[],
  dateStr: string,
  excludeOrderId?: string
): Record<string, number> {
  const reserved: Record<string, number> = {};
  for (const order of orders) {
    if (order.id === excludeOrderId) continue;
    if (order.status === 'cancelado' || order.status === 'recogido') continue;
    if (dateStr >= order.deliveryDate && dateStr <= order.pickupDate) {
      for (const item of order.items) {
        reserved[item.itemId] = (reserved[item.itemId] || 0) + item.quantity;
      }
    }
  }
  return reserved;
}

export function getItemReservedOnDate(
  orders: RentalOrder[],
  itemId: string,
  dateStr: string,
  excludeOrderId?: string
): number {
  const map = getReservedQuantitiesOnDate(orders, dateStr, excludeOrderId);
  return map[itemId] || 0;
}

export function getChairsAndTablesSummary(
  order: RentalOrder,
  inventory: InventoryItem[]
): { sillas: number; mesas: number; brincabrincas: number; calentones: number; carpas: number; otros: number } {
  let sillas = 0;
  let mesas = 0;
  let brincabrincas = 0;
  let calentones = 0;
  let carpas = 0;
  let otros = 0;

  for (const line of order.items) {
    const inv = inventory.find((i) => i.id === line.itemId);
    const cat = inv?.category;
    const lower = line.name.toLowerCase();

    if (cat === 'sillas' || lower.includes('silla')) {
      sillas += line.quantity;
    } else if (cat === 'mesas' || lower.includes('mesa')) {
      mesas += line.quantity;
    } else if (cat === 'brincabrincas' || lower.includes('brincabrinca')) {
      brincabrincas += line.quantity;
    } else if (cat === 'calentones' || lower.includes('calentón') || lower.includes('calenton')) {
      calentones += line.quantity;
    } else if (cat === 'carpas' || lower.includes('carpa')) {
      carpas += line.quantity;
    } else {
      otros += line.quantity;
    }
  }
  return { sillas, mesas, brincabrincas, calentones, carpas, otros };
}

export function formatOrderEquipmentSummary(
  order: RentalOrder,
  inventory: InventoryItem[]
): string {
  const s = getChairsAndTablesSummary(order, inventory);
  const parts: string[] = [];
  if (s.sillas > 0) parts.push(`${s.sillas} ${s.sillas === 1 ? 'silla' : 'sillas'}`);
  if (s.mesas > 0) parts.push(`${s.mesas} ${s.mesas === 1 ? 'mesa' : 'mesas'}`);
  if (s.brincabrincas > 0) parts.push(`${s.brincabrincas} ${s.brincabrincas === 1 ? 'brincabrinca' : 'brincabrincas'}`);
  if (s.calentones > 0) parts.push(`${s.calentones} ${s.calentones === 1 ? 'calentón' : 'calentones'}`);
  if (s.carpas > 0) parts.push(`${s.carpas} ${s.carpas === 1 ? 'carpa 6×3m' : 'carpas 6×3m'}`);
  if (s.otros > 0) parts.push(`${s.otros} extras`);
  return parts.join(' · ') || 'Sin artículos';
}

export function getMonthCalendarDays(year: number, monthIndex: number): Array<{
  dateStr: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}> {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  // Lunes = 0 ... Domingo = 6
  const startWeekday = (firstDayOfMonth.getDay() + 6) % 7;
  const startDate = new Date(year, monthIndex, 1 - startWeekday);

  const cells: Array<{ dateStr: string; dayNumber: number; inCurrentMonth: boolean }> = [];
  for (let i = 0; i < 42; i++) {
    const current = new Date(startDate);
    current.setDate(startDate.getDate() + i);
    cells.push({
      dateStr: toLocalDateString(current),
      dayNumber: current.getDate(),
      inCurrentMonth: current.getMonth() === monthIndex,
    });
  }
  return cells;
}
