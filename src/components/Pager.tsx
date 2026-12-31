import React from 'react';

export interface PageInfo {
  current_page: number;
  total_pages: number;
  total_items: number;
  has_next: boolean;
}

const buttonClass =
  'h-9 px-3 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-white disabled:opacity-40 cursor-pointer disabled:cursor-default';

export const Pager: React.FC<{
  info: PageInfo | null | undefined;
  onPage: (page: number) => void;
  disabled?: boolean;
}> = ({ info, onPage, disabled }) => {
  if (!info || (info.total_pages <= 1 && info.current_page <= 1)) return null;
  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <span className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
        Sahifa {info.current_page} / {info.total_pages} ({info.total_items} ta)
      </span>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={disabled || info.current_page <= 1}
          onClick={() => onPage(Math.min(info.current_page - 1, Math.max(1, info.total_pages)))}
          className={buttonClass}
        >
          Oldingi
        </button>
        <button
          type="button"
          disabled={disabled || !info.has_next}
          onClick={() => onPage(info.current_page + 1)}
          className={buttonClass}
        >
          Keyingi
        </button>
      </div>
    </div>
  );
};
