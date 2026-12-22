import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActiveAlarmBanner } from './components/ActiveAlarmBanner';
import { AlertsSoundView } from './components/AlertsSoundView';
import { AuthScreen } from './components/AuthScreen';
import { CalendarAgendaView } from './components/CalendarAgendaView';
import { ConfirmActionModal } from './components/ConfirmActionModal';
import { InventoryView } from './components/InventoryView';
import { NotificationDrawer } from './components/NotificationDrawer';
import { OrderDetailDrawer } from './components/OrderDetailDrawer';
import { OrderFormModal } from './components/OrderFormModal';
import { OrdersTableView } from './components/OrdersTableView';
import { Sidebar } from './components/Sidebar';
import { ToastBar, ToastMessage } from './components/ToastBar';
import { TopBar } from './components/TopBar';
import { UsersView } from './components/UsersView';
import { DEFAULT_ALARM_SETTINGS } from './data/initialData';
import {
  ActiveTab,
  AlarmSettings,
  AppNotification,
  ConnectedDevice,
  InventoryItem,
  ItemCategory,
  PackageLineItem,
  RentalOrder,
  RentalPackage,
  SessionUser,
} from './types/rental';
import {
  broadcastServerAlert,
  createServerInventoryItem,
  createServerOrder,
  createServerPackage,
  deleteServerInventoryItem,
  deleteServerOrder,
  deleteServerPackage,
  fetchAuthStatus,
  fetchSharedState,
  getAuthToken,
  setAuthToken,
  updateServerInventoryItem,
  updateServerOrder,
  updateServerPackage,
} from './utils/apiClient';
import {
  addDays,
  formatOrderEquipmentSummary,
  formatSpanishDate,
  isAlarmDueNow,
  toLocalDateString,
} from './utils/dateUtils';
import {
  dispatchToNotificationBar,
  getNotificationPermissionState,
  initNotificationServiceWorker,
  requestSystemNotificationPermission,
  SystemPermissionState,
} from './utils/notifications';
import { connectRealtimeSocket, RealtimeEvent } from './utils/realtimeClient';
import {
  playBookingChime,
  playAlarmAlert,
  playSuccessTone,
  startAlarmLoop,
  stopAlarmLoop,
  unlockAudio,
} from './utils/soundEngine';

const LOCAL_PREF_KEYS = {
  settings: 'party_time_alarm_settings_v3',
  notifications: 'party_time_notifications_v2',
};

function loadLocalPref<T>(key: string, fallback: () => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback();
    return JSON.parse(raw) as T;
  } catch {
    return fallback();
  }
}

export default function App() {
  // Authentication & multi-device real-time state
  const [authStatusLoading, setAuthStatusLoading] = useState(true);
  const [authStatus, setAuthStatus] = useState({
    needsSetup: false,
    hasWorkerConfigured: false,
    envManaged: false,
  });
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);

  // Workspace navigation & shared data
  const [activeTab, setActiveTab] = useState<ActiveTab>('agenda');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => toLocalDateString(new Date()));

  const [orders, setOrders] = useState<RentalOrder[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [packages, setPackages] = useState<RentalPackage[]>([]);
  const [confirmState, setConfirmState] = useState<
    | { kind: 'cancel-order'; order: RentalOrder }
    | { kind: 'delete-order'; order: RentalOrder }
    | { kind: 'delete-inventory'; item: InventoryItem }
    | { kind: 'delete-package'; pkg: RentalPackage }
    | null
  >(null);
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(() => {
    const loaded = loadLocalPref(LOCAL_PREF_KEYS.settings, () => DEFAULT_ALARM_SETTINGS);
    const validProfiles = ['phone_alarm', 'party_marimba', 'celebration_bell', 'dispatch_alert'];
    if (!validProfiles.includes(loaded.soundProfile)) {
      return { ...loaded, soundProfile: 'phone_alarm' };
    }
    return loaded;
  });
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    loadLocalPref(LOCAL_PREF_KEYS.notifications, () => [])
  );

  const [osPermission, setOsPermission] = useState<SystemPermissionState>(() =>
    getNotificationPermissionState()
  );
  const [notifDrawerOpen, setNotifDrawerOpen] = useState(false);
  const [orderModalOpen, setOrderModalOpen] = useState(false);
  const [modalDefaultDate, setModalDefaultDate] = useState<string | undefined>(undefined);
  const [editingOrder, setEditingOrder] = useState<RentalOrder | null>(null);
  const [detailOrderId, setDetailOrderId] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [nowTick, setNowTick] = useState(() => new Date());

  // Alarm audio & Countdown Timer state
  const [isAlarmAudioPlaying, setIsAlarmAudioPlaying] = useState(false);
  const [timerRemainingSec, setTimerRemainingSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerRinging, setTimerRinging] = useState(false);
  const [timerLabel, setTimerLabel] = useState('');
  const timerTargetEndRef = useRef<number | null>(null);
  const firedAlarmIdsRef = useRef<Set<string>>(new Set());
  const inventoryRef = useRef<InventoryItem[]>(inventory);
  inventoryRef.current = inventory;

  // Check initial auth / first-run setup state
  const refreshAuthStatus = useCallback(async () => {
    try {
      const status = await fetchAuthStatus();
      setAuthStatus(status);
    } catch {
      // ignore transient network errors on boot
    } finally {
      setAuthStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuthStatus();
  }, [refreshAuthStatus]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_PREF_KEYS.settings, JSON.stringify(alarmSettings));
    } catch {
      // ignore
    }
  }, [alarmSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_PREF_KEYS.notifications,
        JSON.stringify(notifications.slice(0, 40))
      );
    } catch {
      // ignore
    }
  }, [notifications]);

  useEffect(() => {
    initNotificationServiceWorker();
    setOsPermission(getNotificationPermissionState());

    const handleFirstGesture = () => {
      unlockAudio();
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture);
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      stopAlarmLoop();
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      setNowTick(new Date());
    }, 15000);
    return () => window.clearInterval(id);
  }, []);

  const pushToast = useCallback(
    (title: string, body: string, variant: ToastMessage['variant']) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-3), { id, title, body, variant }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6500);
    },
    []
  );

  const emitAlert = useCallback(
    async (params: {
      type: AppNotification['type'];
      title: string;
      message: string;
      orderId?: string;
      tag: string;
      requireInteraction?: boolean;
      variant: ToastMessage['variant'];
    }) => {
      let osDelivered = false;
      if (alarmSettings.systemNotificationsEnabled) {
        const res = await dispatchToNotificationBar({
          title: params.title,
          body: params.message,
          tag: params.tag,
          requireInteraction: params.requireInteraction,
        });
        osDelivered = res.delivered;
      }

      const record: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        type: params.type,
        title: params.title,
        message: params.message,
        orderId: params.orderId,
        createdAt: new Date().toISOString(),
        read: false,
        osDelivered,
      };

      setNotifications((prev) => [record, ...prev].slice(0, 40));
      pushToast(params.title, params.message, params.variant);
    },
    [alarmSettings.systemNotificationsEnabled, pushToast]
  );

  const stopAllAlarmAudio = useCallback(() => {
    stopAlarmLoop();
    setIsAlarmAudioPlaying(false);
  }, []);

  const triggerLongAlarmSound = useCallback(() => {
    if (!alarmSettings.soundEnabled) return;
    unlockAudio();
    setIsAlarmAudioPlaying(true);
    if (alarmSettings.repeatAlarmSound) {
      startAlarmLoop(
        alarmSettings.volume,
        alarmSettings.soundProfile,
        alarmSettings.alarmDurationSeconds,
        () => setIsAlarmAudioPlaying(false)
      );
    } else {
      playAlarmAlert(alarmSettings.volume, alarmSettings.soundProfile, () =>
        setIsAlarmAudioPlaying(false)
      );
    }
  }, [
    alarmSettings.soundEnabled,
    alarmSettings.repeatAlarmSound,
    alarmSettings.volume,
    alarmSettings.soundProfile,
    alarmSettings.alarmDurationSeconds,
  ]);

  // Ref for latest event handlers inside WebSocket listener
  const realtimeHandlersRef = useRef({
    emitAlert,
    triggerLongAlarmSound,
    pushToast,
    soundEnabled: alarmSettings.soundEnabled,
    volume: alarmSettings.volume,
  });
  realtimeHandlersRef.current = {
    emitAlert,
    triggerLongAlarmSound,
    pushToast,
    soundEnabled: alarmSettings.soundEnabled,
    volume: alarmSettings.volume,
  };

  // Connect real-time WebSocket + load state whenever a user signs in
  useEffect(() => {
    if (!sessionUser) {
      setWsConnected(false);
      setDevices([]);
      return;
    }

    const token = getAuthToken();
    if (!token) return;

    fetchSharedState()
      .then((res) => {
        setOrders(res.orders);
        setInventory(res.inventory);
        setPackages(res.packages || []);
      })
      .catch(() => {
        // WS init also hydrates state
      });

    const handleRealtimeEvent = (event: RealtimeEvent) => {
      const {
        emitAlert: emit,
        triggerLongAlarmSound: ringAll,
        pushToast: toast,
        soundEnabled,
        volume,
      } = realtimeHandlersRef.current;

      if (event.type === 'init') {
        setOrders(event.orders);
        setInventory(event.inventory);
        setPackages(event.packages || []);
        setDevices(event.devices);
        return;
      }

      if (event.type === 'presence:update') {
        setDevices(event.devices);
        return;
      }

      if (event.type === 'order:created') {
        setOrders((prev) => {
          if (prev.some((o) => o.id === event.order.id)) return prev;
          return [event.order, ...prev];
        });

        const eqSummary = formatOrderEquipmentSummary(event.order, inventoryRef.current);
        ringAll();
        emit({
          type: 'agenda_nueva',
          title: `¡Nuevo pedido (${event.order.folio}) — ${event.order.eventType}!`,
          message: `Preparar: ${eqSummary} · Entrega ${formatSpanishDate(event.order.deliveryDate)} ${event.order.deliveryTime} en ${event.order.address} (por ${event.actor}).`,
          orderId: event.order.id,
          tag: `party-time-new-${event.order.id}`,
          requireInteraction: true,
          variant: 'agenda',
        });
        return;
      }

      if (event.type === 'order:updated') {
        setOrders((prev) =>
          prev.map((o) => (o.id === event.order.id ? event.order : o))
        );
        if (event.notifySound) {
          if (soundEnabled) playSuccessTone(volume);
          const statusLabel =
            event.order.status === 'en_curso'
              ? 'En preparación / ruta'
              : event.order.status === 'entregado'
                ? 'Entregada'
                : event.order.status === 'recogido'
                  ? 'Recogida'
                  : event.order.status === 'cancelado'
                    ? 'Cancelada'
                    : 'Actualizada';
          toast(
            `${event.order.eventType} (${event.order.folio})`,
            `Estado: ${statusLabel} · Actualizado por ${event.actor}.`,
            event.order.status === 'cancelado' ? 'alarm' : 'success'
          );
        }
        return;
      }

      if (event.type === 'order:deleted') {
        setOrders((prev) => prev.filter((o) => o.id !== event.orderId));
        firedAlarmIdsRef.current.delete(event.orderId);
        return;
      }

      if (event.type === 'inventory:updated') {
        setInventory(event.inventory);
        return;
      }

      if (event.type === 'packages:updated') {
        setPackages(event.packages);
        return;
      }

      if (event.type === 'alarm:broadcast') {
        ringAll();
        emit({
          type: 'alarma_24h',
          title: event.title,
          message: `${event.message} (Enviado por ${event.fromUser})`,
          orderId: event.orderId,
          tag: `party-time-broadcast-${Date.now()}`,
          requireInteraction: true,
          variant: 'alarm',
        });
      }
    };

    const disconnect = connectRealtimeSocket(token, handleRealtimeEvent, setWsConnected);
    return () => {
      disconnect();
    };
  }, [sessionUser]);

  // Countdown Timer ticking loop
  useEffect(() => {
    if (!timerRunning || timerTargetEndRef.current === null) return;

    const interval = window.setInterval(() => {
      const target = timerTargetEndRef.current;
      if (!target) return;
      const diffSec = Math.ceil((target - Date.now()) / 1000);
      if (diffSec <= 0) {
        window.clearInterval(interval);
        timerTargetEndRef.current = null;
        setTimerRemainingSec(0);
        setTimerRunning(false);
        setTimerRinging(true);

        triggerLongAlarmSound();
        emitAlert({
          type: 'alarma_24h',
          title: 'Temporizador Party Time cumplido',
          message: timerLabel.trim() || 'El tiempo programado en tu temporizador ha terminado.',
          tag: `party-time-timer-${Date.now()}`,
          requireInteraction: true,
          variant: 'alarm',
        });
      } else {
        setTimerRemainingSec(diffSec);
      }
    }, 250);

    return () => window.clearInterval(interval);
  }, [timerRunning, timerLabel, triggerLongAlarmSound, emitAlert]);

  const dueAlarmOrders = useMemo(() => {
    return orders.filter((o) => isAlarmDueNow(o, nowTick, alarmSettings.leadHours));
  }, [orders, nowTick, alarmSettings.leadHours]);

  // Monitor 24h advance delivery alarms
  useEffect(() => {
    if (!sessionUser) return;
    if (dueAlarmOrders.length === 0) {
      if (!timerRinging) {
        stopAllAlarmAudio();
      }
      return;
    }

    const newlyDue = dueAlarmOrders.filter((o) => !firedAlarmIdsRef.current.has(o.id));
    if (newlyDue.length > 0) {
      newlyDue.forEach((order) => {
        firedAlarmIdsRef.current.add(order.id);
        const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
        emitAlert({
          type: 'alarma_24h',
          title: `Recordatorio de entrega — ${order.eventType} (${order.clientName})`,
          message: `Entrega ${formatSpanishDate(order.deliveryDate)} a las ${order.deliveryTime} (${equipmentSummary}) en ${order.address}.`,
          orderId: order.id,
          tag: `party-time-alarm-${order.id}`,
          requireInteraction: true,
          variant: 'alarm',
        });
      });

      triggerLongAlarmSound();
    }
  }, [
    sessionUser,
    dueAlarmOrders,
    timerRinging,
    inventory,
    emitAlert,
    triggerLongAlarmSound,
    stopAllAlarmAudio,
  ]);

  const upcomingTomorrowCount = useMemo(() => {
    const tomorrow = addDays(toLocalDateString(nowTick), 1);
    return orders.filter(
      (o) => o.deliveryDate === tomorrow && (o.status === 'pendiente' || o.status === 'en_curso')
    ).length;
  }, [orders, nowTick]);

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications]
  );

  const detailOrder = useMemo(
    () => orders.find((o) => o.id === detailOrderId) || null,
    [orders, detailOrderId]
  );

  const handleLogout = () => {
    stopAllAlarmAudio();
    setAuthToken(null);
    setSessionUser(null);
    setActiveTab('agenda');
    setOrders([]);
    setDevices([]);
    firedAlarmIdsRef.current.clear();
    refreshAuthStatus();
  };

  const handleStartTimer = (seconds: number, label: string) => {
    unlockAudio();
    stopAllAlarmAudio();
    setTimerRinging(false);
    setTimerLabel(label);
    setTimerRemainingSec(seconds);
    timerTargetEndRef.current = Date.now() + seconds * 1000;
    setTimerRunning(true);
  };

  const handlePauseTimer = () => {
    if (timerTargetEndRef.current) {
      const rem = Math.max(0, Math.ceil((timerTargetEndRef.current - Date.now()) / 1000));
      setTimerRemainingSec(rem);
    }
    timerTargetEndRef.current = null;
    setTimerRunning(false);
  };

  const handleResumeTimer = () => {
    unlockAudio();
    if (timerRemainingSec <= 0) return;
    timerTargetEndRef.current = Date.now() + timerRemainingSec * 1000;
    setTimerRunning(true);
  };

  const handleResetTimer = () => {
    stopAllAlarmAudio();
    timerTargetEndRef.current = null;
    setTimerRunning(false);
    setTimerRinging(false);
    setTimerRemainingSec(0);
  };

  const handleStopTimerAlarm = () => {
    stopAllAlarmAudio();
    setTimerRinging(false);
  };

  const handleSnoozeTimer = (minutes: number) => {
    handleStartTimer(minutes * 60, timerLabel);
    pushToast('Temporizador pospuesto', `Volverá a sonar en ${minutes} minutos.`, 'alarm');
  };

  const handleRequestOsPermission = async () => {
    unlockAudio();
    const res = await requestSystemNotificationPermission();
    setOsPermission(res);
    if (res === 'granted') {
      if (alarmSettings.soundEnabled) {
        playSuccessTone(alarmSettings.volume);
      }
      await emitAlert({
        type: 'sistema',
        title: 'Barra de notificaciones activada — Party Time',
        message:
          'Recibirás aquí los pedidos sincronizados, temporizador y alarmas 1 día antes.',
        tag: 'party-time-perm-ok',
        variant: 'success',
      });
    }
  };

  const handleSaveOrder = async (
    orderData: Omit<
      RentalOrder,
      'id' | 'folio' | 'createdAt' | 'alarmAckAt' | 'alarmSnoozedUntil'
    >,
    existingId?: string
  ) => {
    unlockAudio();
    try {
      if (existingId) {
        const res = await updateServerOrder(existingId, {
          ...orderData,
          alarmAckAt: null,
          alarmSnoozedUntil: null,
        });
        firedAlarmIdsRef.current.delete(existingId);
        setOrders((prev) => prev.map((o) => (o.id === existingId ? res.order : o)));
        if (alarmSettings.soundEnabled) {
          playBookingChime(alarmSettings.volume);
        }
        pushToast(
          `Agenda actualizada (${res.order.folio})`,
          `${res.order.eventType} — ${res.order.clientName} sincronizado.`,
          'agenda'
        );
        return;
      }

      const res = await createServerOrder(orderData);
      setOrders((prev) => (prev.some((o) => o.id === res.order.id) ? prev : [res.order, ...prev]));
      setSelectedDate(res.order.deliveryDate);
    } catch (err) {
      pushToast(
        'No se pudo guardar el pedido',
        err instanceof Error ? err.message : 'Intenta nuevamente.',
        'alarm'
      );
    }
  };

  const handleMarkInProgress = async (orderId: string) => {
    unlockAudio();
    try {
      const res = await updateServerOrder(orderId, { status: 'en_curso' });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      pushToast(
        'Error al actualizar estado',
        err instanceof Error ? err.message : 'Intenta nuevamente.',
        'alarm'
      );
    }
  };

  const handleMarkDelivered = async (orderId: string) => {
    unlockAudio();
    stopAllAlarmAudio();
    try {
      const res = await updateServerOrder(orderId, {
        status: 'entregado',
        alarmAckAt: new Date().toISOString(),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      pushToast(
        'Error al marcar entrega',
        err instanceof Error ? err.message : 'Intenta nuevamente.',
        'alarm'
      );
    }
  };

  const handleMarkPickedUp = async (orderId: string) => {
    unlockAudio();
    try {
      const res = await updateServerOrder(orderId, { status: 'recogido' });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      pushToast(
        'Error al marcar recolección',
        err instanceof Error ? err.message : 'Intenta nuevamente.',
        'alarm'
      );
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    stopAllAlarmAudio();
    try {
      const res = await updateServerOrder(orderId, {
        status: 'cancelado',
        alarmAckAt: new Date().toISOString(),
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      pushToast(
        `Renta cancelada (${res.order.folio})`,
        'El equipo quedó liberado en el inventario y se notificó al equipo.',
        'alarm'
      );
    } catch (err) {
      pushToast(
        'No se pudo cancelar',
        err instanceof Error ? err.message : 'Requiere permisos de administrador.',
        'alarm'
      );
    }
  };

  const handleReactivateOrder = async (orderId: string) => {
    unlockAudio();
    try {
      const res = await updateServerOrder(orderId, {
        status: 'pendiente',
        alarmAckAt: null,
        alarmSnoozedUntil: null,
      });
      firedAlarmIdsRef.current.delete(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      pushToast(
        `Renta reactivada (${res.order.folio})`,
        'Volvió a quedar activa en el calendario.',
        'success'
      );
    } catch (err) {
      pushToast(
        'No se pudo reactivar',
        err instanceof Error ? err.message : 'Requiere permisos de administrador.',
        'alarm'
      );
    }
  };

  const handleDeleteOrder = async (orderId: string) => {
    try {
      await deleteServerOrder(orderId);
      setOrders((prev) => prev.filter((o) => o.id !== orderId));
      firedAlarmIdsRef.current.delete(orderId);
      if (detailOrderId === orderId) {
        setDetailOrderId(null);
      }
      pushToast('Renta eliminada', 'Se actualizó la agenda en todos los dispositivos.', 'success');
    } catch (err) {
      pushToast(
        'No se pudo eliminar',
        err instanceof Error ? err.message : 'Requiere permisos de administrador.',
        'alarm'
      );
    }
  };

  const handleAcknowledgeAlarm = async (orderId: string) => {
    stopAllAlarmAudio();
    try {
      const res = await updateServerOrder(orderId, { alarmAckAt: new Date().toISOString() });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch {
      // fallback local
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, alarmAckAt: new Date().toISOString() } : o))
      );
    }
  };

  const handleSnoozeAlarm = async (orderId: string, minutes: number) => {
    stopAllAlarmAudio();
    const until = new Date(Date.now() + minutes * 60 * 1000).toISOString();
    firedAlarmIdsRef.current.delete(orderId);
    try {
      const res = await updateServerOrder(orderId, { alarmSnoozedUntil: until });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch {
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, alarmSnoozedUntil: until } : o))
      );
    }
    pushToast('Alarma pospuesta', `Se volverá a recordar en ${minutes} minutos.`, 'alarm');
  };

  const handleBroadcastOrderAlert = async (order: RentalOrder) => {
    unlockAudio();
    const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
    try {
      await broadcastServerAlert({
        title: `¡Alerta de pedido (${order.folio}) — ${order.eventType}!`,
        message: `Preparar: ${equipmentSummary} · Entrega ${formatSpanishDate(order.deliveryDate)} ${order.deliveryTime} en ${order.address}.`,
        orderId: order.id,
      });
    } catch (err) {
      pushToast(
        'Error al alertar dispositivos',
        err instanceof Error ? err.message : 'Verifica conexión.',
        'alarm'
      );
    }
  };

  const handleBroadcastQuickAlert = async () => {
    unlockAudio();
    const nextPending = orders.find((o) => o.status === 'pendiente' || o.status === 'en_curso');
    if (nextPending) {
      await handleBroadcastOrderAlert(nextPending);
      return;
    }
    try {
      await broadcastServerAlert({
        title: 'Aviso general de equipo — Party Time',
        message: 'Revisa los pedidos activos en la agenda para comenzar preparación.',
      });
    } catch (err) {
      pushToast(
        'Error al alertar dispositivos',
        err instanceof Error ? err.message : 'Verifica conexión.',
        'alarm'
      );
    }
  };

  const handleSimulateOrderAlarm = (order: RentalOrder) => {
    unlockAudio();
    triggerLongAlarmSound();
    const equipmentSummary = formatOrderEquipmentSummary(order, inventory);
    emitAlert({
      type: 'alarma_24h',
      title: `Alarma de entrega — ${order.eventType} (${order.clientName})`,
      message: `Folio ${order.folio} · ${equipmentSummary} · Entrega ${formatSpanishDate(order.deliveryDate)} a las ${order.deliveryTime} en ${order.address}.`,
      orderId: order.id,
      tag: `party-time-sim-${order.id}-${Date.now()}`,
      requireInteraction: true,
      variant: 'alarm',
    });
  };

  const handleTestFullAlert = async () => {
    unlockAudio();
    if (osPermission === 'default') {
      const perm = await requestSystemNotificationPermission();
      setOsPermission(perm);
    }
    triggerLongAlarmSound();
    await emitAlert({
      type: 'alarma_24h',
      title: 'Prueba de alerta Party Time',
      message: 'Así sonará la alarma en este dispositivo y aparecerá en la barra de notificaciones.',
      tag: `party-time-test-${Date.now()}`,
      requireInteraction: true,
      variant: 'alarm',
    });
  };

  const handleToggleOrderAlarm = async (orderId: string) => {
    const target = orders.find((o) => o.id === orderId);
    if (!target) return;
    try {
      const res = await updateServerOrder(orderId, {
        alarmEnabled: !target.alarmEnabled,
        alarmAckAt: null,
      });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch {
      // ignore if non-admin
    }
  };

  const handleCreateInventoryItem = async (params: {
    name: string;
    category: ItemCategory;
    unitPrice: number;
    totalStock: number;
    description: string;
  }): Promise<boolean> => {
    try {
      const res = await createServerInventoryItem(params);
      setInventory(res.inventory);
      if (alarmSettings.soundEnabled) playSuccessTone(alarmSettings.volume);
      pushToast(
        'Artículo agregado',
        `«${res.item.name}» ya está disponible en el inventario.`,
        'success'
      );
      return true;
    } catch (err) {
      pushToast(
        'No se pudo agregar',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
      return false;
    }
  };

  const handleUpdateInventoryItem = async (
    itemId: string,
    patch: {
      name?: string;
      category?: ItemCategory;
      description?: string;
      unitPrice?: number;
      totalStock?: number;
    }
  ) => {
    setInventory((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, ...patch } : item))
    );
    try {
      const res = await updateServerInventoryItem(itemId, patch);
      setInventory(res.inventory);
    } catch (err) {
      pushToast(
        'Error al actualizar artículo',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
    }
  };

  const handleDeleteInventoryItem = async (itemId: string) => {
    try {
      const res = await deleteServerInventoryItem(itemId);
      setInventory(res.inventory);
      pushToast('Artículo eliminado', 'Se actualizó el catálogo en todos los dispositivos.', 'success');
    } catch (err) {
      pushToast(
        'No se pudo eliminar',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
    }
  };

  const handleCreatePackage = async (params: {
    name: string;
    description: string;
    price: number;
    items: PackageLineItem[];
  }): Promise<boolean> => {
    try {
      const res = await createServerPackage(params);
      setPackages(res.packages);
      if (alarmSettings.soundEnabled) playSuccessTone(alarmSettings.volume);
      pushToast(
        'Paquete creado',
        `«${res.pkg.name}» ya está listo para usar en tus rentas.`,
        'success'
      );
      return true;
    } catch (err) {
      pushToast(
        'No se pudo crear el paquete',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
      return false;
    }
  };

  const handleUpdatePackage = async (
    id: string,
    patch: {
      name: string;
      description: string;
      price: number;
      items: PackageLineItem[];
    }
  ): Promise<boolean> => {
    try {
      const res = await updateServerPackage(id, patch);
      setPackages(res.packages);
      pushToast('Paquete actualizado', `«${res.pkg.name}» se guardó correctamente.`, 'success');
      return true;
    } catch (err) {
      pushToast(
        'No se pudo actualizar el paquete',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
      return false;
    }
  };

  const handleDeletePackage = async (id: string) => {
    try {
      const res = await deleteServerPackage(id);
      setPackages(res.packages);
      pushToast('Paquete eliminado', 'Se actualizó la lista de paquetes.', 'success');
    } catch (err) {
      pushToast(
        'No se pudo eliminar',
        err instanceof Error ? err.message : 'Requiere administrador.',
        'alarm'
      );
    }
  };

  const handleStopAlarmEverywhere = async () => {
    stopAllAlarmAudio();
    if (timerRinging) {
      setTimerRinging(false);
    }
    if (dueAlarmOrders.length > 0) {
      const ackIso = new Date().toISOString();
      const dueSet = new Set(dueAlarmOrders.map((o) => o.id));
      setOrders((prev) =>
        prev.map((o) => (dueSet.has(o.id) ? { ...o, alarmAckAt: ackIso } : o))
      );
      await Promise.allSettled(
        dueAlarmOrders.map((o) => updateServerOrder(o.id, { alarmAckAt: ackIso }))
      );
    }
    pushToast('Alarma detenida', 'Se detuvo el sonido y las alertas activas.', 'success');
  };

  if (authStatusLoading) {
    return (
      <div className="min-h-screen bg-[#FFF8F3] flex items-center justify-center p-6">
        <p className="text-sm font-semibold text-stone-600">Cargando Party Time...</p>
      </div>
    );
  }

  if (!sessionUser) {
    return (
      <AuthScreen
        needsSetup={authStatus.needsSetup}
        hasWorkerConfigured={authStatus.hasWorkerConfigured}
        envManaged={authStatus.envManaged}
        onAuthenticated={(user) => {
          setSessionUser(user);
          setActiveTab('agenda');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen flex bg-gradient-to-br from-[#FFF4F7] via-[#FFF9EE] to-[#EFFBF8] text-stone-900">
      <Sidebar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        sessionUser={sessionUser}
        connectedDevicesCount={devices.length}
        wsConnected={wsConnected}
        onLogout={handleLogout}
        activeAlarmsCount={dueAlarmOrders.length + (timerRinging ? 1 : 0)}
        unreadNotificationsCount={unreadNotificationsCount}
        upcomingTomorrowCount={upcomingTomorrowCount}
        alarmSettings={alarmSettings}
        onToggleSound={() => {
          unlockAudio();
          if (alarmSettings.soundEnabled) stopAllAlarmAudio();
          setAlarmSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeTab={activeTab}
          userRole={sessionUser.role}
          connectedDevicesCount={devices.length}
          alarmSettings={alarmSettings}
          unreadCount={unreadNotificationsCount}
          activeAlarmsCount={dueAlarmOrders.length}
          isAlarmActiveOrRinging={isAlarmAudioPlaying || timerRinging || dueAlarmOrders.length > 0}
          timerRemainingSec={timerRemainingSec}
          timerRunning={timerRunning}
          timerRinging={timerRinging}
          onStopAlarmEverywhere={handleStopAlarmEverywhere}
          onBroadcastQuickAlert={handleBroadcastQuickAlert}
          onOpenTimerTab={() => setActiveTab('alertas')}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onToggleSound={() => {
            unlockAudio();
            if (alarmSettings.soundEnabled) stopAllAlarmAudio();
            setAlarmSettings((prev) => ({ ...prev, soundEnabled: !prev.soundEnabled }));
          }}
          onOpenNotifications={() => {
            setNotifDrawerOpen(true);
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          }}
          onOpenNewOrder={() => {
            unlockAudio();
            setEditingOrder(null);
            setModalDefaultDate(selectedDate);
            setOrderModalOpen(true);
          }}
        />

        <ActiveAlarmBanner
          dueOrders={dueAlarmOrders}
          inventory={inventory}
          timerRinging={timerRinging}
          timerLabel={timerLabel}
          isAlarmAudioPlaying={isAlarmAudioPlaying}
          onStopAudio={stopAllAlarmAudio}
          onStopTimerAlarm={handleStopTimerAlarm}
          onSnoozeTimer={handleSnoozeTimer}
          onPlayAlarmNow={() => {
            unlockAudio();
            triggerLongAlarmSound();
          }}
          onAcknowledge={handleAcknowledgeAlarm}
          onSnooze={handleSnoozeAlarm}
          onViewOrder={(ord) => setDetailOrderId(ord.id)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'agenda' && (
            <CalendarAgendaView
              orders={orders}
              inventory={inventory}
              selectedDate={selectedDate}
              userRole={sessionUser.role}
              onSelectDate={setSelectedDate}
              onNewOrderForDate={(dateStr) => {
                unlockAudio();
                setEditingOrder(null);
                setModalDefaultDate(dateStr);
                setOrderModalOpen(true);
              }}
              onSelectOrder={(ord) => setDetailOrderId(ord.id)}
              onMarkInProgress={handleMarkInProgress}
              onMarkDelivered={handleMarkDelivered}
              onMarkPickedUp={handleMarkPickedUp}
              onRequestCancelOrder={(ord) => setConfirmState({ kind: 'cancel-order', order: ord })}
              onRequestDeleteOrder={(ord) => setConfirmState({ kind: 'delete-order', order: ord })}
              onBroadcastOrderAlert={handleBroadcastOrderAlert}
              leadHours={alarmSettings.leadHours}
            />
          )}

          {activeTab === 'pedidos' && (
            <OrdersTableView
              orders={orders}
              inventory={inventory}
              userRole={sessionUser.role}
              leadHours={alarmSettings.leadHours}
              onSelectOrder={(ord) => setDetailOrderId(ord.id)}
              onBroadcastOrderAlert={handleBroadcastOrderAlert}
              onMarkInProgress={handleMarkInProgress}
              onMarkDelivered={handleMarkDelivered}
              onMarkPickedUp={handleMarkPickedUp}
              onRequestCancelOrder={(ord) => setConfirmState({ kind: 'cancel-order', order: ord })}
              onReactivateOrder={handleReactivateOrder}
              onRequestDeleteOrder={(ord) => setConfirmState({ kind: 'delete-order', order: ord })}
              onNewOrder={() => {
                unlockAudio();
                setEditingOrder(null);
                setModalDefaultDate(selectedDate);
                setOrderModalOpen(true);
              }}
            />
          )}

          {activeTab === 'inventario' && (
            <InventoryView
              inventory={inventory}
              packages={packages}
              orders={orders}
              userRole={sessionUser.role}
              onCreateItem={handleCreateInventoryItem}
              onUpdateItem={handleUpdateInventoryItem}
              onRequestDeleteItem={(item) => setConfirmState({ kind: 'delete-inventory', item })}
              onCreatePackage={handleCreatePackage}
              onUpdatePackage={handleUpdatePackage}
              onRequestDeletePackage={(pkg) => setConfirmState({ kind: 'delete-package', pkg })}
            />
          )}

          {activeTab === 'alertas' && (
            <AlertsSoundView
              settings={alarmSettings}
              onUpdateSettings={(patch) => {
                unlockAudio();
                setAlarmSettings((prev) => ({ ...prev, ...patch }));
              }}
              osPermission={osPermission}
              onRequestOsPermission={handleRequestOsPermission}
              onPreviewBookingSound={() => {
                unlockAudio();
                playBookingChime(alarmSettings.volume);
              }}
              onPreviewAlarmSound={() => {
                unlockAudio();
                triggerLongAlarmSound();
              }}
              isAlarmAudioPlaying={isAlarmAudioPlaying}
              onStopAlarmAudio={stopAllAlarmAudio}
              onTestFullAlert={handleTestFullAlert}
              onBroadcastAllDevices={handleBroadcastQuickAlert}
              connectedDevicesCount={devices.length}
              orders={orders}
              onToggleOrderAlarm={handleToggleOrderAlarm}
              onSimulateOrderAlarm={handleSimulateOrderAlarm}
              onAcknowledgeOrderAlarm={handleAcknowledgeAlarm}
              notifications={notifications}
              timerRemainingSec={timerRemainingSec}
              timerRunning={timerRunning}
              timerRinging={timerRinging}
              timerLabel={timerLabel}
              onChangeTimerLabel={setTimerLabel}
              onStartTimer={handleStartTimer}
              onPauseTimer={handlePauseTimer}
              onResumeTimer={handleResumeTimer}
              onResetTimer={handleResetTimer}
              onStopTimerAlarm={handleStopTimerAlarm}
            />
          )}

          {activeTab === 'usuarios' && sessionUser.role === 'admin' && (
            <UsersView
              devices={devices}
              onBroadcastAlert={handleBroadcastQuickAlert}
              onUserSavedToast={(msg) => pushToast('Cuenta actualizada', msg, 'success')}
            />
          )}
        </main>
      </div>

      {sessionUser.role === 'admin' && (
        <OrderFormModal
          open={orderModalOpen}
          onClose={() => {
            setOrderModalOpen(false);
            setEditingOrder(null);
          }}
          inventory={inventory}
          packages={packages}
          orders={orders}
          defaultDate={modalDefaultDate}
          editingOrder={editingOrder}
          onGoToInventory={() => setActiveTab('inventario')}
          onSave={handleSaveOrder}
        />
      )}

      <OrderDetailDrawer
        order={detailOrder}
        userRole={sessionUser.role}
        onClose={() => setDetailOrderId(null)}
        leadHours={alarmSettings.leadHours}
        onEdit={(ord) => {
          setEditingOrder(ord);
          setOrderModalOpen(true);
        }}
        onRequestCancel={(ord) => setConfirmState({ kind: 'cancel-order', order: ord })}
        onReactivate={handleReactivateOrder}
        onRequestDelete={(ord) => setConfirmState({ kind: 'delete-order', order: ord })}
        onMarkInProgress={handleMarkInProgress}
        onMarkDelivered={handleMarkDelivered}
        onMarkPickedUp={handleMarkPickedUp}
        onBroadcastOrderAlert={handleBroadcastOrderAlert}
      />

      <ConfirmActionModal
        open={confirmState !== null}
        variant={confirmState?.kind === 'cancel-order' ? 'warning' : 'danger'}
        title={
          confirmState?.kind === 'cancel-order'
            ? `Cancelar renta ${confirmState.order.folio}`
            : confirmState?.kind === 'delete-order'
              ? `Eliminar renta ${confirmState.order.folio}`
              : confirmState?.kind === 'delete-inventory'
                ? 'Eliminar artículo del inventario'
                : confirmState?.kind === 'delete-package'
                  ? 'Eliminar paquete'
                  : ''
        }
        description={
          confirmState?.kind === 'cancel-order'
            ? `La renta de ${confirmState.order.clientName} (${confirmState.order.eventType}) quedará marcada como Cancelada y su equipo volverá a estar disponible. Podrás reactivarla más tarde si cambia de opinión.`
            : confirmState?.kind === 'delete-order'
              ? `Se eliminará permanentemente la renta de ${confirmState.order.clientName} (${confirmState.order.eventType}) en todos los dispositivos. Esta acción no se puede deshacer.`
              : confirmState?.kind === 'delete-inventory'
                ? `Se quitará «${confirmState.item.name}» de tu catálogo de inventario en todos los dispositivos. Las rentas ya guardadas conservarán su resumen.`
                : confirmState?.kind === 'delete-package'
                  ? `Se eliminará el paquete «${confirmState.pkg.name}» en todos los dispositivos. Los artículos individuales de tu inventario no se borran.`
                  : ''
        }
        confirmLabel={
          confirmState?.kind === 'cancel-order'
            ? 'Sí, cancelar renta'
            : confirmState?.kind === 'delete-order'
              ? 'Sí, eliminar renta'
              : confirmState?.kind === 'delete-package'
                ? 'Sí, eliminar paquete'
                : 'Sí, eliminar artículo'
        }
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          const current = confirmState;
          setConfirmState(null);
          if (!current) return;
          if (current.kind === 'cancel-order') {
            handleCancelOrder(current.order.id);
          } else if (current.kind === 'delete-order') {
            handleDeleteOrder(current.order.id);
          } else if (current.kind === 'delete-inventory') {
            handleDeleteInventoryItem(current.item.id);
          } else if (current.kind === 'delete-package') {
            handleDeletePackage(current.pkg.id);
          }
        }}
      />

      <NotificationDrawer
        open={notifDrawerOpen}
        onClose={() => setNotifDrawerOpen(false)}
        notifications={notifications}
        osPermission={osPermission}
        onRequestOsPermission={handleRequestOsPermission}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
        onClearAll={() => setNotifications([])}
        onSelectOrderById={(id) => setDetailOrderId(id)}
        onTestAlert={handleTestFullAlert}
      />

      <ToastBar
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
