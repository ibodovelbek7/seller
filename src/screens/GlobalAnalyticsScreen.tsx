import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

type PeriodKey = 'today' | '7d' | '30d' | 'year';

export const GlobalAnalyticsScreen: React.FC = () => {
  const { stores, products, orders, expenses, nasiyaRecords, navigate } = useApp();
  const [period, setPeriod] = useState<PeriodKey>('7d');

  const multiplier: Record<PeriodKey, number> = {
    today: 1,
    '7d': 6.6,
    '30d': 28.4,
    year: 332,
  };

  const periodLabels: Record<PeriodKey, string> = {
    today: 'Bugun',
    '7d': '7 kun',
    '30d': '30 kun',
    year: 'Yil',
  };

  const totalDailyRevenue = stores.reduce((acc, s) => acc + s.todayRevenue, 0);
  const totalRevenue = Math.round(totalDailyRevenue * multiplier[period]);
  const totalOrdersCount = Math.round(
    stores.reduce((acc, s) => acc + s.todayOrdersCount, 0) * multiplier[period]
  );
  const totalMonthlyExpenses = expenses.reduce((acc, e) => acc + e.amount, 0);
  const scaledExpenses =
    period === 'today'
      ? Math.round(totalMonthlyExpenses / 30)
      : period === '7d'
      ? Math.round((totalMonthlyExpenses / 30) * 7)
      : period === '30d'
      ? totalMonthlyExpenses
      : totalMonthlyExpenses * 12;

  const platformFees = Math.round(totalRevenue * 0.08);
  const netProfit = Math.max(0, totalRevenue - scaledExpenses - platformFees);
  const avgCheck = totalOrdersCount > 0 ? Math.round(totalRevenue / totalOrdersCount) : 95000;

  const activeNasiya = nasiyaRecords
    .filter((n) => n.status !== 'closed')
    .reduce((acc, n) => acc + Math.max(0, n.totalDebt - n.paidAmount), 0);

  const chartBars = useMemo(() => {
    const labels =
      period === 'today'
        ? ['09:00', '11:00', '13:00', '15:00', '17:00', '19:00', '21:00']
        : period === '7d'
        ? ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
        : period === '30d'
        ? ['1-haf', '2-haf', '3-haf', '4-haf']
        : ['Yan', 'Mar', 'May', 'Iyu', 'Sen', 'Okt'];
    const weights =
      period === 'today'
        ? [0.42, 0.65, 0.96, 0.82, 0.74, 0.91, 0.68]
        : period === '7d'
        ? [0.68, 0.76, 0.84, 0.79, 0.98, 0.94, 0.86]
        : period === '30d'
        ? [0.74, 0.82, 0.91, 1.0]
        : [0.58, 0.66, 0.74, 0.85, 0.92, 1.0];

    return labels.map((label, idx) => ({
      label,
      pct: Math.round(weights[idx] * 100),
      amount: Math.round((totalRevenue / labels.length) * (0.7 + weights[idx] * 0.5)),
    }));
  }, [period, totalRevenue]);

  const topCategories = useMemo(() => {
    const map = new Map<string, number>();
    products.forEach((p) => {
      map.set(p.category, (map.get(p.category) || 0) + p.soldCount * p.price);
    });
    const list = Array.from(map.entries())
      .map(([name, val]) => ({ name, val }))
      .sort((a, b) => b.val - a.val)
      .slice(0, 4);
    const total = list.reduce((a, b) => a + b.val, 0) || 1;
    return list.map((item) => ({
      ...item,
      share: Math.round((item.val / total) * 100),
    }));
  }, [products]);

  return (
    <AppShell
      mode="stack"
      title="Umumiy Biznes Tahlili"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {stores.length} ta filial
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Top Hero + Period Switcher */}
        <div className="rounded-2xl bg-gradient-to-br from-primary via-primary-container to-secondary text-on-primary p-5 shadow-md space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-on-primary/80">
                Barcha do‘konlar konsolidatsiyalangan hisoboti
              </span>
              <h2 className="text-2xl lg:text-3xl font-bold mt-1 tabular-nums">
                {formatSum(totalRevenue)} <span className="text-base font-medium">so‘m</span>
              </h2>
            </div>

            <div className="flex items-center gap-1 bg-black/20 p-1 rounded-xl backdrop-blur-sm">
              {(['today', '7d', '30d', 'year'] as PeriodKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setPeriod(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    period === key
                      ? 'bg-surface-container-lowest text-primary shadow-xs'
                      : 'text-on-primary hover:bg-white/15'
                  }`}
                >
                  {periodLabels[key]}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <div className="p-3 rounded-xl bg-white/12 backdrop-blur-xs">
              <div className="text-[11px] text-on-primary/75">Sof foyda (taxminiy)</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatSum(netProfit)} so‘m
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/12 backdrop-blur-xs">
              <div className="text-[11px] text-on-primary/75">Buyurtmalar soni</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatSum(totalOrdersCount)} ta
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/12 backdrop-blur-xs">
              <div className="text-[11px] text-on-primary/75">O‘rtacha chek</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatSum(avgCheck)} so‘m
              </div>
            </div>
            <div className="p-3 rounded-xl bg-white/12 backdrop-blur-xs">
              <div className="text-[11px] text-on-primary/75">Umumiy nasiya</div>
              <div className="text-base font-bold mt-0.5 tabular-nums">
                {formatSum(activeNasiya)} so‘m
              </div>
            </div>
          </div>
        </div>

        {/* Revenue Trend Chart + Category Share */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Tushumlar dinamikasi
                </h3>
                <p className="text-xs text-outline">Barcha filiallar bo‘yicha taqqoslama</p>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold">
                <span className="material-symbols-outlined text-[15px]">trending_up</span>
                +16.8%
              </span>
            </div>

            <div className="h-52 flex items-end justify-between gap-2.5 pt-4 px-1">
              {chartBars.map((bar) => (
                <div key={bar.label} className="flex-1 flex flex-col items-center gap-2 h-full justify-end group">
                  <div className="text-[10px] font-bold text-outline opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                    {(bar.amount / 1000000).toFixed(1)}M
                  </div>
                  <div className="w-full max-w-[44px] h-36 bg-surface-container-low dark:bg-slate-800 rounded-xl flex items-end overflow-hidden p-1">
                    <div
                      className="w-full rounded-lg bg-gradient-to-t from-primary to-primary-container transition-all duration-300"
                      style={{ height: `${bar.pct}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-300">
                    {bar.label}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Kategoriyalar ulushi
              </h3>
              <span className="text-xs text-outline">{orders.length} ta oxirgi chek</span>
            </div>

            <div className="space-y-3.5">
              {topCategories.map((cat, idx) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-on-surface dark:text-slate-200 truncate">
                      {cat.name}
                    </span>
                    <span className="font-bold text-primary tabular-nums">{cat.share}%</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        idx === 0
                          ? 'bg-primary'
                          : idx === 1
                          ? 'bg-tertiary'
                          : idx === 2
                          ? 'bg-secondary'
                          : 'bg-amber-500'
                      }`}
                      style={{ width: `${cat.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between text-xs">
              <span className="text-on-surface-variant dark:text-slate-300">
                Eng faol savdo soatlari:
              </span>
              <span className="font-bold text-primary">12:00 – 15:00 &amp; 18:30 – 21:30</span>
            </div>
          </div>
        </div>

        {/* Store Comparison Leaderboard */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Filiallar reytingi va solishtirma tahlili
              </h3>
              <p className="text-xs text-outline">
                Batafsil filial analitikasini ochish uchun do‘kon ustiga bosing
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {[...stores]
              .sort((a, b) => b.todayRevenue - a.todayRevenue)
              .map((st, idx) => {
                const stRevenue = Math.round(st.todayRevenue * multiplier[period]);
                const share =
                  totalDailyRevenue > 0
                    ? Math.round((st.todayRevenue / totalDailyRevenue) * 100)
                    : 33;
                return (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => navigate('store-analytics', { storeId: st.id })}
                    className="text-left p-4 rounded-2xl bg-surface-container-low dark:bg-slate-800/80 hover:bg-surface-container dark:hover:bg-slate-800 transition-colors border border-surface-container dark:border-slate-700 space-y-3 cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                            idx === 0
                              ? 'bg-secondary-fixed text-on-secondary-fixed'
                              : 'bg-surface-container-highest dark:bg-slate-700 text-on-surface dark:text-white'
                          }`}
                        >
                          #{idx + 1}
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                            {st.name}
                          </h4>
                          <p className="text-[11px] text-outline truncate">{st.branchId}</p>
                        </div>
                      </div>
                      <span className="material-symbols-outlined text-[18px] text-outline shrink-0">
                        chevron_right
                      </span>
                    </div>

                    <div>
                      <div className="text-lg font-bold text-primary dark:text-emerald-400 tabular-nums">
                        {formatSum(stRevenue)} so‘m
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-on-surface-variant dark:text-slate-400 mt-1">
                        <span>Umumiy ulush: {share}%</span>
                        <span>★ {st.rating} ({st.reviewCount})</span>
                      </div>
                    </div>

                    <div className="w-full h-1.5 rounded-full bg-surface-container-highest dark:bg-slate-700 overflow-hidden">
                      <div className="h-full bg-primary rounded-full" style={{ width: `${share}%` }} />
                    </div>
                  </button>
                );
              })}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
