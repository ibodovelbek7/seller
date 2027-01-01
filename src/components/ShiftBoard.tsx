import React, { useState } from 'react';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { posApi, PosShiftReportDto } from '../services/posApi';
import { addDaysIso, getTashkentTodayIso } from '../utils/expenseMeta';
import { ErrorRetryBanner } from './ApiStateNotice';
import { CloseShiftModal } from './CloseShiftModal';
import { cardClass, Line, ShiftReceipts, ShiftReport } from './ShiftReport';
import { ListRowSkeleton } from './Skeleton';

type Period = 'today' | 'yesterday' | '7d' | '30d' | 'custom';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Bugun' },
  { id: 'yesterday', label: 'Kecha' },
  { id: '7d', label: '7 kun' },
  { id: '30d', label: '30 kun' },
  { id: 'custom', label: 'Oraliq sana' },
];

export interface ShiftBoardView {
  period: Period;
  from: string;
  to: string;
  /** null — vaqt oralig‘idagi barcha cheklar. */
  shiftId: number | null;
}

export const initialShiftBoardView = (): ShiftBoardView => {
  const today = getTashkentTodayIso();
  return { period: 'today', from: today, to: today, shiftId: null };
};

const fieldClass =
  'h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold';

/** Kassa sahifasidagi smenalar: vaqt va smena tanlanadi, hisobot bilan cheklar chiqadi. */
export const ShiftBoard: React.FC<{
  storeId: string;
  view: ShiftBoardView;
  onView: (view: ShiftBoardView) => void;
  onOpenShift: () => void;
  /** Chek ochilishidan oldin chaqiriladi. */
  onLeave: () => void;
}> = ({ storeId, view, onView, onOpenShift, onLeave }) => {
  const [version, setVersion] = useState(0);
  const [limit, setLimit] = useState(20);
  const [closing, setClosing] = useState<PosShiftReportDto | null>(null);
  const today = getTashkentTodayIso();
  const range = { from: view.from, to: view.to };
  const invalid = !view.from || !view.to || view.from > view.to;

  const open = useServerData(
    `board-open|${storeId}|${version}`,
    (signal) => posApi.getShifts(storeId, { status: 'open', limit: 50 }, signal),
    { errorText: 'Ochiq smenalarni yuklab bo‘lmadi', scope: storeId }
  );
  const list = useServerData(
    invalid ? null : `board|${storeId}|${view.from}|${view.to}|${limit}|${version}`,
    (signal) => posApi.getShifts(storeId, { ...range, limit }, signal),
    { errorText: 'Smenalarni yuklab bo‘lmadi', scope: `${storeId}|${view.from}|${view.to}` }
  );
  const report = useServerData(
    view.shiftId ? `board-shift|${storeId}|${view.shiftId}|${version}` : null,
    (signal) => posApi.getShift(storeId, view.shiftId!, signal),
    { errorText: 'Smena hisobotini yuklab bo‘lmadi', scope: `${storeId}|${view.shiftId}` }
  );

  const openItems = open.data?.items ?? [];
  // Smena ochilgan kuniga tegishli, ochiqlari esa doim ko‘rinadi.
  const shifts = [...openItems, ...(list.data?.items ?? []).filter((s) => !openItems.some((o) => o.id === s.id))];
  const shift = report.data;
  const closable = openItems.find((s) => s.id === view.shiftId && s.can_close);
  const summary = list.data?.summary;
  const error = open.error || list.error;

  const pick = (period: Period) => {
    setLimit(20);
    const dates =
      period === 'custom'
        ? range
        : period === 'yesterday'
        ? { from: addDaysIso(today, -1), to: addDaysIso(today, -1) }
        : { from: addDaysIso(today, period === '7d' ? -6 : period === '30d' ? -29 : 0), to: today };
    onView({ period, ...dates, shiftId: null });
  };
  const choiceClass = (selected: boolean) =>
    `shrink-0 min-w-32 max-w-60 p-3 rounded-2xl border text-left cursor-pointer ${
      selected
        ? 'bg-secondary-container/60 border-primary ring-1 ring-primary'
        : 'bg-surface-container-lowest dark:bg-slate-900 border-surface-container dark:border-slate-800'
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={view.period === p.id}
              onClick={() => pick(p.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                view.period === p.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {view.period === 'custom' && (
          <div className="flex gap-2">
            <input
              type="date"
              aria-label="Dan"
              value={view.from}
              onChange={(e) => onView({ ...view, from: e.target.value, shiftId: null })}
              className={fieldClass}
            />
            <input
              type="date"
              aria-label="Gacha"
              value={view.to}
              onChange={(e) => onView({ ...view, to: e.target.value, shiftId: null })}
              className={fieldClass}
            />
          </div>
        )}
        <button
          type="button"
          onClick={onOpenShift}
          className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer w-full sm:w-auto sm:ml-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          <span>Yangi smena ochish</span>
        </button>
      </div>
      {invalid && <p className="text-xs text-error">Boshlanish sanasi tugash sanasidan oldin bo‘lishi kerak.</p>}
      {error && (
        <ErrorRetryBanner
          message={error}
          onRetry={() => {
            open.reload();
            list.reload();
          }}
        />
      )}

      <div role="group" aria-label="Smena tanlash" className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 pt-1">
        <button
          type="button"
          aria-pressed={view.shiftId === null}
          onClick={() => onView({ ...view, shiftId: null })}
          className={choiceClass(view.shiftId === null)}
        >
          <div className="text-xs font-extrabold">Barcha smenalar</div>
          <div className="text-[11px] text-outline mt-0.5">{summary ? `${summary.shifts_count} ta smena` : '…'}</div>
        </button>
        {shifts.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={view.shiftId === s.id}
            onClick={() => onView({ ...view, shiftId: s.id })}
            className={choiceClass(view.shiftId === s.id)}
          >
            <div className="text-xs font-extrabold truncate">
              #{s.id} · {s.cashier_name || 'Kassir'}
            </div>
            <div className={`text-[11px] mt-0.5 whitespace-nowrap ${s.is_open ? 'text-primary font-bold' : 'text-outline'}`}>
              {formatDateTime(s.opened_at)}
              {s.is_open && ' · Ochiq'}
            </div>
            <div className="text-xs font-bold tabular-nums mt-0.5">{formatSum(s.net_revenue)} so‘m</div>
          </button>
        ))}
        {list.data?.pagination.has_next && limit < 100 && (
          <button
            type="button"
            disabled={list.isLoading}
            onClick={() => setLimit((n) => Math.min(100, n + 40))}
            className="shrink-0 px-4 text-xs font-bold text-primary cursor-pointer disabled:opacity-50"
          >
            Yana yuklash
          </button>
        )}
      </div>

      {view.shiftId !== null && (
        <>
          {report.error && <ErrorRetryBanner message={report.error} onRetry={report.reload} />}
          {!shift && !report.error && <ListRowSkeleton rows={3} />}
          {shift && (
            <>
              {closable && (
                <button
                  type="button"
                  onClick={() => setClosing(closable)}
                  className="h-10 px-4 rounded-xl bg-error-container text-error text-xs font-bold cursor-pointer sm:self-end"
                >
                  Smena #{shift.id} ni yopish
                </button>
              )}
              <ShiftReport shift={shift} />
              <ShiftReceipts
                storeId={storeId}
                title="Cheklar"
                emptyText="Bu smenada savdo bo‘lmagan."
                filter={{ shift_id: shift.id }}
                filename={`smena-${shift.id}-savdolari`}
                version={version}
                onOpen={onLeave}
              />
            </>
          )}
        </>
      )}

      {view.shiftId === null && !invalid && (
        <ShiftReceipts
          storeId={storeId}
          title="Cheklar"
          emptyText="Tanlangan vaqtda chek yo‘q."
          filter={range}
          filename={`savdolar-${view.from}-${view.to}`}
          version={version}
          onOpen={onLeave}
          onSummary={(sales) =>
            sales && (
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
                <div className={cardClass}>
                  <h3 className="text-sm font-extrabold mb-1">Savdo ({sales.total_sales_count} ta)</h3>
                  <div className="divide-y divide-surface-container dark:divide-slate-800">
                    <Line label="Naqd" amount={sales.cash_amount} />
                    <Line label="Karta va QR" amount={sales.card_amount} />
                    <Line label="Nasiya" amount={sales.debt_amount} />
                    {sales.unallocated_amount > 0 && <Line label="Taqsimlanmagan" amount={sales.unallocated_amount} />}
                    <Line label="Qaytarilgan" amount={sales.refunded_amount} minus />
                    <Line label="Sof savdo" amount={sales.net_amount} strong />
                  </div>
                </div>
                {summary && (
                  <div className={cardClass}>
                    <h3 className="text-sm font-extrabold mb-1">Smenalar ({summary.shifts_count} ta)</h3>
                    <div className="divide-y divide-surface-container dark:divide-slate-800">
                      <Line label="Kam chiqqan pul" amount={summary.shortage} minus />
                      <Line label="Ortiq chiqqan pul" amount={summary.surplus} />
                    </div>
                  </div>
                )}
              </section>
            )
          }
        />
      )}

      {closing && (
        <CloseShiftModal
          storeId={storeId}
          shift={closing}
          onCancel={() => setClosing(null)}
          onClosed={() => {
            setClosing(null);
            setVersion((n) => n + 1);
          }}
        />
      )}
    </div>
  );
};
