import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { expensesApi } from '../services/expensesApi';
import {
  ExpenseObligationItem,
  NormalizedExpenseObligations,
  normalizeExpenseObligations,
  ObligationStatus,
} from '../utils/reportNormalizers';

type StatusFilter = 'all' | 'pending' | 'overdue' | 'paid';

const FILTER_OPTIONS: Array<{ id: StatusFilter; label: string }> = [
  { id: 'all', label: 'Barchasi' },
  { id: 'pending', label: 'Kutilmoqda' },
  { id: 'overdue', label: 'Muddati o‘tgan' },
  { id: 'paid', label: 'To‘langan' },
];

const STATUS_BADGE: Record<ObligationStatus, string> = {
  paid: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  pending: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  partial: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  overdue: 'bg-rose-500/10 text-rose-700 dark:text-rose-400',
};

export const ExpenseObligationsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast, refreshExpenses } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [data, setData] = useState<NormalizedExpenseObligations | null>(null);
  const [loading, setLoading] = useState(true);
  const [payingId, setPayingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadObligations = useCallback(async () => {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const raw = await expensesApi.getObligations(store.id, {
        status: statusFilter === 'all' ? undefined : statusFilter,
        page: 1,
        limit: 50,
      });
      setData(normalizeExpenseObligations(raw));
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Xarajat majburiyatlarini yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [store, statusFilter]);

  useEffect(() => {
    void loadObligations();
  }, [loadObligations]);

  const handleQuickPay = async (item: ExpenseObligationItem) => {
    if (!store || !item.recurringId) return;
    setPayingId(item.id);
    try {
      await expensesApi.payRecurring(store.id, item.recurringId, {
        amount: item.remainingAmount > 0 ? item.remainingAmount : item.amount,
        payment_method: 'cash',
      });
      showToast(`"${item.title}" bo‘yicha to‘lov qayd etildi`, 'success');
      await Promise.all([loadObligations(), refreshExpenses(store.id)]);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'To‘lovni qayd etib bo‘lmadi'), 'error');
    } finally {
      setPayingId(null);
    }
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
      subtitle={`${store.name} • Rejalashtirilgan to‘lovlar`}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('recurring-expenses', { storeId: store.id })}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 cursor-pointer inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">autorenew</span>
          <span className="hidden sm:inline">Doimiy xarajatlar</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-900 border border-surface-container dark:border-slate-800 overflow-x-auto">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setStatusFilter(opt.id)}
                className={`h-8 px-3.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  statusFilter === opt.id
                    ? 'bg-primary text-on-primary'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => navigate('add-expense', { storeId: store.id })}
            className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container cursor-pointer inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">add</span>
            <span>Xarajat qo‘shish</span>
          </button>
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
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Kutilayotgan majburiyatlar
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.summary.pendingAmount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {data.summary.pendingCount} ta to‘lov
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-rose-500/25">
                <div className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  Muddati o‘tgan
                </div>
                <div className="mt-2 text-xl font-extrabold text-rose-600 dark:text-rose-400 tabular-nums">
                  {formatSum(data.summary.overdueAmount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {data.summary.overdueCount} ta kechikkan to‘lov
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-emerald-500/25">
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  To‘langan summa
                </div>
                <div className="mt-2 text-xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatSum(data.summary.paidAmount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  Jami reja: {formatSum(data.summary.totalAmount)}
                </div>
              </div>
            </section>

            {/* Obligations List */}
            {data.items.length === 0 ? (
              <EmptyStateCard
                icon="event_available"
                title="Majburiyatlar topilmadi"
                description="Tanlangan holat bo‘yicha rejalashtirilgan xarajat majburiyatlari mavjud emas."
                actionLabel="Doimiy xarajatlarni sozlash"
                onAction={() => navigate('recurring-expenses', { storeId: store.id })}
              />
            ) : (
              <div className="space-y-3">
                {data.items.map((item) => (
                  <div
                    key={item.id}
                    className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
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
                      <div className="text-xs text-on-surface-variant dark:text-slate-400 flex flex-wrap items-center gap-2">
                        <span>{item.categoryName}</span>
                        <span>•</span>
                        <span className="tabular-nums">Muddat: {item.dueDate}</span>
                        {item.frequency && (
                          <>
                            <span>•</span>
                            <span>{item.frequency}</span>
                          </>
                        )}
                      </div>
                      {item.note && (
                        <p className="text-xs text-on-surface-variant dark:text-slate-400">
                          {item.note}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                      <div className="text-left sm:text-right tabular-nums">
                        <div className="text-sm font-extrabold text-on-surface dark:text-white">
                          {formatSum(item.amount)}
                        </div>
                        {item.remainingAmount > 0 && item.remainingAmount < item.amount && (
                          <div className="text-[11px] text-amber-600 dark:text-amber-400">
                            Qoldiq: {formatSum(item.remainingAmount)}
                          </div>
                        )}
                      </div>

                      {item.status !== 'paid' && item.recurringId && (
                        <button
                          type="button"
                          disabled={payingId === item.id}
                          onClick={() => void handleQuickPay(item)}
                          className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                        >
                          {payingId === item.id ? 'To‘lanmoqda...' : 'To‘lash'}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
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
    </AppShell>
  );
};
