import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { DailyFinanceChart } from '../components/DailyFinanceChart';
import { MissingCostNotice } from '../components/MissingCostNotice';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { ProfitBars, profitTone, signedSum } from '../components/ProfitBars';
import { groupProfitPoints } from '../utils/profitBreakdown';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { withPaymentBreakdown } from '../utils/chartHelpers';
import { percentShares } from '../utils/percentShares';

type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year';

const PERIOD_OPTIONS: Array<{ id: AnalyticsPeriod; label: string }> = [
  { id: 'today', label: 'Bugun' },
  { id: 'week', label: 'Shu hafta' },
  { id: 'month', label: 'Shu oy' },
  { id: 'year', label: 'Shu yil' },
];

export const StoreAnalyticsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId);

  const [period, setPeriod] = useState<AnalyticsPeriod>('month');
  const {
    data,
    error,
    isLoading: loading,
    reload: loadAnalytics,
  } = useServerData(
    store ? `${store.id}:${period}` : null,
    (signal) => financeAnalyticsApi.getStoreAnalytics(store!.id, { period }, signal),
    { errorText: 'Do‘kon tahlilini yuklab bo‘lmadi' }
  );
  const profitChart = groupProfitPoints(
    (data?.daily_chart ?? []).map((d) => ({ date: d.date, profit: d.product_profit }))
  );
  const dailyChart = withPaymentBreakdown(data?.daily_chart ?? []);

  if (!store) {
    return (
      <AppShell mode="stack" title="Do‘kon tahlili" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="bar_chart"
          title="Do‘kon topilmadi"
          description="Tahlilni ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const peakHours = data?.hourly_peak_hours ?? [];
  // Server 24 soatning hammasini beradi: savdo bo‘lgan eng tig‘iz soatlar ko‘rsatiladi.
  const busiestHours = [...peakHours]
    .filter((h) => h.orders_count > 0)
    .sort((a, b) => b.orders_count - a.orders_count || a.hour.localeCompare(b.hour))
    .slice(0, 8);
  const maxPeakOrders = Math.max(1, ...peakHours.map((h) => h.orders_count));

  const revSource = data?.revenue_by_source;
  const revenueSources = revSource
    ? [
        { label: 'POS Naqd', amount: revSource.pos_cash ?? 0, color: 'bg-emerald-500' },
        { label: 'POS Karta', amount: revSource.pos_card ?? 0, color: 'bg-blue-500' },
        { label: 'Online buyurtmalar', amount: revSource.online_orders ?? 0, color: 'bg-indigo-500' },
        { label: 'POS Nasiya', amount: revSource.pos_debt_nasiya ?? 0, color: 'bg-amber-500' },
        ...((revSource.pos_unallocated ?? 0) > 0
          ? [{ label: 'Taqsimlanmagan POS', amount: revSource.pos_unallocated, color: 'bg-slate-400' }]
          : []),
      ]
    : [];
  const topProducts = Array.isArray(data?.top_products) ? data.top_products : [];

  const sourceShares = percentShares(revenueSources.map((s) => s.amount));

  return (
    <AppShell
      mode="stack"
      title="Do‘kon tahlili"
      subtitle={store.name}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('profit-loss', { storeId: store.id, range: data?.period })}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors cursor-pointer inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">receipt_long</span>
          <span>P&amp;L hisobot</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Period Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPeriod(opt.id)}
                className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  period === opt.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {data?.period && (
            <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400 tabular-nums">
              {data.period.from} — {data.period.to}
            </div>
          )}
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={loadAnalytics} />}

        {loading && !data ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : data?.kpi ? (
          <>
            {/* KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                    Jami tushum
                  </span>
                  {data.kpi.revenue_growth_percent !== null && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        data.kpi.revenue_growth_percent >= 0
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {data.kpi.revenue_growth_percent >= 0 ? '+' : ''}
                      {data.kpi.revenue_growth_percent.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.kpi.total_revenue)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  so‘m. Kassa savdosi va yetkazilgan buyurtmalar, yetkazib berish pulisiz
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Mahsulotlar foydasi
                </div>
                <div className={`mt-2 text-xl font-extrabold tabular-nums ${profitTone(data.kpi.product_profit)}`}>
                  {signedSum(data.kpi.product_profit)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Tannarx va komissiya ayirilgan
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                    Sof foyda
                  </span>
                  {data.kpi.net_profit_growth_percent !== null && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md tabular-nums ${
                        data.kpi.net_profit_growth_percent >= 0
                          ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                          : 'bg-rose-500/10 text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {data.kpi.net_profit_growth_percent >= 0 ? '+' : ''}
                      {data.kpi.net_profit_growth_percent.toFixed(1)}%
                    </span>
                  )}
                </div>
                <div className={`mt-2 text-xl font-extrabold tabular-nums ${profitTone(data.kpi.net_profit)}`}>
                  {signedSum(data.kpi.net_profit)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {data.kpi.profit_data_complete
                    ? 'Xarajat va ish haqi ham ayirilgan'
                    : `${formatSum(data.kpi.uncosted_revenue)} so‘mlik tannarxsiz savdo kirmagan`}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Savdo va buyurtmalar
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {data.kpi.total_orders_and_sales_count.toLocaleString('uz-UZ')}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  O‘rtacha chek:{' '}
                  {data.kpi.average_check !== null ? formatSum(data.kpi.average_check) : '—'}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Xarajat va komissiya
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.kpi.total_expenses + data.kpi.platform_fee)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  Xarajat: {formatSum(data.kpi.total_expenses)} · Komissiya: {formatSum(data.kpi.platform_fee)}
                </div>
              </div>
            </section>

            <MissingCostNotice products={data.kpi.missing_cost_products} />

            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  {profitChart.by === 'month' ? 'Oyma-oy mahsulotlar foydasi' : 'Kunma-kun mahsulotlar foydasi'}
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('profit-loss', { storeId: store.id, range: data?.period })}
                  className="text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
                >
                  Nimadan foyda, nimadan zarar
                </button>
              </div>
              <ProfitBars points={profitChart.points} by={profitChart.by} />
            </section>

            {/* Daily Chart & Revenue Sources */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7">
                <DailyFinanceChart
                  data={dailyChart}
                  currency="so‘m"
                  title="Kunlik to‘lovlar grafigi"
                  emptyText="Ushbu davr uchun kunlik savdo yozuvlari yo‘q."
                />
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3.5">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  To‘lov manbalari bo‘yicha tushum
                </h3>
                <div className="space-y-3">
                  {revenueSources.map((src, index) => {
                    const pct = sourceShares[index];
                    return (
                      <div key={src.label} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-on-surface dark:text-slate-200">
                            {src.label}
                          </span>
                          <span className="font-bold text-on-surface dark:text-white tabular-nums">
                            {formatSum(src.amount)}{' '}
                            <span className="text-on-surface-variant dark:text-slate-400 font-medium">
                              ({pct}%)
                            </span>
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                          <div className={`h-full rounded-full ${src.color}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Top Products & Peak Hours */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Eng ko‘p sotilgan mahsulotlar
                  </h3>
                  <button
                    type="button"
                    onClick={() => navigate('product-analytics', { storeId: store.id })}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
                  >
                    Barcha mahsulotlar
                  </button>
                </div>
                {topProducts.length === 0 ? (
                  <div className="py-8 text-center text-xs text-on-surface-variant dark:text-slate-400">
                    Ushbu davrda sotilgan mahsulotlar topilmadi.
                  </div>
                ) : (
                  <div className="divide-y divide-surface-container dark:divide-slate-800">
                    {topProducts.map((prod, idx) => (
                      <div
                        key={`${prod.product_id}-${idx}`}
                        className="py-3 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-7 h-7 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-bold text-on-surface-variant dark:text-slate-300 flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                              {prod.name || `Mahsulot #${prod.product_id}`}
                            </div>
                            <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                              {formatQuantityWithUnit(prod.sold_quantity, prod.sale_unit)} sotilgan
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0 tabular-nums">
                          <div className="text-sm font-bold text-on-surface dark:text-white">
                            {formatSum(prod.total_revenue)}
                          </div>
                          <div
                            className={`text-[11px] ${
                              prod.profit === null
                                ? 'text-outline'
                                : prod.profit < 0
                                ? 'text-error font-bold'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {prod.profit === null
                              ? 'Tannarxsiz'
                              : `${prod.profit < 0 ? 'Zarar' : 'Foyda'}: ${formatSum(Math.abs(prod.profit))}`}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-3.5">
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Tig‘iz savdo soatlari
                </h3>
                {busiestHours.length === 0 ? (
                  <div className="py-8 text-center text-xs text-on-surface-variant dark:text-slate-400">
                    Soatlik savdo ma’lumoti hali shakllanmagan.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {busiestHours.map((slot) => {
                      const pct = Math.round((slot.orders_count / maxPeakOrders) * 100);
                      return (
                        <div key={slot.hour} className="space-y-1">
                          <div className="flex items-center justify-between text-xs tabular-nums">
                            <span className="font-semibold text-on-surface dark:text-white">
                              {slot.hour}
                            </span>
                            <span className="text-on-surface-variant dark:text-slate-400">
                              {slot.orders_count} ta • {formatSum(slot.revenue)}
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </>
        ) : (
          <EmptyStateCard
            icon="bar_chart"
            title="Tahlil ma’lumotlari topilmadi"
            description="Tanlangan davrda savdo operatsiyalari mavjud emas."
          />
        )}
      </div>
    </AppShell>
  );
};
