import React, { useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { posApi, PosShiftDto } from '../services/posApi';
import { addDaysIso, getTashkentTodayIso } from '../utils/expenseMeta';
import { shiftDifference, shiftOpenedByOther } from '../utils/shiftReport';

type Period = 'today' | '7d' | '30d' | 'all' | 'custom';
const PERIODS: { id: Period; label: string }[] = [
  { id: 'today', label: 'Bugun' },
  { id: '7d', label: '7 kun' },
  { id: '30d', label: '30 kun' },
  { id: 'all', label: 'Barcha davr' },
  { id: 'custom', label: 'Oraliq sana' },
];

const fieldClass =
  'h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold';

export const DIFFERENCE_CLASS = {
  open: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  exact: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  short: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
  over: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
};

export const ShiftDifferenceBadge: React.FC<{ shift: PosShiftDto }> = ({ shift }) => {
  const difference = shiftDifference(shift);
  return (
    <span
      className={`px-2.5 py-1 rounded-full text-[11px] font-bold whitespace-nowrap tabular-nums ${DIFFERENCE_CLASS[difference.tone]}`}
    >
      {difference.label}
      {difference.amount > 0 && `: ${formatSum(difference.amount)} so‘m`}
    </span>
  );
};

export const PosShiftsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const today = getTashkentTodayIso();
  const [period, setPeriod] = useState<Period>('30d');
  const [customFrom, setCustomFrom] = useState(today);
  const [customTo, setCustomTo] = useState(today);
  const [cashier, setCashier] = useState('all');
  const [status, setStatus] = useState<'all' | 'open' | 'closed'>('all');

  const range =
    period === 'custom'
      ? { from: customFrom || undefined, to: customTo || undefined }
      : period === 'all'
      ? {}
      : { from: addDaysIso(today, period === 'today' ? 0 : period === '7d' ? -6 : -29), to: today };
  const rangeInvalid = Boolean(range.from && range.to && range.from > range.to);
  const filter = {
    ...range,
    cashier_id: cashier === 'all' ? undefined : Number(cashier),
    status: status === 'all' ? undefined : status,
  };
  const scope = `shifts|${store?.id}|${JSON.stringify(filter)}`;
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;
  const { data, error, isLoading, reload } = useServerData(
    store?.id && !rangeInvalid ? `${scope}|${page}` : null,
    (signal) => posApi.getShifts(store!.id, { ...filter, page, limit: 20 }, signal),
    { errorText: 'Smenalarni yuklab bo‘lmadi', scope }
  );
  const summary = data?.summary;
  const cards = [
    { label: 'Smenalar', value: summary ? `${summary.shifts_count} ta` : '—' },
    { label: 'Sof savdo', value: summary ? `${formatSum(summary.net_revenue)} so‘m` : '—' },
    { label: 'Kam chiqqan pul', value: summary ? `${formatSum(summary.shortage)} so‘m` : '—', alert: Boolean(summary?.shortage) },
    { label: 'Ortiq chiqqan pul', value: summary ? `${formatSum(summary.surplus)} so‘m` : '—' },
  ];

  return (
    <AppShell
      mode="stack"
      title="Smenalar tarixi"
      rightAction={
        <button
          type="button"
          onClick={() => navigate('pos-shift')}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">point_of_sale</span>
          <span>Joriy smena</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-20 lg:pb-12">
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={period === p.id}
              onClick={() => setPeriod(p.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                period === p.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {period === 'custom' && (
            <>
              <input type="date" aria-label="Dan" value={customFrom} onChange={(e) => setCustomFrom(e.target.value)} className={fieldClass} />
              <input type="date" aria-label="Gacha" value={customTo} onChange={(e) => setCustomTo(e.target.value)} className={fieldClass} />
            </>
          )}
          <select aria-label="Kassir" value={cashier} onChange={(e) => setCashier(e.target.value)} className={fieldClass}>
            <option value="all">Barcha kassirlar</option>
            {(data?.cashiers ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.name || `Kassir #${c.id}`}
              </option>
            ))}
            {cashier !== 'all' && !data && <option value={cashier}>Yuklanmoqda...</option>}
          </select>
          <select
            aria-label="Smena holati"
            value={status}
            onChange={(e) => setStatus(e.target.value as typeof status)}
            className={fieldClass}
          >
            <option value="all">Ochiq va yopilgan</option>
            <option value="open">Ochiq</option>
            <option value="closed">Yopilgan</option>
          </select>
        </div>
        {rangeInvalid && (
          <p className="text-xs text-error">Boshlanish sanasi tugash sanasidan oldin bo‘lishi kerak.</p>
        )}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          {cards.map((card) => (
            <div
              key={card.label}
              className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800"
            >
              <div className="text-[11px] text-outline">{card.label}</div>
              <div className={`text-base font-extrabold tabular-nums mt-0.5 ${card.alert ? 'text-error' : ''}`}>
                {card.value}
              </div>
            </div>
          ))}
        </section>

        {error && <ErrorRetryBanner message={error} onRetry={reload} />}
        {!data ? (
          error || rangeInvalid ? null : <ListRowSkeleton rows={5} />
        ) : data.items.length === 0 ? (
          <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center">
            <h3 className="text-sm font-bold">Smena topilmadi</h3>
            <p className="text-xs text-outline mt-1">Boshqa sana yoki kassirni tanlab ko‘ring.</p>
          </div>
        ) : (
          <div
            className={`rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 divide-y divide-surface-container dark:divide-slate-800 overflow-hidden ${
              isLoading ? 'opacity-50' : ''
            }`}
          >
            {data.items.map((shift) => {
              const openedBy = shiftOpenedByOther(shift);
              return (
                <button
                  key={shift.id}
                  type="button"
                  onClick={() => navigate('pos-shift-detail', { posShiftId: shift.id })}
                  className="w-full text-left p-4 flex flex-wrap items-center gap-x-4 gap-y-2 hover:bg-surface-container-low dark:hover:bg-slate-800/60 cursor-pointer"
                >
                  <div className="basis-full sm:basis-48 sm:grow">
                    <div className="text-sm font-extrabold">
                      Smena #{shift.id} · {shift.cashier_name || 'Kassir'}
                    </div>
                    <div className="text-xs text-outline mt-0.5">
                      {formatDateTime(shift.opened_at)} – {shift.closed_at ? formatDateTime(shift.closed_at) : 'hozir'}
                      {openedBy && ` · ochgan: ${openedBy}`}
                    </div>
                  </div>
                  <ShiftDifferenceBadge shift={shift} />
                  <div className="text-right ml-auto">
                    <div className="text-sm font-extrabold tabular-nums">
                      {formatSum(shift.net_revenue)} so‘m
                    </div>
                    <div className="text-xs text-outline tabular-nums">{shift.sales_count} ta savdo</div>
                    {shift.total_refunds > 0 && (
                      <div className="text-xs text-error tabular-nums">
                        Qaytarilgan: {formatSum(shift.total_refunds)}
                      </div>
                    )}
                  </div>
                  <span className="material-symbols-outlined text-[20px] text-outline">chevron_right</span>
                </button>
              );
            })}
          </div>
        )}
        <Pager info={data?.pagination} disabled={isLoading} onPage={(next) => setPageState({ scope, page: next })} />
      </div>
    </AppShell>
  );
};
