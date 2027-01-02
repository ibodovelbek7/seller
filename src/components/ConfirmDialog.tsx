import React from 'react';

export interface ConfirmRequest {
  title: string;
  /** Har bir qator alohida ko‘rsatiladi. */
  rows?: Array<{ label: string; value: string }>;
  text?: string;
  confirmLabel: string;
  cancelLabel?: string;
}

/** Ilova bo‘yicha yagona tasdiqlash oynasi: `askConfirm` orqali ochiladi. */
export const ConfirmDialog: React.FC<{
  request: ConfirmRequest;
  onAnswer: (yes: boolean) => void;
}> = ({ request, onAnswer }) => (
  <div
    className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
    onKeyDown={(e) => e.key === 'Escape' && onAnswer(false)}
  >
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-title"
      className="w-full max-w-sm rounded-2xl p-5 space-y-4 shadow-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
    >
      <h3 id="confirm-title" className="text-base font-bold text-on-surface dark:text-white">
        {request.title}
      </h3>
      {request.rows && (
        <div className="rounded-xl bg-surface-container-low dark:bg-slate-800/80 p-3.5 space-y-2 text-xs">
          {request.rows.map((row) => (
            <div key={row.label} className="flex items-center justify-between gap-3">
              <span className="text-outline">{row.label}</span>
              <span className="font-bold text-right tabular-nums text-on-surface dark:text-white">
                {row.value}
              </span>
            </div>
          ))}
        </div>
      )}
      {request.text && (
        <p className="text-xs leading-relaxed text-on-surface-variant dark:text-slate-400">
          {request.text}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          autoFocus
          onClick={() => onAnswer(false)}
          className="flex-1 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-sm font-semibold cursor-pointer"
        >
          {request.cancelLabel || 'Bekor qilish'}
        </button>
        <button
          type="button"
          onClick={() => onAnswer(true)}
          className="flex-1 h-11 rounded-xl bg-primary text-on-primary text-sm font-semibold cursor-pointer"
        >
          {request.confirmLabel}
        </button>
      </div>
    </div>
  </div>
);
