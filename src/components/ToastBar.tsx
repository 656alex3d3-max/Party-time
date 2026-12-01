import React from 'react';
import { BellRing, CalendarCheck, X } from 'lucide-react';

export interface ToastMessage {
  id: string;
  title: string;
  body: string;
  variant: 'agenda' | 'alarm' | 'success';
}

interface ToastBarProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export const ToastBar: React.FC<ToastBarProps> = ({ toasts, onDismiss }) => {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2.5 w-full max-w-sm px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="pointer-events-auto bg-stone-900 text-white border border-stone-800 rounded-2xl p-4 shadow-lg flex items-start gap-3"
        >
          <div
            className={`p-2 rounded-xl shrink-0 ${
              t.variant === 'alarm'
                ? 'bg-amber-500/20 text-amber-300'
                : t.variant === 'agenda'
                  ? 'bg-rose-500/20 text-rose-300'
                  : 'bg-teal-500/20 text-teal-300'
            }`}
          >
            {t.variant === 'alarm' ? (
              <BellRing className="w-4 h-4" />
            ) : (
              <CalendarCheck className="w-4 h-4" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-white">{t.title}</p>
            <p className="text-xs text-stone-300 mt-0.5 leading-snug">{t.body}</p>
          </div>
          <button
            type="button"
            onClick={() => onDismiss(t.id)}
            aria-label="Cerrar aviso"
            className="p-1 rounded-lg text-stone-400 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
};
