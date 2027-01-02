import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { SafeImage } from '../SafeImage';

export const panel =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/80 dark:border-slate-800';
export const field =
  'h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs text-on-surface dark:text-white focus:outline-none focus:border-primary';
export const muted = 'text-on-surface-variant dark:text-slate-400';
export const chip = (on: boolean) =>
  `h-9 px-3 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
    on
      ? 'bg-primary text-on-primary'
      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:text-on-surface'
  }`;
export const softButton =
  'h-9 px-3 rounded-xl bg-primary/10 text-primary dark:text-emerald-400 text-xs font-bold cursor-pointer hover:bg-primary/15 disabled:opacity-40 disabled:cursor-default';

export const tone = (value: number | null | undefined) =>
  !value ? '' : value < 0 ? 'text-rose-600 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400';

export const Block: React.FC<{
  title: string;
  note?: React.ReactNode;
  action?: React.ReactNode;
  id?: string;
  children: React.ReactNode;
}> = ({ title, note, action, id, children }) => (
  <section id={id} className={`${panel} p-4 sm:p-5 space-y-3 min-w-0 scroll-mt-24`}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="min-w-0">
        <h2 className="text-sm font-bold text-on-surface dark:text-white">{title}</h2>
        {note && <p className={`text-xs mt-0.5 ${muted}`}>{note}</p>}
      </div>
      {action}
    </div>
    {children}
  </section>
);

export const Modal: React.FC<{
  title: string;
  note?: string;
  onClose: () => void;
  children: React.ReactNode;
}> = ({ title, note, onClose, children }) => {
  useEffect(() => {
    const before = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = before;
    };
  }, []);
  return createPortal(
    <div
      className="fixed inset-0 z-[60] bg-black/50 flex items-end sm:items-center justify-center sm:p-4"
      onClick={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="w-full max-w-5xl max-h-[94dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 shadow-2xl text-on-surface dark:text-white"
      >
        <div className="flex items-start justify-between gap-3 p-4 border-b border-surface-container dark:border-slate-800">
          <div className="min-w-0">
            <h3 className="text-base font-bold break-words">{title}</h3>
            {note && <p className={`text-xs tabular-nums ${muted}`}>{note}</p>}
          </div>
          <button
            type="button"
            autoFocus
            aria-label="Yopish"
            onClick={onClose}
            className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center hover:bg-surface-container dark:hover:bg-slate-800 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>
        <div className="overflow-y-auto p-4 space-y-4">{children}</div>
      </div>
    </div>,
    document.body
  );
};

export const ProductImage: React.FC<{ src: string | null; name: string | null }> = ({ src, name }) => (
  <span className="w-9 h-9 rounded-lg overflow-hidden shrink-0 bg-surface-container-low dark:bg-slate-800 inline-flex items-center justify-center">
    {src ? (
      <SafeImage src={src} alt={name ?? ''} className="w-full h-full object-cover" fallbackIcon="inventory_2" />
    ) : (
      <span className="material-symbols-outlined text-[18px] text-outline">inventory_2</span>
    )}
  </span>
);

export const Empty: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <p className={`py-6 text-center text-xs ${muted}`}>{children}</p>
);

/** Sahifa `scope` bilan birga yuradi: filtr almashsa yana 1-sahifadan boshlanadi. */
export function usePage(scope: string): [number, (page: number) => void] {
  const [state, setState] = useState({ scope, page: 1 });
  return [state.scope === scope ? state.page : 1, (page) => setState({ scope, page })];
}
