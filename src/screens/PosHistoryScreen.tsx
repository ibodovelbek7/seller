import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { formatQuantity } from '../utils/orderItems';
import {
  posApi,
  PosSalesHistoryItemDto,
  PosSalesHistoryResponseDto,
} from '../services/posApi';
import { mapPosPaymentMethodLabelUz } from '../utils/posDebtsHelpers';

type PeriodChip = 'today' | 'yesterday' | '7d' | '30d' | 'all' | 'custom';
type PaymentFilter = 'all' | 'cash' | 'card' | 'debt' | 'mixed' | 'online';
type StatusFilter = 'all' | 'completed' | 'partially_refunded' | 'refunded';

function computeDateRange(preset: PeriodChip): { from?: string; to?: string } {
  const now = new Date();
  const toIsoDate = (d: Date) => getTashkentTodayIso(d);
  if (preset === 'today') {
    const today = toIsoDate(now);
    return { from: today, to: today };
  }
  if (preset === 'yesterday') {
    const y = new Date(now.getTime() - 86400000);
    const ys = toIsoDate(y);
    return { from: ys, to: ys };
  }
  if (preset === '7d') {
    const start = new Date(now.getTime() - 6 * 86400000);
    return { from: toIsoDate(start), to: toIsoDate(now) };
  }
  if (preset === '30d') {
    const start = new Date(now.getTime() - 29 * 86400000);
    return { from: toIsoDate(start), to: toIsoDate(now) };
  }
  return {};
}

export const PosHistoryScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [period, setPeriod] = useState<PeriodChip>('today');
  const [initialDate] = useState(getTashkentTodayIso);
  const [customFrom, setCustomFrom] = useState(initialDate);
  const [customTo, setCustomTo] = useState(initialDate);
  const [paymentMethod, setPaymentMethod] = useState<PaymentFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<PosSalesHistoryResponseDto | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(t);
  }, [search]);

  const fetchHistory = useCallback(async () => {
    if (!store?.id) return;
    setLoading(true);
    setError(null);
    const range =
      period === 'custom'
        ? { from: customFrom || undefined, to: customTo || undefined }
        : computeDateRange(period);

    try {
      const res = await posApi.getSalesHistory(store.id, {
        search: debouncedSearch || undefined,
        payment_method: paymentMethod === 'all' ? undefined : paymentMethod,
        status: statusFilter === 'all' ? undefined : statusFilter,
        from: range.from,
        to: range.to,
        page,
        limit: 20,
      });
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Savdolar tarixini yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  }, [store?.id, period, customFrom, customTo, debouncedSearch, paymentMethod, statusFilter, page]);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const summary = data?.summary;
  const items: PosSalesHistoryItemDto[] = data?.items || [];
  const pagination = data?.pagination;

  const totalAmount = Number(summary?.total_amount ?? 0);
  const cashAmount = Number(summary?.cash_amount ?? 0);
  const cardAmount = Number(summary?.card_amount ?? 0);
  const debtAmount = Number(summary?.debt_amount ?? 0);
  const refundedAmount = Number(summary?.refunded_amount ?? 0);
  const netAmount = Number(summary?.net_amount ?? 0);
  const unallocatedAmount = Number(summary?.unallocated_amount ?? 0);
  const splitDenom = Math.max(1, cashAmount + cardAmount + debtAmount);
  const cashPct = Math.round((cashAmount / splitDenom) * 100);
  const cardPct = Math.round((cardAmount / splitDenom) * 100);
  const debtPct = debtAmount > 0 ? Math.max(0, 100 - cashPct - cardPct) : 0;

  const handleDownloadCsv = () => {
    if (items.length === 0) {
      showToast('Eksport qilish uchun cheklar mavjud emas', 'warning');
      return;
    }
    const headers = [
      'ID',
      'Chek raqami',
      'Sana',
      'Kassir',
      'Mijoz',
      'Tolov usuli',
      'Holat',
      'Pozitsiyalar',
      'Jami summa',
      'Naqd',
      'Karta',
      'Nasiya',
      'Qaytarilgan',
      'Sof summa',
    ];
    const rows = items.map((tx) => [
      tx.id,
      tx.receipt_number,
      tx.sold_at || tx.created_at,
      tx.cashier?.name || 'Kassir',
      tx.customer?.name || 'Zal mijozi',
      mapPosPaymentMethodLabelUz(tx.payment_method),
      tx.status,
      tx.items_count,
      tx.final_amount ?? tx.total_amount,
      tx.cash_amount,
      tx.card_amount,
      tx.debt_amount,
      tx.refunded_amount,
      tx.net_amount,
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `pos-sales-${store.id}-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Kassa savdolari CSV fayli yuklab olindi', 'file_download');
  };

  const getStatusBadge = (tx: PosSalesHistoryItemDto) => {
    if (tx.status === 'refunded') {
      return {
        label: 'To‘liq qaytarilgan',
        cls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
        icon: 'undo',
      };
    }
    if (tx.status === 'partially_refunded') {
      return {
        label: 'Qisman qaytarilgan',
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
        icon: 'undo',
      };
    }
    if (tx.payment_method === 'debt') {
      return {
        label: 'Nasiya',
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
        icon: 'pending_actions',
      };
    }
    return {
      label: 'Yakunlangan',
      cls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
      icon: 'check_circle',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Savdolar Tarixi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => navigate('pos-analytics')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">analytics</span>
            <span className="hidden sm:inline">Tahlil</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">file_download</span>
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Period Filter Chips */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'today', label: 'Bugun' },
                { id: 'yesterday', label: 'Kecha' },
                { id: '7d', label: '7 kun' },
                { id: '30d', label: '30 kun' },
                { id: 'all', label: 'Barcha davr' },
                { id: 'custom', label: 'Oraliq sana' },
              ] as { id: PeriodChip; label: string }[]
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setPeriod(p.id);
                  setPage(1);
                }}
                className={`px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  period === p.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">Dan</label>
                <input
                  type="date"
                  value={customFrom}
                  onChange={(e) => {
                    setCustomFrom(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-outline block mb-1">Gacha</label>
                <input
                  type="date"
                  value={customTo}
                  onChange={(e) => {
                    setCustomTo(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs"
                />
              </div>
            </div>
          )}
        </div>

        {/* Incomplete Payment Data Warning */}
        {summary && !summary.payment_data_complete && (
          <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">warning</span>
            <span>
              Ayrim eski savdolarda to‘lov taqsimoti to‘liq emas (Taqsimlanmagan:{' '}
              <strong>{formatSum(unallocatedAmount)} so‘m</strong>).
            </span>
          </div>
        )}

        {/* Turnover Financial Summary Card */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
              Jami savdo
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-bold tabular-nums">
              {summary?.total_sales_count ?? items.length} ta chek
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <div className="flex items-baseline gap-1.5">
              <h2 className="text-3xl font-extrabold text-on-surface dark:text-white tabular-nums">
                {formatSum(totalAmount)}
              </h2>
              <span className="text-sm font-bold text-primary">so‘m</span>
            </div>
            <div className="flex items-center gap-3 text-xs">
              {refundedAmount > 0 && (
                <span className="text-error font-bold tabular-nums">
                  Qaytarilgan: -{formatSum(refundedAmount)}
                </span>
              )}
              <span className="px-2.5 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold tabular-nums">
                Sof: {formatSum(netAmount)} so‘m
              </span>
            </div>
          </div>

          {/* Stacked Progress Bar */}
          <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 flex overflow-hidden">
            <div className="bg-primary h-full" style={{ width: `${cashPct}%` }} />
            <div className="bg-sky-500 h-full" style={{ width: `${cardPct}%` }} />
            <div className="bg-amber-400 h-full" style={{ width: `${debtPct}%` }} />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-primary text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">payments</span>
                <span>Naqd</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(cashAmount)}</div>
              <div className="text-[10px] text-outline">{cashPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-sky-600 dark:text-sky-400 text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">credit_card</span>
                <span>Karta</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(cardAmount)}</div>
              <div className="text-[10px] text-outline">{cardPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <div className="flex items-center gap-1 text-amber-600 dark:text-amber-400 text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">history_edu</span>
                <span>Nasiya</span>
              </div>
              <div className="text-sm font-extrabold mt-1 tabular-nums">{formatSum(debtAmount)}</div>
              <div className="text-[10px] text-outline">{debtPct}%</div>
            </div>
            <div className="p-3 rounded-xl bg-rose-50/60 dark:bg-rose-950/30">
              <div className="flex items-center gap-1 text-error text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">undo</span>
                <span>Qaytarilgan</span>
              </div>
              <div className="text-sm font-extrabold text-error mt-1 tabular-nums">
                {formatSum(refundedAmount)}
              </div>
              <div className="text-[10px] text-outline">
                {unallocatedAmount > 0 ? `Taqs.siz: ${formatSum(unallocatedAmount)}` : 'Sof bilan farq'}
              </div>
            </div>
          </div>
        </section>

        {/* Search + Payment & Status Filters */}
        <section className="space-y-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Chek raqami, kassir yoki mijoz bo‘yicha qidiruv..."
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 justify-between">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'Barcha usullar' },
                  { id: 'cash', label: 'Naqd' },
                  { id: 'card', label: 'Karta' },
                  { id: 'mixed', label: 'Aralash' },
                  { id: 'debt', label: 'Nasiya' },
                  { id: 'online', label: 'Onlayn' },
                ] as { id: PaymentFilter; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(t.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    paymentMethod === t.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value as StatusFilter);
                setPage(1);
              }}
              aria-label="Chek holati"
              className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold cursor-pointer"
            >
              <option value="all">Holat: Barchasi</option>
              <option value="completed">Yakunlangan</option>
              <option value="partially_refunded">Qisman qaytarilgan</option>
              <option value="refunded">To‘liq qaytarilgan</option>
            </select>
          </div>
        </section>

        {/* Transaction Feed */}
        {loading ? (
          <ListRowSkeleton rows={5} />
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
            <p className="text-xs font-semibold text-error">{error}</p>
            <button
              type="button"
              onClick={() => void fetchHistory()}
              className="h-9 px-4 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
            >
              Qayta urinish
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center space-y-2">
            <span className="material-symbols-outlined text-[36px] text-outline">receipt_long</span>
            <h3 className="text-sm font-bold">Cheklar topilmadi</h3>
            <p className="text-xs text-outline">Tanlangan filtr bo‘yicha savdo operatsiyalari yo‘q.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {items.map((tx) => {
              const badge = getStatusBadge(tx);
              const isRefund = tx.status === 'refunded' || tx.status === 'partially_refunded';

              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() =>
                    navigate('pos-transaction-detail', { posTransactionId: String(tx.id) })
                  }
                  className="text-left rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 p-4 space-y-2.5 shadow-xs transition-all cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`text-sm font-extrabold font-mono ${
                            isRefund ? 'text-error' : 'text-on-surface dark:text-white'
                          }`}
                        >
                          {tx.receipt_number}
                        </span>
                        <span className="text-xs text-outline">
                          {formatDateTime(tx.sold_at || tx.created_at)}
                        </span>
                      </div>
                      <div className="text-[11px] text-outline mt-0.5">
                        Kassir: {tx.cashier?.name || 'Kassir'} ·{' '}
                        {tx.customer?.name || 'Zal mijozi'}
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${badge.cls}`}
                    >
                      <span className="material-symbols-outlined text-[13px]">{badge.icon}</span>
                      {badge.label}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 text-xs space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{formatQuantity(tx.items_count)} dona tovar</span>
                      <span className="font-bold text-on-surface dark:text-white">
                        {mapPosPaymentMethodLabelUz(tx.payment_method)}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-outline tabular-nums">
                      {tx.cash_amount > 0 && <span>Naqd: {formatSum(tx.cash_amount)}</span>}
                      {tx.card_amount > 0 && <span>Karta: {formatSum(tx.card_amount)}</span>}
                      {tx.debt_amount > 0 && (
                        <span className="text-amber-700 dark:text-amber-300 font-semibold">
                          Nasiya: {formatSum(tx.debt_amount)}
                        </span>
                      )}
                      {tx.refunded_amount > 0 && (
                        <span className="text-error font-semibold">
                          Qaytarilgan: -{formatSum(tx.refunded_amount)}
                        </span>
                      )}
                    </div>
                    {tx.totals_reconciliation_required && (
                      <div className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold">
                        ⚠ Jami summa qayta solishtirish talab qiladi
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-[11px] text-primary font-semibold inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">visibility</span>
                      <span>Tafsilot va Vozvrat</span>
                    </span>
                    <div className="text-right">
                      <div className="text-base font-extrabold tabular-nums">
                        {formatSum(tx.final_amount ?? tx.total_amount)}{' '}
                        <span className="text-xs font-semibold text-primary">so‘m</span>
                      </div>
                      {tx.refunded_amount > 0 && (
                        <div className="text-[10px] text-outline tabular-nums">
                          Sof: {formatSum(tx.net_amount)} so‘m
                        </div>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {pagination && pagination.total_pages > 1 && (
          <div className="flex items-center justify-between gap-3 pt-1">
            <span className="text-xs text-outline tabular-nums">
              Sahifa {pagination.current_page} / {pagination.total_pages} ({pagination.total_items} ta)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagination.current_page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Oldingi
              </button>
              <button
                type="button"
                disabled={!pagination.has_next}
                onClick={() => setPage((p) => p + 1)}
                className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                Keyingi
              </button>
            </div>
          </div>
        )}

        {/* Z-Report Shortcut Button */}
        <button
          type="button"
          onClick={() => navigate('pos-shift')}
          className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">assignment_turned_in</span>
          <span>Smena va Z-Hisobotga o‘tish</span>
        </button>
      </div>
    </AppShell>
  );
};
