import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { PosShiftReportDto } from '../services/posApi';
import { CloseShiftModal } from './CloseShiftModal';

/** Do‘konda hozir ochiq turgan barcha smenalar: hisobotini ko‘rish va yopish. */
export const OpenShiftsPanel: React.FC<{
  storeId: string;
  shifts: PosShiftReportDto[];
  onClosed: () => void;
}> = ({ storeId, shifts, onClosed }) => {
  const { navigate } = useApp();
  const [closing, setClosing] = useState<PosShiftReportDto | null>(null);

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
                  onClick={() => setClosing(shift)}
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
        <CloseShiftModal
          key={closing.id}
          storeId={storeId}
          shift={closing}
          onCancel={() => setClosing(null)}
          onClosed={() => {
            setClosing(null);
            onClosed();
          }}
        />
      )}
    </section>
  );
};
