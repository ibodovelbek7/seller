import { useServerData } from '../hooks/useServerData';
import React, { useMemo, useState } from 'react';
import { PayrollObligationCard } from '../components/expenses/PayrollObligationCard';
import { RecurringPayModal } from '../components/expenses/RecurringPayModal';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { expensesApi } from '../services/expensesApi';
import {
  formatMonthLabelUz,
  getFrequencyLabelUz,
  getPaymentMethodLabel,
  getTashkentMonthKey,
  shiftMonthKey,
} from '../utils/expenseMeta';
import {
  ExpenseObligationItem,
  normalizeExpenseObligations,
  ObligationStatus,
} from '../utils/reportNormalizers';

type ObligationFilter = 'all' | 'open' | 'overdue' | 'paid';

const FILTER_TABS: Array<{ id: ObligationFilter; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'open', label: 'Ochiq' },
  { id: 'overdue', label: 'Muddati o‘tgan' },
  { id: 'paid', label: 'To‘langan' },
];

const STATUS_BADGE: Record<ObligationStatus, string> = {
  paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  pending: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  partial: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  overdue: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
  not_configured: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
  inactive: 'bg-slate-500/10 text-slate-500 dark:text-slate-400',
};

export const ExpenseObligationsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [selectedMonth, setSelectedMonth] = useState<string>(() => getTashkentMonthKey());
  const [filter, setFilter] = useState<ObligationFilter>('all');
  const {
    data,
    error,
    isLoading: loading,
    reload: loadObligations,
  } = useServerData(
    store ? `${store.id}:${selectedMonth}` : null,
    async (signal) =>
      normalizeExpenseObligations(
        await expensesApi.getObligations(store!.id, { month: selectedMonth, grouped: true }, signal)
      ),
    { errorText: 'Xarajat majburiyatlarini yuklab bo‘lmadi' }
  );

  const [confirmPayItem, setConfirmPayItem] = useState<ExpenseObligationItem | null>(null);

  const filteredItems = useMemo(() => {
    const items = data?.items || [];
    switch (filter) {
      case 'open':
        return items.filter(
          (i) => i.status === 'pending' || i.status === 'partial' || i.status === 'overdue'
        );
      case 'overdue':
        return items.filter((i) => i.status === 'overdue');
      case 'paid':
        return items.filter((i) => i.status === 'paid');
      default:
        return items;
    }
  }, [data?.items, filter]);

  const renderItem = (item: ExpenseObligationItem) => {
    const canPayRecurring =
      item.kind === 'recurring' &&
      item.recurringId !== null &&
      item.isActive &&
      item.status !== 'inactive' &&
      item.status !== 'paid' &&
      /^\d{4}-\d{2}-\d{2}$/.test(item.dueDate);

    return (
      <div
        key={item.id}
        className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300">
            <span className="material-symbols-outlined text-[20px]">autorenew</span>
          </div>

          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                {item.title}
              </h3>
              <span
                className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${STATUS_BADGE[item.status]}`}
              >
                {item.statusLabel}
              </span>
            </div>

            <div className="text-xs text-on-surface-variant dark:text-slate-400 flex flex-wrap items-center gap-1.5">
              <span>{item.categoryName}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {item.dueDates.length > 1
                  ? `${item.dueDates.length} ta davr: ${item.dueDates[0]} dan ${item.dueDates[item.dueDates.length - 1]} gacha`
                  : `Muddat: ${item.dueDate}`}
              </span>
              {item.frequency && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getFrequencyLabelUz(item.frequency)}</span>
                </>
              )}
              {item.paymentMethod && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{getPaymentMethodLabel(item.paymentMethod)}</span>
                </>
              )}
              {item.kind === 'recurring' && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{item.autoCreate ? 'Avto' : 'Qo‘lda'}</span>
                </>
              )}
            </div>

            {item.note && (
              <p className="text-xs text-outline">{item.note}</p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
          <div className="text-left sm:text-right tabular-nums">
            <div className="text-sm font-extrabold text-on-surface dark:text-white">
              {formatSum(item.amount)} so‘m
            </div>
            {item.dueDates.length > 1 && (
              <div className="text-[11px] text-outline">
                {item.dueDates.length} × {formatSum(item.unitAmount)}
              </div>
            )}
            {item.paidAmount > 0 && item.remainingAmount > 0 && (
              <div className="text-[11px] text-amber-600 dark:text-amber-400">
                To‘landi: {formatSum(item.paidAmount)} · Qoldiq:{' '}
                {formatSum(item.remainingAmount)}
              </div>
            )}
            {item.status === 'paid' && item.paidAmount > 0 && (
              <div className="text-[11px] text-emerald-600 dark:text-emerald-400">
                To‘landi: {formatSum(item.paidAmount)}
              </div>
            )}
          </div>

          {canPayRecurring && (
            <button
              type="button"
              onClick={() => setConfirmPayItem(item)}
              className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary/90 cursor-pointer whitespace-nowrap"
            >
              To‘lash
            </button>
          )}
        </div>
      </div>
    );
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Xarajat majburiyatlari" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="event_note"
          title="Do‘kon topilmadi"
          description="Majburiyatlarni ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Xarajat majburiyatlari"
      subtitle={`${store.name} · ${formatMonthLabelUz(selectedMonth)}`}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('recurring-expenses', { storeId: store.id })}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[16px]">autorenew</span>
          <span className="hidden sm:inline">Doimiy xarajatlar</span>
        </button>
      }
    >
      <div className="space-y-5 pb-16">
        {/* Top Controls: Month Stepper & Filter Tabs */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center justify-between gap-2 bg-surface-container-lowest dark:bg-slate-900 px-3 py-2 rounded-2xl border border-surface-container/60 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
              aria-label="Oldingi oy"
              className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <div className="flex items-center gap-2 px-2">
              <span className="material-symbols-outlined text-primary text-[18px]">
                calendar_month
              </span>
              <span className="text-sm font-bold text-on-surface dark:text-white">
                {formatMonthLabelUz(selectedMonth)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
              aria-label="Keyingi oy"
              className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {FILTER_TABS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setFilter(opt.id)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  filter === opt.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={loadObligations} />}

        {loading && !data ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={3} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : data ? (
          <>
            {/* Summary Strip */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Rejalashtirilgan jami ({formatMonthLabelUz(selectedMonth)})
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.summary.plannedTotal)}{' '}
                  <span className="text-xs font-normal text-outline">so‘m</span>
                </div>
                <div className="mt-1 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                  To‘langan: {formatSum(data.summary.paidAmount)} so‘m
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Ochiq majburiyatlar ({data.summary.openCount} ta)
                </div>
                <div className="mt-2 text-xl font-extrabold text-primary tabular-nums">
                  {formatSum(data.summary.openTotal)}{' '}
                  <span className="text-xs font-normal text-outline">so‘m</span>
                </div>
                <div className="mt-1 text-[11px] text-outline tabular-nums">
                  Yaqin 7 kunda: {data.summary.soonCount} ta ({formatSum(data.summary.soonTotal)} so‘m)
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-rose-500/25">
                <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  Muddati o‘tgan ({data.summary.overdueCount} ta)
                </div>
                <div className="mt-2 text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatSum(data.summary.overdueAmount)}{' '}
                  <span className="text-xs font-normal text-outline">so‘m</span>
                </div>
                <div className="mt-1 text-[11px] text-outline tabular-nums">
                  Oldingi oylardan: {data.summary.arrearsCount} ta ({formatSum(data.summary.arrearsTotal)} so‘m)
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
              {data.payroll && (
                <PayrollObligationCard
                  payroll={data.payroll}
                  month={selectedMonth}
                  onPaid={loadObligations}
                />
              )}
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Doimiy xarajatlar
                  </h3>
                  <div className="text-base font-extrabold mt-1 tabular-nums">
                    {formatSum(data.summary.recurringPaid)} / {formatSum(data.summary.recurringPlanned)}{' '}
                    so‘m
                  </div>
                  <p className="text-[11px] text-outline">Shu oyda muddati keladigan to‘lovlar</p>
                  <p className="text-[11px] text-outline tabular-nums mt-1">
                    Faol rejalar: {data.summary.activeCount} ta · Oylik ekvivalent:{' '}
                    {formatSum(data.summary.recurringMonthlyTotal)} so‘m
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('recurring-expenses')}
                  className="h-9 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-primary cursor-pointer shrink-0"
                >
                  Rejalar
                </button>
              </section>
            </div>

            {/* Obligations List */}
            {filteredItems.length === 0 ? (
              <EmptyStateCard
                icon="event_available"
                title="Majburiyatlar topilmadi"
                description="Tanlangan oy va filtr bo‘yicha xarajat majburiyatlari mavjud emas."
                actionLabel="Doimiy xarajatlarni sozlash"
                onAction={() => navigate('recurring-expenses', { storeId: store.id })}
              />
            ) : (
              <div className="space-y-3">
                {filteredItems.map(renderItem)}
              </div>
            )}

            {/* Oldingi oylar qarzi: tanlangan oy jamilariga kirmaydi */}
            {filter !== 'paid' && data.arrears.length > 0 && (
              <section className="space-y-3">
                <h2 className="text-sm font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                  Oldingi oylardan qolgan qarzlar · {data.summary.arrearsCount} ta davr ·{' '}
                  {formatSum(data.summary.arrearsTotal)} so‘m
                </h2>
                {data.arrears.map(renderItem)}
              </section>
            )}
          </>
        ) : (
          <EmptyStateCard
            icon="event_note"
            title="Majburiyatlar yuklanmadi"
            description="Xarajat majburiyatlari ro‘yxati bo‘sh."
          />
        )}
      </div>

      {confirmPayItem && (
        <RecurringPayModal
          target={{
            recurringId: String(confirmPayItem.recurringId),
            title: confirmPayItem.title,
            amount: confirmPayItem.unitAmount,
            paymentMethod: confirmPayItem.paymentMethod,
            dueDates: confirmPayItem.dueDates,
          }}
          onClose={() => setConfirmPayItem(null)}
          onPaid={() => {
            setConfirmPayItem(null);
            loadObligations();
          }}
        />
      )}
    </AppShell>
  );
};
