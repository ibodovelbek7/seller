import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { PosShiftReportDto } from '../services/posApi';

/** Do‘konda hozir ochiq turgan barcha smenalar: hisobotini ko‘rish va yopish. */
export const OpenShiftsPanel: React.FC<{
  storeId: string;
  shifts: PosShiftReportDto[];
  onClosed: () => void;
}> = ({ storeId, shifts, onClosed }) => {
  const { closePosShiftWithZReport, navigate } = useApp();
  const [closing, setClosing] = useState<PosShiftReportDto | null>(null);
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  const counted = cash.trim() !== '';
  const difference = Math.round(((Number(cash) || 0) - (closing?.expected_cash ?? 0)) * 100) / 100;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!closing || !counted || busy) return;
    setBusy(true);
    try {
      const report = await closePosShiftWithZReport({
        storeId,
        shiftId: closing.id,
        actualCash: Math.max(0, Number(cash) || 0),
        note: note.trim() || undefined,
      });
      if (report) {
        setClosing(null);
        onClosed();
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs">
      <h3 className="text-sm font-extrabold text-on-surface dark:text-white">Ochiq smenalar ({shifts.length})</h3>
      <div className="mt-1 divide-y divide-surface-container dark:divide-slate-800">
        {shifts.map((shift) => (
          <div key={shift.id} className="py-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="basis-full sm:basis-48 sm:grow min-w-0">
              <div className="text-sm font-bold flex flex-wrap items-center gap-2">
                <span>{shift.cashier_name || 'Kassir'}</span>
                {shift.is_mine && (
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
                    Sizniki
                  </span>
                )}
              </div>
              <div className="text-xs text-outline">
                Smena #{shift.id} · {formatDateTime(shift.opened_at)} dan beri
              </div>
            </div>
            <div className="grow sm:grow-0 sm:text-right text-xs text-outline">
              <div>
                Kassada{' '}
                <strong className="text-sm text-on-surface dark:text-white tabular-nums">
                  {formatSum(shift.expected_cash)} so‘m
                </strong>
              </div>
              <div className="tabular-nums">
                {shift.sales_count} ta savdo · sof {formatSum(shift.net_revenue)} so‘m
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => navigate('pos-shift-detail', { posShiftId: shift.id })}
                className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Hisobot
              </button>
              {shift.can_close && (
                <button
                  type="button"
                  onClick={() => {
                    setCash('');
                    setNote('');
                    setClosing(shift);
                  }}
                  className="h-9 px-3 rounded-xl bg-error-container text-error text-xs font-bold cursor-pointer"
                >
                  Yopish
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {closing && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={submit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div>
              <h3 className="text-base font-bold">
                {closing.cashier_name || 'Kassir'} smenasini yopish (#{closing.id})
              </h3>
              <p className="text-xs text-outline mt-1">
                Shu kassirning kassasidagi naqd pulni sanang. Kutilayotgan naqd:{' '}
                <strong className="tabular-nums">{formatSum(closing.expected_cash)} so‘m</strong>
              </p>
            </div>
            <div>
              <label htmlFor="other-shift-cash" className="text-xs font-semibold block mb-1">
                Sanalgan naqd pul (so‘m)
              </label>
              <input
                id="other-shift-cash"
                type="number"
                min={0}
                step="any"
                required
                autoFocus
                value={cash}
                onChange={(e) => setCash(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {counted && (
                <p className={`text-xs mt-1 font-bold tabular-nums ${difference === 0 ? 'text-primary' : 'text-error'}`}>
                  {difference === 0
                    ? 'Farq yo‘q'
                    : `${difference > 0 ? 'Ortiqcha' : 'Kamomad'}: ${formatSum(Math.abs(difference))} so‘m`}
                </p>
              )}
            </div>
            <input
              type="text"
              aria-label="Izoh"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Izoh (ixtiyoriy)"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setClosing(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={busy || !counted}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {busy ? 'Yopilmoqda...' : 'Smenani yopish'}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
