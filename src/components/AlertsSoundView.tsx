import React, { useState } from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  Check,
  Pause,
  Play,
  RotateCcw,
  Timer,
  Volume2,
} from 'lucide-react';
import { AlarmSettings, AppNotification, RentalOrder, SoundProfile } from '../types/rental';
import {
  formatRelativeTime,
  formatSpanishDate,
  getAlarmTriggerDate,
  isAlarmDueNow,
} from '../utils/dateUtils';
import { SystemPermissionState } from '../utils/notifications';

interface AlertsSoundViewProps {
  settings: AlarmSettings;
  onUpdateSettings: (patch: Partial<AlarmSettings>) => void;
  osPermission: SystemPermissionState;
  onRequestOsPermission: () => void;
  onPreviewBookingSound: () => void;
  onPreviewAlarmSound: () => void;
  isAlarmAudioPlaying: boolean;
  onStopAlarmAudio: () => void;
  onTestFullAlert: () => void;
  onBroadcastAllDevices: () => void;
  connectedDevicesCount: number;
  orders: RentalOrder[];
  onToggleOrderAlarm: (orderId: string) => void;
  onSimulateOrderAlarm: (order: RentalOrder) => void;
  onAcknowledgeOrderAlarm: (orderId: string) => void;
  notifications: AppNotification[];
  timerRemainingSec: number;
  timerRunning: boolean;
  timerRinging: boolean;
  timerLabel: string;
  onChangeTimerLabel: (label: string) => void;
  onStartTimer: (seconds: number, label: string) => void;
  onPauseTimer: () => void;
  onResumeTimer: () => void;
  onResetTimer: () => void;
  onStopTimerAlarm: () => void;
}

const SOUND_PROFILES: Array<{ id: SoundProfile; label: string; desc: string }> = [
  {
    id: 'phone_alarm',
    label: 'Alarma clásica de teléfono',
    desc: 'Tono despertador con cuerpo armónico (bip-bip-bip-bip continuo)',
  },
  {
    id: 'party_marimba',
    label: 'Marimba Party Time',
    desc: 'Acordes musicales cálidos y alegres estilo app moderna',
  },
  {
    id: 'celebration_bell',
    label: 'Campana de celebración',
    desc: 'Melodía polifónica suave con armónicos brillantes',
  },
  {
    id: 'dispatch_alert',
    label: 'Fanfarria de bodega',
    desc: 'Llamado ascendente energético para avisar al equipo de entregas',
  },
];

function formatCountdown(totalSec: number): string {
  const safe = Math.max(0, Math.floor(totalSec));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  if (hrs > 0) {
    return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const AlertsSoundView: React.FC<AlertsSoundViewProps> = ({
  settings,
  onUpdateSettings,
  osPermission,
  onRequestOsPermission,
  onPreviewBookingSound,
  onPreviewAlarmSound,
  isAlarmAudioPlaying,
  onStopAlarmAudio,
  onTestFullAlert,
  onBroadcastAllDevices,
  connectedDevicesCount,
  orders,
  onToggleOrderAlarm,
  onSimulateOrderAlarm,
  onAcknowledgeOrderAlarm,
  notifications,
  timerRemainingSec,
  timerRunning,
  timerRinging,
  timerLabel,
  onChangeTimerLabel,
  onStartTimer,
  onPauseTimer,
  onResumeTimer,
  onResetTimer,
  onStopTimerAlarm,
}) => {
  const [customMin, setCustomMin] = useState(5);
  const [customSec, setCustomSec] = useState(0);

  const pendingOrders = orders
    .filter((o) => o.status === 'pendiente')
    .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));

  const presets = [
    { label: '10 seg', seconds: 10 },
    { label: '1 min', seconds: 60 },
    { label: '5 min', seconds: 300 },
    { label: '15 min', seconds: 900 },
    { label: '30 min', seconds: 1800 },
    { label: '1 hora', seconds: 3600 },
  ];

  const handleStartCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.max(1, Math.floor(customMin) * 60 + Math.floor(customSec));
    onStartTimer(total, timerLabel);
  };

  return (
    <div className="space-y-6">
      {/* Interactive Countdown Timer Card */}
      <section className="bg-gradient-to-br from-rose-50/85 via-white to-amber-50/75 border border-rose-200 rounded-2xl p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <div className="flex items-center gap-2.5">
              <div className="p-2.5 rounded-xl bg-rose-600 text-white shrink-0">
                <Timer className="w-5 h-5" />
              </div>
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-stone-900">
                  Temporizador con alarma de teléfono
                </h2>
                <p className="text-xs text-stone-600">
                  Programa una cuenta regresiva para salidas de entregas, carga de sillas o avisos rápidos.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <label htmlFor="timer-label" className="block text-xs font-semibold text-stone-700 mb-1">
                Etiqueta del temporizador (opcional)
              </label>
              <input
                id="timer-label"
                type="text"
                value={timerLabel}
                onChange={(e) => onChangeTimerLabel(e.target.value)}
                placeholder="Ej. Cargar sillas y carpa 6×3m para entrega"
                className="w-full px-3 py-2 rounded-xl border border-rose-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              {presets.map((p) => (
                <button
                  key={p.seconds}
                  type="button"
                  onClick={() => onStartTimer(p.seconds, timerLabel)}
                  className="px-3 py-1.5 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-violet-800 hover:bg-violet-600 hover:text-white transition-colors whitespace-nowrap"
                >
                  {p.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleStartCustom} className="flex flex-wrap items-end gap-2.5 pt-2">
              <div>
                <label htmlFor="custom-min" className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Minutos
                </label>
                <input
                  id="custom-min"
                  type="number"
                  min={0}
                  max={999}
                  value={customMin}
                  onChange={(e) => setCustomMin(Math.max(0, Number(e.target.value)))}
                  className="w-20 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white font-mono text-sm text-center tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="custom-sec" className="block text-[11px] font-semibold text-stone-600 mb-1">
                  Segundos
                </label>
                <input
                  id="custom-sec"
                  type="number"
                  min={0}
                  max={59}
                  value={customSec}
                  onChange={(e) => setCustomSec(Math.max(0, Math.min(59, Number(e.target.value))))}
                  className="w-20 px-2.5 py-1.5 rounded-xl border border-stone-200 bg-white font-mono text-sm text-center tabular-nums"
                />
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                Iniciar temporizador
              </button>
            </form>
          </div>

          {/* Live Digital Timer Readout */}
          <div
            className={`lg:w-80 rounded-2xl border p-5 flex flex-col items-center justify-center text-center space-y-4 ${
              timerRinging
                ? 'border-rose-400 bg-rose-100/80'
                : timerRunning
                  ? 'border-amber-300 bg-amber-100/70'
                  : 'border-violet-200 bg-violet-50/70'
            }`}
          >
            <div className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-stone-900 tabular-nums">
              {formatCountdown(timerRemainingSec)}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              {timerRinging ? (
                <button
                  type="button"
                  onClick={onStopTimerAlarm}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors"
                >
                  <BellOff className="w-4 h-4" />
                  <span>Parar alarma</span>
                </button>
              ) : timerRunning ? (
                <button
                  type="button"
                  onClick={onPauseTimer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
                >
                  <Pause className="w-4 h-4" />
                  <span>Pausar</span>
                </button>
              ) : timerRemainingSec > 0 ? (
                <button
                  type="button"
                  onClick={onResumeTimer}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
                >
                  <Play className="w-4 h-4" />
                  <span>Reanudar</span>
                </button>
              ) : null}

              {(timerRunning || timerRemainingSec > 0 || timerRinging) && (
                <button
                  type="button"
                  onClick={onResetTimer}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-200 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reiniciar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Sound Settings + Notification Bar Permission */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 bg-white border border-violet-200/80 rounded-2xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start justify-between gap-4 border-b border-stone-100 pb-4">
            <div>
              <h2 className="font-display text-base font-bold text-stone-900">
                Configuración de sonidos y duración de alarma
              </h2>
              <p className="text-xs text-stone-500 mt-0.5">
                Alarma estilo teléfono por defecto con repetición prolongada para entregas de mañana y temporizador.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                settings.soundEnabled
                  ? 'bg-rose-600 text-white hover:bg-rose-700'
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
              }`}
            >
              {settings.soundEnabled ? 'Sonido activo' : 'Sonido apagado'}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between text-xs font-semibold text-stone-700 mb-2">
                <span>Volumen general de avisos y alarmas</span>
                <span className="font-mono tabular-nums text-rose-700 font-bold">
                  {Math.round(settings.volume * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.1}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => onUpdateSettings({ volume: Number(e.target.value) })}
                className="w-full accent-rose-600 cursor-pointer"
              />
            </div>

            <div>
              <p className="text-xs font-semibold text-stone-700 mb-2">
                Tono de alarma (teléfono por defecto o campanas)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {SOUND_PROFILES.map((prof) => {
                  const selected = settings.soundProfile === prof.id;
                  return (
                    <button
                      key={prof.id}
                      type="button"
                      onClick={() => onUpdateSettings({ soundProfile: prof.id })}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'border-rose-500 bg-rose-50'
                          : 'border-stone-200 bg-white hover:bg-stone-50'
                      }`}
                    >
                      <p className="text-xs font-bold text-stone-900">{prof.label}</p>
                      <p className="text-[11px] text-stone-500 mt-1 leading-snug">{prof.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label
                  htmlFor="alarm-duration"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Duración del sonido de alarma
                </label>
                <select
                  id="alarm-duration"
                  value={settings.alarmDurationSeconds}
                  onChange={(e) =>
                    onUpdateSettings({ alarmDurationSeconds: Number(e.target.value) })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
                >
                  <option value={15}>15 segundos</option>
                  <option value={30}>30 segundos (Recomendado)</option>
                  <option value={60}>60 segundos (1 minuto completo)</option>
                  <option value={0}>Continuo hasta presionar &quot;Detener&quot;</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="lead-hours"
                  className="block text-xs font-semibold text-stone-700 mb-1.5"
                >
                  Anticipación para entregas
                </label>
                <select
                  id="lead-hours"
                  value={settings.leadHours}
                  onChange={(e) => onUpdateSettings({ leadHours: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-stone-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-rose-500/25 focus:border-rose-500"
                >
                  <option value={24}>24 horas antes (1 día antes)</option>
                  <option value={12}>12 horas antes de la entrega</option>
                  <option value={48}>48 horas antes (2 días antes)</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 p-3 rounded-xl border border-violet-200 bg-violet-50/40 w-full cursor-pointer hover:bg-violet-50/70">
              <input
                type="checkbox"
                checked={settings.repeatAlarmSound}
                onChange={(e) => onUpdateSettings({ repeatAlarmSound: e.target.checked })}
                className="rounded border-violet-300 text-rose-600 focus:ring-rose-500"
              />
              <span className="text-xs font-semibold text-stone-800">
                Repetir el timbre continuamente durante toda la duración elegida
              </span>
            </label>

            <div className="pt-2 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onPreviewBookingSound}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-violet-200 bg-violet-50 text-xs font-semibold text-violet-800 hover:bg-violet-100 transition-colors"
              >
                <Play className="w-3.5 h-3.5 text-violet-600" />
                <span>Escuchar sonido al agendar</span>
              </button>
              <button
                type="button"
                onClick={onPreviewAlarmSound}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-amber-100/70 text-xs font-semibold text-amber-900 hover:bg-amber-200/70 transition-colors"
              >
                <Volume2 className="w-3.5 h-3.5 text-amber-700" />
                <span>Probar alarma de teléfono</span>
              </button>
              <button
                type="button"
                onClick={onStopAlarmAudio}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition-colors ${
                  isAlarmAudioPlaying
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : 'border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100'
                }`}
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Parar alarma</span>
              </button>
            </div>
          </div>
        </section>

        {/* System Notification Bar Panel */}
        <section className="lg:col-span-5 bg-gradient-to-b from-amber-50/80 to-white border border-amber-200 rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-stone-900">
                Barra de notificaciones del dispositivo
              </h2>
              <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0">
                <BellRing className="w-4 h-4" />
              </div>
            </div>
            <p className="text-xs text-stone-700 leading-relaxed">
              Activa los permisos del navegador para que cada nueva agenda, cada alarma de 1 día antes y el temporizador lleguen a la barra de notificaciones de tu teléfono o computadora con sonido.
            </p>

            <div className="p-3.5 rounded-xl bg-white border border-amber-200/80 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-stone-600">Estado del permiso:</span>
                <span
                  className={`font-bold ${
                    osPermission === 'granted'
                      ? 'text-teal-700'
                      : osPermission === 'denied'
                        ? 'text-rose-600'
                        : 'text-amber-700'
                  }`}
                >
                  {osPermission === 'granted'
                    ? 'Permitido (Activo)'
                    : osPermission === 'denied'
                      ? 'Bloqueado en navegador'
                      : osPermission === 'unsupported'
                        ? 'No soportado en este visor'
                        : 'Sin autorizar aún'}
                </span>
              </div>
              {osPermission === 'denied' && (
                <p className="text-[11px] text-stone-500">
                  Habilita las notificaciones en el candado de la barra de direcciones de tu navegador para recibir alertas fuera de la ventana.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2.5">
            {osPermission !== 'granted' && osPermission !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestOsPermission}
                className="w-full py-2.5 px-4 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 transition-colors"
              >
                Permitir notificaciones en barra del sistema
              </button>
            )}
            <button
              type="button"
              onClick={onTestFullAlert}
              className="w-full py-2.5 px-4 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors flex items-center justify-center gap-2"
            >
              <Bell className="w-4 h-4" />
              <span>Probar alerta en este dispositivo</span>
            </button>
            <button
              type="button"
              onClick={onBroadcastAllDevices}
              className="w-full py-2.5 px-4 rounded-xl bg-violet-600 text-white text-xs font-bold hover:bg-violet-700 transition-colors flex items-center justify-center gap-2"
            >
              <BellRing className="w-4 h-4" />
              <span>
                Sonar en todos los dispositivos ({connectedDevicesCount})
              </span>
            </button>
          </div>
        </section>
      </div>

      {/* Scheduled Alarms Table */}
      <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 bg-gradient-to-r from-amber-50/70 via-white to-violet-50/60 flex items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-base font-bold text-stone-900">
              Alarmas programadas para próximas entregas
            </h3>
            <p className="text-xs text-stone-500">
              Puedes activar, desactivar o simular la alarma anticipada de cualquier pedido pendiente.
            </p>
          </div>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-stone-500">
            No hay entregas pendientes con alarmas programadas.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {pendingOrders.map((order) => {
              const triggerDt = getAlarmTriggerDate(order, settings.leadHours);
              const dueNow = isAlarmDueNow(order, new Date(), settings.leadHours);

              return (
                <div
                  key={order.id}
                  className="px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3 hover:bg-amber-50/30 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono text-violet-700 font-bold">{order.folio}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-bold text-stone-900">{order.clientName}</span>
                      {dueNow && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-700 font-bold">
                            <AlarmClock className="w-3.5 h-3.5" />
                            <span>Alarma activa</span>
                          </span>
                        </>
                      )}
                    </div>
                    <p className="text-xs text-stone-600 mt-1 tabular-nums">
                      Entrega: {formatSpanishDate(order.deliveryDate)} a las {order.deliveryTime} ·
                      Aviso programado:{' '}
                      <span className="font-mono text-stone-800">
                        {triggerDt.toLocaleDateString('es-MX', {
                          day: '2-digit',
                          month: 'short',
                        })}{' '}
                        {triggerDt.toLocaleTimeString('es-MX', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onToggleOrderAlarm(order.id)}
                      className={`px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                        order.alarmEnabled
                          ? 'border-violet-200 bg-violet-50 text-violet-700'
                          : 'border-stone-200 bg-white text-stone-500'
                      }`}
                    >
                      {order.alarmEnabled ? 'Alarma activada' : 'Alarma apagada'}
                    </button>

                    <button
                      type="button"
                      onClick={() => onSimulateOrderAlarm(order)}
                      className="px-3 py-1.5 rounded-xl border border-amber-200 bg-amber-50 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                    >
                      Simular alerta ahora
                    </button>

                    {dueNow && (
                      <button
                        type="button"
                        onClick={() => onAcknowledgeOrderAlarm(order.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Enterado</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent notifications summary */}
      <section className="bg-white border border-stone-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-stone-200 bg-teal-50/40">
          <h3 className="font-display text-base font-bold text-stone-900">
            Últimas alertas emitidas
          </h3>
        </div>
        {notifications.length === 0 ? (
          <div className="px-6 py-10 text-center text-xs text-stone-500">
            Todavía no hay alertas registradas en esta sesión.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {notifications.slice(0, 6).map((n) => (
              <div key={n.id} className="px-5 py-3.5 flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-stone-900">{n.title}</p>
                  <p className="text-xs text-stone-600 mt-0.5">{n.message}</p>
                </div>
                <span className="font-mono text-[11px] text-stone-400 whitespace-nowrap tabular-nums">
                  {formatRelativeTime(n.createdAt)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
