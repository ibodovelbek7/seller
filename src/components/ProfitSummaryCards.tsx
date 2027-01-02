import React from 'react';
import { ErrorRetryBanner } from './ApiStateNotice';
import { profitTone, signedSum } from './ProfitBars';
import { formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { PeriodKpi } from '../utils/analyticsPeriod';

/** Bosh sahifadagi javob: bugun va shu oyda qancha foyda yoki zarar bo‘ldi. */
export const ProfitSummaryCards: React.FC<{
  scope: string;
  hidden: boolean;
  load: (period: 'today' | 'month', signal: AbortSignal) => Promise<PeriodKpi>;
  /** Bugungi kartochka shu kun bilan, oylik esa joriy oy bilan ochiladi. */
  onOpen: (range?: { from: string; to: string }) => void;
}> = ({ scope, hidden, load, onOpen }) => {
  const { data, error, reload } = useServerData(
    `profit|${scope}`,
    (signal) => Promise.all([load('today', signal), load('month', signal)]),
    { errorText: 'Foydani yuklab bo‘lmadi' }
  );
  if (error) return <ErrorRetryBanner message={error} onRetry={reload} />;
  return (
    <div className="grid sm:grid-cols-2 gap-3">
      {(['Bugungi foyda', 'Shu oydagi foyda'] as const).map((title, index) => {
        const kpi = data?.[index];
        return (
          <button
            key={title}
            type="button"
            onClick={() => onOpen(index === 0 && kpi?.period ? { from: kpi.period.from, to: kpi.period.to } : undefined)}
            className="text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm hover:shadow-md transition-shadow cursor-pointer border border-surface-container/60 dark:border-slate-800"
          >
            <span className="flex items-center justify-between text-xs font-semibold text-on-surface-variant dark:text-slate-400">
              {title}, mahsulotlardan
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </span>
            <span
              className={`block mt-1 text-2xl font-bold tabular-nums ${kpi && !hidden ? profitTone(kpi.productProfit) : 'text-on-surface dark:text-white'}`}
            >
              {hidden ? '••••••' : kpi ? `${signedSum(kpi.productProfit)} so‘m` : '...'}
            </span>
            {kpi && !hidden && (
              <span className="block mt-1 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                Xarajat va ish haqi {formatSum(kpi.expenses)}, sof foyda{' '}
                <b className={profitTone(kpi.netProfit)}>{signedSum(kpi.netProfit)}</b>
                {kpi.uncostedRevenue !== 0 && (
                  <span className="block text-amber-700 dark:text-amber-300">
                    {formatSum(kpi.uncostedRevenue)} so‘mlik tannarxsiz savdo kirmagan
                  </span>
                )}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
