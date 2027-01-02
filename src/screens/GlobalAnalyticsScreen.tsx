import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { profitTone, signedSum } from '../components/ProfitBars';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { formatPeriodRange, multiStorePeriodKpi } from '../utils/analyticsPeriod';

type GlobalPeriod = 'today' | 'week' | 'month' | 'year';

const PERIODS: Array<{ id: GlobalPeriod; label: string }> = [
  { id: 'today', label: 'Bugun' },
  { id: 'week', label: 'Shu hafta' },
  { id: 'month', label: 'Shu oy' },
  { id: 'year', label: 'Shu yil' },
];

export const GlobalAnalyticsScreen: React.FC = () => {
  const { navigate } = useApp();
  const [period, setPeriod] = useState<GlobalPeriod>('month');
  const {
    data,
    error,
    isLoading: loading,
    reload: loadData,
  } = useServerData(
    period,
    (signal) => financeAnalyticsApi.getMultiStoreAnalytics({ period }, signal),
    { errorText: 'Umumiy biznes tahlilini yuklab bo‘lmadi' }
  );

  const rankedStores = [...(data?.stores_comparison ?? [])].sort((a, b) => b.revenue - a.revenue);
  const bounds = data ? multiStorePeriodKpi(data).period : null;
  const maxRevenue = Math.max(1, ...rankedStores.map((s) => s.revenue));

  return (
    <AppShell
      mode="stack"
      title="Umumiy biznes tahlili"
      subtitle="Barcha filiallar bo‘yicha ko‘rsatkichlar"
      activeTab="dashboard"
    >
      <div className="space-y-5">
        {/* Period Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`h-8 px-3.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  period === p.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface dark:hover:text-white'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => loadData()}
            className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold text-on-surface dark:text-white inline-flex items-center gap-1.5 cursor-pointer hover:bg-surface-container"
          >
            <span className="material-symbols-outlined text-[16px]">refresh</span>
            <span>Yangilash</span>
          </button>
        </div>

        {bounds && (
          <p className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
            {formatPeriodRange(bounds.from, bounds.to)}
          </p>
        )}

        {error && <ErrorRetryBanner message={error} onRetry={loadData} />}

        {loading && !data ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={4} />
          </div>
        ) : data?.overall_kpi ? (
          <>
            {/* Overall KPI Strip */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Jami tushum
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.overall_kpi.total_revenue ?? 0)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {data.overall_kpi.total_stores ?? 0} ta do‘kon • so‘m
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Umumiy sof foyda
                </div>
                <div
                  className={`mt-2 text-xl font-extrabold tabular-nums ${profitTone(data.overall_kpi.total_net_profit)}`}
                >
                  {signedSum(data.overall_kpi.total_net_profit)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Mahsulotlardan {signedSum(data.overall_kpi.total_product_profit)}
                  {data.overall_kpi.profit_data_complete
                    ? ''
                    : `. ${formatSum(data.overall_kpi.uncosted_revenue)} so‘mlik tannarxsiz savdo kirmagan`}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Jami xarajatlar
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(data.overall_kpi.total_expenses ?? 0)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Barcha do‘konlar sarfi
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                  Tranzaksiyalar soni
                </div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                  {(data.overall_kpi.total_transactions ?? 0).toLocaleString('uz-UZ')}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  POS + Online buyurtmalar
                </div>
              </div>
            </section>

            {/* Branch Comparison */}
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Filiallar reytingi va taqqoslash
                  </h3>
                  <p className="text-xs text-on-surface-variant dark:text-slate-400">
                    Batafsil ko‘rish uchun filialni tanlang
                  </p>
                </div>
              </div>

              {rankedStores.length === 0 ? (
                <EmptyStateCard
                  icon="storefront"
                  title="Filiallar bo‘yicha ma’lumot yo‘q"
                  description="Tanlangan davrda do‘konlar bo‘yicha tranzaksiyalar qayd etilmagan."
                />
              ) : (
                <div className="space-y-3">
                  {rankedStores.map((branch, idx) => {
                    const widthPct = Math.max(4, Math.round((branch.revenue / maxRevenue) * 100));
                    return (
                      <div
                        key={branch.store_id}
                        className="p-4 rounded-2xl bg-surface-container-low/70 dark:bg-slate-800/60 border border-surface-container/60 dark:border-slate-800 hover:border-primary/40 transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-8 h-8 rounded-xl bg-primary/10 text-primary text-xs font-extrabold flex items-center justify-center shrink-0 tabular-nums">
                              #{idx + 1}
                            </span>
                            <div className="min-w-0">
                              <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                                {branch.store_name}
                              </div>
                              <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                                {branch.transactions_count} ta savdo • Xarajat: {formatSum(branch.expenses)} • Mahsulotlar
                                foydasi: {signedSum(branch.product_profit)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between sm:justify-end gap-4">
                            <div className="text-right tabular-nums">
                              <div className="text-sm font-extrabold text-on-surface dark:text-white">
                                {formatSum(branch.revenue)}
                              </div>
                              <div className="flex items-center justify-end gap-2 text-[11px]">
                                {branch.revenue_share_percent !== null && (
                                  <span className="text-on-surface-variant dark:text-slate-400">
                                    Ulush: {branch.revenue_share_percent.toFixed(1)}%
                                  </span>
                                )}
                                {branch.growth_percent !== null && (
                                  <span
                                    className={`font-bold ${
                                      branch.growth_percent >= 0
                                        ? 'text-emerald-600 dark:text-emerald-400'
                                        : 'text-rose-600 dark:text-rose-400'
                                    }`}
                                  >
                                    {branch.growth_percent >= 0 ? '+' : ''}
                                    {branch.growth_percent.toFixed(1)}%
                                  </span>
                                )}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navigate('store-analytics', { storeId: String(branch.store_id) })
                              }
                              className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-white hover:border-primary/50 cursor-pointer shrink-0"
                            >
                              Tahlil
                            </button>
                          </div>
                        </div>

                        <div className="mt-3 h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500 transition-all"
                            style={{ width: `${widthPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        ) : (
          <EmptyStateCard
            icon="analytics"
            title="Umumiy tahlil mavjud emas"
            description="Do‘konlaringiz bo‘yicha ma’lumotlar hali shakllanmagan."
          />
        )}
      </div>
    </AppShell>
  );
};
