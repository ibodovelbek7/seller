import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { Pager } from '../components/Pager';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { getTashkentTodayIso, UZ_MONTH_NAMES } from '../utils/expenseMeta';
import { formatRate } from '../utils/orderPayment';
import { payoutMethodLabel, payoutStatusLabel } from '../utils/settlementLabels';
import { periodLabel as labelOf, shiftPeriod } from '../utils/settlementPeriod';

const HISTORY_LIMIT = 10;

const MONTH_STATUS_META: Record<
  string,
  { label: string; className: string }
> = {
  fully_paid: {
    label: 'To‘liq to‘langan',
    className: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400',
  },
  partially_paid: {
    label: 'Qisman to‘langan',
    className: 'bg-amber-500/10 text-amber-700 dark:text-amber-400',
  },
  pending: {
    label: 'Kutilmoqda',
    className: 'bg-blue-500/10 text-blue-700 dark:text-blue-400',
  },
  no_orders: {
    label: 'Buyurtma yo‘q',
    className: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-400',
  },
};

export const SettlementsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, settlementPeriod, setSettlementPeriod } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const today = getTashkentTodayIso();
  const [currentYear, currentMonth] = today.split('-').map(Number);
  // "Barcha davr" faqat kutilayotganlar ro‘yxatida bor: bu yerda joriy yil ko‘rsatiladi.
  const year = settlementPeriod.year === 'all' ? currentYear : settlementPeriod.year;
  const month = settlementPeriod.year === 'all' ? 'all' : settlementPeriod.month;

  const periodKey = `${storeId}|${year}|${month}`;
  const dashboardState = useServerData(
    storeId ? periodKey : null,
    (signal) => financeAnalyticsApi.getSettlements(storeId!, year, month, signal),
    { errorText: 'Hisob-kitob ma’lumotlarini yuklab bo‘lmadi' }
  );
  const [historyPage, setHistoryPage] = useState({ scope: periodKey, page: 1 });
  const page = historyPage.scope === periodKey ? historyPage.page : 1;
  const historyState = useServerData(
    storeId ? `${periodKey}|${page}` : null,
    (signal) =>
      financeAnalyticsApi.getSettlementsHistory(storeId!, { year, month, page, limit: HISTORY_LIMIT }, signal),
    { errorText: 'O‘tkazmalar tarixini yuklab bo‘lmadi', scope: periodKey }
  );

  if (!store) {
    return (
      <AppShell mode="stack" title="Hisob-kitoblar" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="account_balance_wallet"
          title="Do‘kon topilmadi"
          description="Hisob-kitoblarni ko‘rish uchun do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const periodLabel = labelOf({ year, month });
  const setMonth = (next: number | 'all') => setSettlementPeriod({ year, month: next });
  const handlePrev = () => setSettlementPeriod(shiftPeriod({ year, month }, -1, today));
  const handleNext = () => setSettlementPeriod(shiftPeriod({ year, month }, 1, today));

  const dashboard = dashboardState.data;
  const payouts = historyState.data?.items ?? [];
  const historyPages = historyState.data?.pagination;
  const allPending = dashboard?.all_periods_pending;
  const unrecorded = dashboard?.unreconciled_completed_order_ids?.length ?? 0;

  const openAllPending = () => {
    setSettlementPeriod({ year: 'all', month: 'all' });
    navigate('unsettled-orders', { storeId: store.id });
  };

  return (
    <AppShell
      mode="stack"
      title="Hisob-kitoblar"
      subtitle={`${store.name} • ${periodLabel}`}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('unsettled-orders', { storeId: store.id })}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">pending_actions</span>
          <span>Kutilayotganlar</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Dynamic Year/Month Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3 border border-surface-container/80 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrev}
              className="w-9 h-9 rounded-xl hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
              aria-label="Oldingi davr"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_left</span>
            </button>
            <span className="px-3 text-sm font-bold text-on-surface dark:text-white tabular-nums min-w-[148px] text-center">
              {periodLabel}
            </span>
            <button
              type="button"
              onClick={handleNext}
              className="w-9 h-9 rounded-xl hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
              aria-label="Keyingi davr"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMonth(year === currentYear ? currentMonth : 12)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                month !== 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Oylik
            </button>
            <button
              type="button"
              onClick={() => setMonth('all')}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                month === 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Yillik ({year})
            </button>
          </div>
        </div>

        {dashboardState.error && (
          <ErrorRetryBanner message={dashboardState.error} onRetry={dashboardState.reload} />
        )}

        {dashboardState.isLoading && !dashboard ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={3} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : dashboard?.summary ? (
          <>
            {/* Ikki xil sana aralashmasin: buyurtma yetkazilgan kun va pul o‘tkazilgan kun */}
            {dashboard.transferred && (
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-emerald-500/25">
                <h3 className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {periodLabel}: hisobingizga o‘tkazilgan pul
                </h3>
                <div className="mt-2 text-2xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatSum(dashboard.transferred.amount)} <span className="text-sm font-semibold">so‘m</span>
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {dashboard.transferred.payouts_count} ta o‘tkazma • {dashboard.transferred.orders_count} ta buyurtma uchun.
                  Pul o‘tkazilgan sana bo‘yicha, oldingi oylarning buyurtmalari ham kirishi mumkin.
                </div>
              </section>
            )}

            <h3 className="text-xs font-bold text-on-surface-variant dark:text-slate-300">
              {periodLabel} ichida yetkazilgan buyurtmalar
            </h3>
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Shu buyurtmalar summasi
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(dashboard.summary.total_orders_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  so‘m, yetkazib berishsiz • {dashboard.summary.paid_orders_count + dashboard.summary.unsettled_orders_count} ta buyurtma
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-emerald-500/25">
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Shu buyurtmalardan to‘langani
                </div>
                <div className="mt-2 text-xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {formatSum(dashboard.summary.total_paid_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {dashboard.summary.paid_orders_count} ta yopilgan buyurtma, puli qachon o‘tkazilganidan qat’i nazar
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-amber-500/30">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-amber-700 dark:text-amber-400">
                    Shu buyurtmalardan kutilayotgani
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('unsettled-orders', { storeId: store.id })}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Ro‘yxat
                  </button>
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(dashboard.summary.total_pending_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {dashboard.summary.unsettled_orders_count} ta buyurtma
                </div>
              </div>
            </section>

            {allPending && allPending.total_pending_amount > dashboard.summary.total_pending_amount && (
              <button
                type="button"
                onClick={openAllPending}
                className="w-full p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 text-xs text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <span>
                  Barcha davrlar bo‘yicha kutilayotgan: <b>{formatSum(allPending.total_pending_amount)} so‘m</b> (
                  {allPending.orders_count} ta buyurtma)
                </span>
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            )}

            {unrecorded > 0 && (
              <p className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-on-surface-variant dark:text-slate-300">
                Bu davrda {unrecorded} ta yetkazilgan buyurtma platforma hisobiga yozilmagan va yuqoridagi summalarga
                kirmagan. Sababini OlibKel ma’muriyatidan so‘rang.
              </p>
            )}

            {/* Monthly Breakdown */}
            {(dashboard.monthly_breakdown ?? []).length > 0 && (
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Oylar bo‘yicha taqsimot ({year})
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  «Buyurtmalardan» shu oyda yetkazilgan buyurtmalarning to‘langan puli, «O‘tkazildi» shu oyda
                  hisobingizga kelgan pul.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {(dashboard.monthly_breakdown ?? []).map((m) => {
                    const meta = MONTH_STATUS_META[m.status] || MONTH_STATUS_META.pending;
                    return (
                      <button
                        key={`${m.year}-${m.month}`}
                        type="button"
                        onClick={() => setMonth(m.month)}
                        className={`p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                          month === m.month
                            ? 'border-primary bg-primary/5'
                            : 'border-surface-container dark:border-slate-800 bg-surface-container-low/50 dark:bg-slate-800/40 hover:border-primary/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-on-surface dark:text-white">
                            {m.month_name || UZ_MONTH_NAMES[m.month - 1]}
                          </span>
                          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${meta.className}`}>
                            {meta.label}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between text-xs tabular-nums">
                          <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                            Buyurtmalardan: {formatSum(m.paid_amount)}
                          </span>
                          {m.pending_amount > 0 && (
                            <span className="text-amber-600 dark:text-amber-400 font-semibold">
                              Qoldiq: {formatSum(m.pending_amount)}
                            </span>
                          )}
                        </div>
                        {m.transferred_amount !== undefined && (
                          <div className="mt-1 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                            O‘tkazildi: <b className="text-on-surface dark:text-white">{formatSum(m.transferred_amount)}</b>
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Payout History */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    O‘tkazmalar tarixi
                  </h3>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400">
                    Pul o‘tkazilgan sana bo‘yicha
                  </p>
                </div>
                <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {historyPages ? `${historyPages.total_items} ta` : ''}
                </span>
              </div>

              {historyState.error ? (
                <ErrorRetryBanner message={historyState.error} onRetry={historyState.reload} />
              ) : !historyState.data ? (
                <ListRowSkeleton rows={3} />
              ) : payouts.length === 0 ? (
                <EmptyStateCard
                  icon="receipt_long"
                  title="To‘lov o‘tkazmalari topilmadi"
                  description="Tanlangan davrda platforma tomonidan amalga oshirilgan o‘tkazmalar yo‘q."
                />
              ) : (
                <div className="divide-y divide-surface-container dark:divide-slate-800">
                  {payouts.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        navigate('settlement-detail', {
                          storeId: store.id,
                          settlementId: String(item.id),
                        })
                      }
                      className="w-full py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-left hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 px-2 rounded-xl transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-on-surface dark:text-white">
                            {item.payout_number}
                          </span>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                            {payoutStatusLabel(item.status)}
                          </span>
                        </div>
                        <div className="mt-0.5 text-xs text-on-surface-variant dark:text-slate-400">
                          {item.period_label ? `${item.period_label} • ` : ''}
                          {item.orders_count} ta buyurtma • {payoutMethodLabel(item.payment_method)}
                          {item.bank_card_masked ? ` (${item.bank_card_masked})` : ''}
                        </div>
                      </div>
                      <div className="text-left sm:text-right shrink-0 tabular-nums">
                        <div className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400">
                          {formatSum(item.net_paid_amount)}
                        </div>
                        <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                          Platforma haqi: {formatSum(item.platform_fee)}
                          {formatRate(item.platform_fee_percent) && ` (${formatRate(item.platform_fee_percent)})`} • {formatDateTime(item.paid_at)}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
              <Pager
                info={historyPages}
                disabled={historyState.isLoading}
                onPage={(next) => setHistoryPage({ scope: periodKey, page: next })}
              />
            </section>
          </>
        ) : dashboardState.error ? null : (
          <EmptyStateCard
            icon="account_balance_wallet"
            title="Hisob-kitob ma’lumoti mavjud emas"
            description="Tanlangan davrda platforma buyurtmalari topilmadi."
          />
        )}
      </div>
    </AppShell>
  );
};
