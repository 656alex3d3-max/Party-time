import React from 'react';
import { Bell, BellOff, BellRing, Menu, Plus, Timer, Volume2, VolumeX } from 'lucide-react';
import { ActiveTab, AlarmSettings, UserRole } from '../types/rental';

interface TopBarProps {
  activeTab: ActiveTab;
  userRole: UserRole;
  connectedDevicesCount: number;
  alarmSettings: AlarmSettings;
  unreadCount: number;
  activeAlarmsCount: number;
  isAlarmActiveOrRinging: boolean;
  timerRemainingSec: number;
  timerRunning: boolean;
  timerRinging: boolean;
  onStopAlarmEverywhere: () => void;
  onBroadcastQuickAlert: () => void;
  onOpenTimerTab: () => void;
  onOpenMobileMenu: () => void;
  onToggleSound: () => void;
  onOpenNotifications: () => void;
  onOpenNewOrder: () => void;
}

const TAB_TITLES: Record<ActiveTab, string> = {
  agenda: 'Agenda electrónica de eventos',
  pedidos: 'Entregas y rentas',
  inventario: 'Catálogo, precios e inventario',
  alertas: 'Alarmas, temporizador y sonido',
  usuarios: 'Usuarios y dispositivos conectados',
};

function formatMiniCountdown(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  userRole,
  connectedDevicesCount,
  alarmSettings,
  unreadCount,
  activeAlarmsCount,
  isAlarmActiveOrRinging,
  timerRemainingSec,
  timerRunning,
  timerRinging,
  onStopAlarmEverywhere,
  onBroadcastQuickAlert,
  onOpenTimerTab,
  onOpenMobileMenu,
  onToggleSound,
  onOpenNotifications,
  onOpenNewOrder,
}) => {
  const totalBadge = unreadCount + activeAlarmsCount + (timerRinging ? 1 : 0);

  return (
    <header className="sticky top-0 z-30 h-16 bg-gradient-to-r from-rose-50/90 via-white/95 to-amber-50/90 backdrop-blur-sm border-b-2 border-rose-200/80 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="lg:hidden p-2 -ml-2 rounded-xl text-rose-700 hover:bg-rose-100/70 transition-colors shrink-0"
          aria-label="Abrir menú"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="text-rose-600 font-bold hidden sm:inline whitespace-nowrap">
            Party Time
          </span>
          <span className="text-rose-300 hidden sm:inline" aria-hidden="true">
            /
          </span>
          <h1 className="font-display text-base sm:text-lg font-bold text-stone-900 truncate">
            {TAB_TITLES[activeTab]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {(timerRunning || timerRinging) && (
          <button
            type="button"
            onClick={onOpenTimerTab}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-mono font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
              timerRinging
                ? 'border-rose-300 bg-rose-600 text-white hover:bg-rose-700'
                : 'border-amber-300 bg-amber-100 text-amber-900 hover:bg-amber-200'
            }`}
            title="Ver temporizador"
          >
            <Timer className="w-3.5 h-3.5" />
            <span>{timerRinging ? '00:00' : formatMiniCountdown(timerRemainingSec)}</span>
          </button>
        )}

        <button
          type="button"
          onClick={onBroadcastQuickAlert}
          title={`Enviar alerta sonora a ${connectedDevicesCount} dispositivos conectados`}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
        >
          <BellRing className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span className="hidden md:inline">Alertar equipo ({connectedDevicesCount})</span>
        </button>

        <button
          type="button"
          onClick={onStopAlarmEverywhere}
          title="Parar sonido y alertas de alarma activas"
          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
            isAlarmActiveOrRinging
              ? 'border-rose-600 bg-rose-600 text-white hover:bg-rose-700 shadow-xs'
              : 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
          }`}
        >
          <BellOff className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Parar alarma</span>
          <span className="sm:hidden">Parar</span>
        </button>

        <button
          type="button"
          onClick={onToggleSound}
          title={alarmSettings.soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
          aria-label={alarmSettings.soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
          className="p-2.5 rounded-xl border border-violet-200 bg-violet-50/70 text-violet-700 hover:bg-violet-100 transition-colors"
        >
          {alarmSettings.soundEnabled ? (
            <Volume2 className="w-4 h-4 text-violet-700" />
          ) : (
            <VolumeX className="w-4 h-4 text-stone-400" />
          )}
        </button>

        <button
          type="button"
          onClick={onOpenNotifications}
          aria-label="Abrir centro de notificaciones"
          className="relative p-2.5 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-700 hover:bg-amber-100 transition-colors"
        >
          <Bell className="w-4 h-4" />
          {totalBadge > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-md bg-rose-600 text-white font-mono text-[11px] font-bold flex items-center justify-center tabular-nums">
              {totalBadge > 99 ? '99+' : totalBadge}
            </span>
          )}
        </button>

        {userRole === 'admin' && (
          <button
            type="button"
            onClick={onOpenNewOrder}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl bg-rose-600 text-white text-sm font-semibold hover:bg-rose-700 active:bg-rose-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600"
          >
            <Plus className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Nueva renta</span>
            <span className="sm:hidden">Renta</span>
          </button>
        )}
      </div>
    </header>
  );
};
