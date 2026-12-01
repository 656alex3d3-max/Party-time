import React from 'react';
import { AlarmClock, BellOff, Check, Clock, Timer, Volume2 } from 'lucide-react';
import { InventoryItem, RentalOrder } from '../types/rental';
import { formatOrderEquipmentSummary, formatSpanishDate } from '../utils/dateUtils';

interface ActiveAlarmBannerProps {
  dueOrders: RentalOrder[];
  inventory: InventoryItem[];
  timerRinging: boolean;
  timerLabel: string;
  isAlarmAudioPlaying: boolean;
  onStopAudio: () => void;
  onStopTimerAlarm: () => void;
  onSnoozeTimer: (minutes: number) => void;
  onPlayAlarmNow: () => void;
  onAcknowledge: (orderId: string) => void;
  onSnooze: (orderId: string, minutes: number) => void;
  onViewOrder: (order: RentalOrder) => void;
}

export const ActiveAlarmBanner: React.FC<ActiveAlarmBannerProps> = ({
  dueOrders,
  inventory,
  timerRinging,
  timerLabel,
  isAlarmAudioPlaying,
  onStopAudio,
  onStopTimerAlarm,
  onSnoozeTimer,
  onPlayAlarmNow,
  onAcknowledge,
  onSnooze,
  onViewOrder,
}) => {
  if (dueOrders.length === 0 && !timerRinging) return null;

  const primaryOrder = dueOrders[0];

  return (
    <div className="divide-y divide-amber-200">
      {timerRinging && (
        <section
          aria-live="assertive"
          className="bg-rose-50 border-b border-rose-200 px-4 sm:px-6 lg:px-8 py-3.5"
        >
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-rose-600 text-white shrink-0 mt-0.5">
                <Timer className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-rose-950">
                  ¡Tiempo cumplido! — Temporizador Party Time
                </p>
                <p className="text-sm text-rose-900 mt-0.5">
                  {timerLabel.trim() || 'Tu temporizador programado está sonando ahora.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onSnoozeTimer(5)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-white text-xs font-semibold text-rose-900 hover:bg-rose-100 transition-colors whitespace-nowrap"
              >
                <Clock className="w-3.5 h-3.5 text-rose-600" />
                <span>Posponer 5 min</span>
              </button>
              <button
                type="button"
                onClick={onStopTimerAlarm}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors whitespace-nowrap"
              >
                <BellOff className="w-3.5 h-3.5" />
                <span>Parar alarma</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {primaryOrder && (
        <section
          aria-live="assertive"
          className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 lg:px-8 py-3.5"
        >
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-3 min-w-0">
              <div className="p-2.5 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5">
                <AlarmClock className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-bold text-amber-950">
                  <span>¡Recordatorio de entrega mañana! (1 día antes)</span>
                  {dueOrders.length > 1 && (
                    <span className="font-mono text-xs text-amber-800 tabular-nums">
                      · {dueOrders.length} pendientes
                    </span>
                  )}
                </div>
                <p className="text-sm text-amber-900 mt-0.5">
                  <button
                    type="button"
                    onClick={() => onViewOrder(primaryOrder)}
                    className="font-bold underline decoration-amber-500 underline-offset-2 hover:text-rose-700"
                  >
                    {primaryOrder.clientName}
                  </button>{' '}
                  · {formatSpanishDate(primaryOrder.deliveryDate)} a las{' '}
                  <span className="font-mono tabular-nums font-semibold">
                    {primaryOrder.deliveryTime}
                  </span>{' '}
                  ·{' '}
                  <span className="tabular-nums">
                    {formatOrderEquipmentSummary(primaryOrder, inventory)}
                  </span>{' '}
                  · {primaryOrder.address}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isAlarmAudioPlaying ? (
                <button
                  type="button"
                  onClick={onStopAudio}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-xs font-bold text-white hover:bg-rose-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Parar alarma</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onPlayAlarmNow}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                >
                  <Volume2 className="w-3.5 h-3.5 text-amber-600" />
                  <span>Sonar alarma</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onSnooze(primaryOrder.id, 60)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300 bg-white text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
              >
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                <span>Posponer 1 h</span>
              </button>
              <button
                type="button"
                onClick={() => onAcknowledge(primaryOrder.id)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Enterado</span>
              </button>
              {dueOrders.length > 1 && (
                <button
                  type="button"
                  onClick={() => dueOrders.forEach((o) => onAcknowledge(o.id))}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0"
                  title="Parar todas las alertas activas"
                >
                  <BellOff className="w-3.5 h-3.5" />
                  <span>Parar todas</span>
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
