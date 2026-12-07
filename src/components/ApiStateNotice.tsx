import React from 'react';

export const ErrorRetryBanner: React.FC<{
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
}> = ({ message, onRetry, retryLabel = 'Qayta urinish' }) => (
  <div className="p-4 rounded-2xl bg-error-container/80 dark:bg-rose-950/50 border border-error/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
    <div className="flex items-start gap-2.5 text-on-error-container dark:text-rose-200">
      <span className="material-symbols-outlined text-[20px] text-error shrink-0 mt-0.5">
        error_outline
      </span>
      <div className="text-xs font-medium leading-relaxed">{message}</div>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="shrink-0 h-9 px-3.5 rounded-xl bg-error text-on-error text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer inline-flex items-center gap-1.5 self-start sm:self-auto"
      >
        <span className="material-symbols-outlined text-[16px]">refresh</span>
        <span>{retryLabel}</span>
      </button>
    )}
  </div>
);

export const EmptyStateCard: React.FC<{
  icon?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ icon = 'inbox', title, description, actionLabel, onAction }) => (
  <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/70 dark:border-slate-800 text-center flex flex-col items-center justify-center gap-2.5">
    <div className="w-12 h-12 rounded-2xl bg-surface-container-high dark:bg-slate-800 text-outline flex items-center justify-center">
      <span className="material-symbols-outlined text-[26px]">{icon}</span>
    </div>
    <h3 className="text-sm font-bold text-on-surface dark:text-white">{title}</h3>
    {description && (
      <p className="text-xs text-on-surface-variant dark:text-slate-400 max-w-sm leading-relaxed">
        {description}
      </p>
    )}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 h-9 px-4 rounded-xl bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container transition-colors cursor-pointer"
      >
        {actionLabel}
      </button>
    )}
  </div>
);
