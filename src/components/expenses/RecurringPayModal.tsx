import React, { useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { getPaymentMethodLabel, getTashkentTodayIso } from '../../utils/expenseMeta';

export interface RecurringPayTarget {
  recurringId: string;
  title: string;
  /** Bitta davr summasi. */
  amount: number;
  paymentMethod: string | null;
  /** To‘lanmagan davrlar, eskisidan boshlab. */
  dueDates: string[];
}

/** Doimiy xarajatning bitta davrini to‘lash: har doim shu oynada tasdiqlanadi. */
export const RecurringPayModal: React.FC<{
  target: RecurringPayTarget;
  onClose: () => void;
  onPaid: () => void;
}> = ({ target, onClose, onPaid }) => {
  const { recordRecurringExpensePayment } = useApp();
  const [dueDate, setDueDate] = useState(target.dueDates[0]);
  const [paying, setPaying] = useState(false);
  const todayIso = getTashkentTodayIso();

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaying(true);
    try {
      const res = await recordRecurringExpensePayment({
        recurringId: target.recurringId,
        dueDateIso: dueDate,
      });
      if (res) onPaid();
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={pay}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-surface-container/60 dark:border-slate-800"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wide">
              To‘lovni tasdiqlash
            </span>
            <h3 className="text-base font-bold truncate mt-0.5">{target.title}</h3>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        <div className="rounded-2xl bg-surface-container-low dark:bg-slate-800/80 p-4 space-y-2.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-outline">To‘lanadigan summa</span>
            <span className="text-base font-extrabold text-primary tabular-nums">
              {formatSum(target.amount)} so‘m
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-outline">To‘lov usuli</span>
            <span className="font-semibold">{getPaymentMethodLabel(target.paymentMethod)}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <label htmlFor="recurring-pay-cycle" className="text-outline">
              To‘lanayotgan davr muddati
            </label>
            {target.dueDates.length > 1 ? (
              <select
                id="recurring-pay-cycle"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="h-9 px-2 rounded-lg bg-surface-container-lowest dark:bg-slate-900 font-semibold tabular-nums"
              >
                {target.dueDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            ) : (
              <span className="font-semibold tabular-nums">{dueDate}</span>
            )}
          </div>
          <div className="flex items-center justify-between">
            <span className="text-outline">Xarajat sanasi</span>
            <span className="font-semibold tabular-nums">
              {dueDate <= todayIso ? dueDate : todayIso}
            </span>
          </div>
        </div>

        {target.dueDates.length > 1 && (
          <p className="text-[11px] text-outline leading-relaxed">
            {target.dueDates.length} ta davr to‘lanmagan. Bu oynada faqat tanlangan bitta davr
            to‘lanadi.
          </p>
        )}

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={paying}
            onClick={onClose}
            className="h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={paying}
            className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-60"
          >
            {paying ? 'Saqlanmoqda...' : 'To‘lovni tasdiqlash'}
          </button>
        </div>
      </form>
    </div>
  );
};
