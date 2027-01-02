import React, { useCallback, useEffect, useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { posApi, PosShiftReportDto } from '../services/posApi';

/** Istalgan ochiq smenani kassadagi pulni sanab yopish. */
export const CloseShiftModal: React.FC<{
  storeId: string;
  shift: PosShiftReportDto;
  onCancel: () => void;
  onClosed: () => void;
}> = ({ storeId, shift: opened, onCancel, onClosed }) => {
  const { closePosShiftWithZReport } = useApp();
  const [shift, setShift] = useState(opened);
  const [cash, setCash] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  // Sales go on in this shift while its cash is being counted.
  const reload = useCallback(
    () => posApi.getShift(storeId, opened.id).then(setShift, () => undefined),
    [storeId, opened.id]
  );
  useEffect(() => {
    void reload();
    const timer = window.setInterval(() => void reload(), 5000);
    return () => window.clearInterval(timer);
  }, [reload]);

  const counted = cash.trim() !== '';
  const difference = Math.round(((Number(cash) || 0) - shift.expected_cash) * 100) / 100;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!counted || busy) return;
    setBusy(true);
    try {
      const report = await closePosShiftWithZReport({
        storeId,
        shiftId: shift.id,
        actualCash: Math.max(0, Number(cash) || 0),
        expectedCash: shift.expected_cash,
        note: note.trim() || undefined,
      });
      if (report) onClosed();
      else await reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={submit}
        className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
      >
        <div>
          <h3 className="text-base font-bold">
            {shift.cashier_name || 'Kassir'} smenasini yopish (#{shift.id})
          </h3>
          <p className="text-xs text-outline mt-1">
            Shu kassirning kassasidagi naqd pulni sanang. Kutilayotgan naqd:{' '}
            <strong className="tabular-nums">{formatSum(shift.expected_cash)} so‘m</strong>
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
            onClick={onCancel}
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
  );
};
