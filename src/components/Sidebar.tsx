import React from 'react';
import {
  CalendarDays,
  ClipboardList,
  Armchair,
  BellRing,
  X,
  Volume2,
  VolumeX,
  Users,
  LogOut,
  Wifi,
} from 'lucide-react';
import { ActiveTab, AlarmSettings, SessionUser } from '../types/rental';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  sessionUser: SessionUser;
  connectedDevicesCount: number;
  wsConnected: boolean;
  onLogout: () => void;
  activeAlarmsCount: number;
  unreadNotificationsCount: number;
  upcomingTomorrowCount: number;
  alarmSettings: AlarmSettings;
  onToggleSound: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: ActiveTab;
  label: string;
  adminOnly?: boolean;
  icon: React.ComponentType<{ className?: string }>;
  activeClass: string;
  idleIconBg: string;
  activeIconBg: string;
}> = [
  {
    id: 'agenda',
    label: 'Agenda mensual',
    icon: CalendarDays,
    activeClass: 'bg-rose-600 text-white shadow-xs',
    idleIconBg: 'bg-rose-100 text-rose-600',
    activeIconBg: 'bg-white/20 text-white',
  },
  {
    id: 'pedidos',
    label: 'Entregas y rentas',
    icon: ClipboardList,
    activeClass: 'bg-violet-600 text-white shadow-xs',
    idleIconBg: 'bg-violet-100 text-violet-600',
    activeIconBg: 'bg-white/20 text-white',
  },
  {
    id: 'inventario',
    label: 'Catálogo y equipo',
    icon: Armchair,
    activeClass: 'bg-teal-600 text-white shadow-xs',
    idleIconBg: 'bg-teal-100 text-teal-600',
    activeIconBg: 'bg-white/20 text-white',
  },
  {
    id: 'alertas',
    label: 'Alarmas y sonido',
    icon: BellRing,
    activeClass: 'bg-amber-600 text-white shadow-xs',
    idleIconBg: 'bg-amber-100 text-amber-700',
    activeIconBg: 'bg-white/20 text-white',
  },
  {
    id: 'usuarios',
    label: 'Usuarios y equipo',
    adminOnly: true,
    icon: Users,
    activeClass: 'bg-indigo-600 text-white shadow-xs',
    idleIconBg: 'bg-indigo-100 text-indigo-700',
    activeIconBg: 'bg-white/20 text-white',
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  sessionUser,
  connectedDevicesCount,
  wsConnected,
  onLogout,
  activeAlarmsCount,
  unreadNotificationsCount,
  upcomingTomorrowCount,
  alarmSettings,
  onToggleSound,
  mobileOpen,
  onCloseMobile,
}) => {
  const visibleItems = NAV_ITEMS.filter(
    (item) => !item.adminOnly || sessionUser.role === 'admin'
  );

  const content = (
    <div className="flex h-full flex-col justify-between bg-gradient-to-b from-white via-rose-50/35 to-amber-50/45 border-r-2 border-rose-200/80 w-64">
      <div>
        <div className="flex items-center justify-between px-5 h-16 bg-gradient-to-r from-rose-600 via-fuchsia-600 to-amber-500 text-white shadow-xs">
          <div className="flex items-center gap-2.5 shrink-0">
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="28" height="28" rx="8" fill="#FFFFFF" fillOpacity="0.22" />
              <path d="M5 9L9.5 16L14 9H5Z" fill="#FEF08A" />
              <path d="M14 9L18.5 16L23 9H14Z" fill="#FFFFFF" />
              <circle cx="14" cy="20" r="2.2" fill="#FEF08A" />
              <circle cx="8" cy="20" r="1.6" fill="#99F6E4" />
              <circle cx="20" cy="20" r="1.6" fill="#FFFFFF" />
            </svg>
            <span className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap">
              Party Time
            </span>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-xl text-white/90 hover:bg-white/20 transition-colors"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="px-3 py-5 space-y-2" aria-label="Navegación principal">
          {visibleItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const showCount =
              item.id === 'alertas' && (activeAlarmsCount > 0 || unreadNotificationsCount > 0)
                ? activeAlarmsCount + unreadNotificationsCount
                : item.id === 'pedidos' && upcomingTomorrowCount > 0
                  ? upcomingTomorrowCount
                  : item.id === 'usuarios'
                    ? connectedDevicesCount
                    : 0;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSelectTab(item.id);
                  onCloseMobile();
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isActive
                    ? item.activeClass
                    : 'text-stone-700 hover:bg-rose-50/70 hover:text-stone-900'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    className={`p-1.5 rounded-lg shrink-0 ${
                      isActive ? item.activeIconBg : item.idleIconBg
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>
                  <span>{item.label}</span>
                </span>
                {showCount > 0 && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      isActive
                        ? 'text-white font-bold'
                        : item.id === 'alertas' && activeAlarmsCount > 0
                          ? 'text-rose-600 font-bold'
                          : 'text-stone-500'
                    }`}
                  >
                    {showCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t-2 border-amber-200/80 space-y-3 bg-gradient-to-br from-amber-100/75 via-rose-50/70 to-violet-50/60">
        <div className="space-y-1">
          <p className="text-xs font-bold text-stone-900 truncate">{sessionUser.displayName}</p>
          <p className="text-[11px] font-semibold text-violet-700">
            {sessionUser.role === 'admin' ? 'Administrador' : 'Trabajador'} · @{sessionUser.username}
          </p>
          <p className="text-[11px] text-stone-600 flex items-center gap-1.5 tabular-nums pt-0.5">
            <Wifi className={`w-3.5 h-3.5 ${wsConnected ? 'text-emerald-600' : 'text-amber-600'}`} />
            <span>
              {wsConnected
                ? `${connectedDevicesCount} ${connectedDevicesCount === 1 ? 'dispositivo en línea' : 'dispositivos en línea'}`
                : 'Reconectando sincronización...'}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleSound}
          className="w-full flex items-center justify-between px-3 py-2 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-stone-800 hover:bg-rose-50 transition-colors whitespace-nowrap"
        >
          <span className="flex items-center gap-2">
            {alarmSettings.soundEnabled ? (
              <Volume2 className="w-4 h-4 text-rose-600" />
            ) : (
              <VolumeX className="w-4 h-4 text-stone-400" />
            )}
            <span>{alarmSettings.soundEnabled ? 'Sonido activado' : 'Sonido silenciado'}</span>
          </span>
          <span className="font-mono text-rose-700 font-bold tabular-nums">
            {Math.round(alarmSettings.volume * 100)}%
          </span>
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Cerrar sesión</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0">{content}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{content}</div>
        </div>
      )}
    </>
  );
};
