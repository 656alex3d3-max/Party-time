import { AlarmSettings, InventoryItem, RentalOrder } from '../types/rental';

export const INITIAL_INVENTORY: InventoryItem[] = [];

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  soundEnabled: true,
  volume: 0.85,
  soundProfile: 'phone_alarm',
  repeatAlarmSound: true,
  alarmDurationSeconds: 30,
  systemNotificationsEnabled: true,
  leadHours: 24,
};

export function createSeedOrders(): RentalOrder[] {
  return [];
}
