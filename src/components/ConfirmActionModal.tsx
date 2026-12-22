import React from 'react';
import { AlertTriangle, Trash2, X, XCircle } from 'lucide-react';

export interface ConfirmActionModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant: 'danger' | 'warning';
  onConfirm: () => void;
  onCancel: () => void;
}

export const ConfirmActionModal: React.FC<ConfirmActionModalProps> = ({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Volver',
  variant,
  onConfirm,
  onCancel,
}) => {
  if (!open) return null;

  const isDanger = variant === 'danger';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-stone-900/50 backdrop-blur-[2px]"
        onClick={onCancel}
        aria-hidden="true"
      />
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
        aria-describedby="confirm-dialog-desc"
        className="relative z-10 w-full max-w-md bg-white rounded-3xl border-2 border-rose-200 overflow-hidden shadow-xl"
      >
        <div
          className={`px-6 py-4 flex items-center justify-between gap-3 text-white ${
            isDanger
              ? 'bg-gradient-to-r from-rose-600 via-red-600 to-orange-500'
              : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500'
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-xl bg-white/20 shrink-0">
              {isDanger ? (
                <Trash2 className="w-5 h-5 text-white" />
              ) : (
                <AlertTriangle className="w-5 h-5 text-white" />
              )}
            </div>
            <h2
              id="confirm-dialog-title"
              className="font-display text-base font-extrabold text-white truncate"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Cerrar confirmación"
            className="p-1.5 rounded-xl text-white/90 hover:bg-white/20 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <p id="confirm-dialog-desc" className="text-sm text-stone-700 leading-relaxed">
            {description}
          </p>

          <div className="flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2.5 rounded-xl border-2 border-stone-200 bg-white text-sm font-bold text-stone-700 hover:bg-stone-50 transition-colors whitespace-nowrap shrink-0"
            >
              {cancelLabel}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-bold text-white transition-colors whitespace-nowrap shrink-0 shadow-xs ${
                isDanger
                  ? 'bg-rose-600 hover:bg-rose-700 active:bg-rose-800'
                  : 'bg-amber-600 hover:bg-amber-700 active:bg-amber-800'
              }`}
            >
              {isDanger ? <Trash2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
              <span>{confirmLabel}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
