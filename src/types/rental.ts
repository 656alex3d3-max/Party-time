export type UserRole = 'admin' | 'trabajador';

export interface SessionUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
}

export interface ManagedUser {
  id: string;
  username: string;
  displayName: string;
  role: UserRole;
  createdAt: string;
}

export interface ConnectedDevice {
  clientId: string;
  username: string;
  displayName: string;
  role: UserRole;
  connectedAt: string;
}

export type OrderStatus = 'pendiente' | 'en_curso' | 'entregado' | 'recogido' | 'cancelado';

export type SoundProfile = 'phone_alarm' | 'party_marimba' | 'celebration_bell' | 'dispatch_alert';

export type ItemCategory = 'sillas' | 'mesas' | 'brincabrincas' | 'calentones' | 'carpas' | 'otro';

export interface InventoryItem {
  id: string;
  name: string;
  category: ItemCategory;
  unitPrice: number;
  totalStock: number;
  description: string;
}

export interface PackageLineItem {
  itemId: string;
  name: string;
  quantity: number;
}

export interface RentalPackage {
  id: string;
  name: string;
  description: string;
  price: number;
  items: PackageLineItem[];
  createdAt: string;
}

export interface RentalLineItem {
  itemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
}

export interface RentalOrder {
  id: string;
  folio: string;
  clientName: string;
  clientPhone: string;
  eventType: string;
  address: string;
  deliveryDate: string; // YYYY-MM-DD
  deliveryTime: string; // HH:mm
  pickupDate: string; // YYYY-MM-DD
  pickupTime: string; // HH:mm
  items: RentalLineItem[];
  totalAmount: number;
  depositAmount: number;
  status: OrderStatus;
  notes: string;
  alarmEnabled: boolean; // Alarma 1 día antes de la entrega
  alarmAckAt: string | null; // ISO timestamp si ya fue atendida o silenciada
  alarmSnoozedUntil: string | null; // ISO timestamp si fue pospuesta
  createdAt: string;
}

export interface AlarmSettings {
  soundEnabled: boolean;
  volume: number; // 0 to 1
  soundProfile: SoundProfile;
  repeatAlarmSound: boolean;
  alarmDurationSeconds: number; // 15, 30, 60, or 0 (hasta confirmar)
  systemNotificationsEnabled: boolean;
  leadHours: number; // Default 24 (1 día antes)
}

export interface AppNotification {
  id: string;
  type: 'agenda_nueva' | 'alarma_24h' | 'entrega_completada' | 'sistema';
  title: string;
  message: string;
  orderId?: string;
  createdAt: string;
  read: boolean;
  osDelivered: boolean;
}

export type ActiveTab = 'agenda' | 'pedidos' | 'inventario' | 'alertas' | 'usuarios';
