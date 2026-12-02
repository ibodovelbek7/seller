import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

type PeriodKey = 'today' | '7d' | '30d';

export const StoreAnalyticsScreen: React.FC = () => {
  const {
    stores,
    products,
    orders,
    expenses,
    selectedStoreId,
    selectStore,
    navigate,
  } = useApp();

  const [period, setPeriod] = useState<PeriodKey>('7d');
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const multiplier: Record<PeriodKey, number> = { today: 1, '7d': 6.4, '30d': 27.5 };
  const grossRevenue = Math.round(store.todayRevenue * multiplier[period]);
  const storeExpensesList = expenses.filter((e) => e.storeId === store.id);
  const monthlyExpenseSum =
    storeExpensesList.reduce((acc, e) => acc + e.amount, 0) || store.monthlyExpenses;
  const periodExpenses =
    period === 'today'
      ? Math.round(monthlyExpenseSum / 30)
      : period === '7d'
      ? Math.round((monthlyExpenseSum / 30) * 7)
      : monthlyExpenseSum;
  const commission = Math.round(grossRevenue * 0.08);
  const netProfit = Math.max(0, grossRevenue - periodExpenses - commission);
  const marginPct = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;

  const storeOrders = orders.filter((o) => o.storeId === store.id);
  const storeProducts = products.filter((p) => p.storeId === store.id);
  const topProducts = useMemo(
    () => [...storeProducts].sort((a, b) => b.soldCount - a.soldCount).slice(0, 4),
    [storeProducts]
  );

  const avgCheck =
    store.todayOrdersCount > 0
      ? Math.round(store.todayRevenue / store.todayOrdersCount)
      : 92000;

  const dailySeries = [
    { day: 'Du', val: 64 },
    { day: 'Se', val: 72 },
    { day: 'Ch', val: 85 },
    { day: 'Pa', val: 78 },
    { day: 'Ju', val: 96 },
    { day: 'Sh', val: 92 },
    { day: 'Ya', val: 88 },
  ];

  return (
    <AppShell
      mode="stack"
      title="Filial Analitikasi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('global-analytics')}
          className="px-3 h-9 rounded-full bg-surface-container-high dark:bg-slate-800 text-xs font-semibold text-primary flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">query_stats</span>
          <span className="hidden sm:inline">Umumiy tahlil</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Store Switcher & Period Filter */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
            {stores.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => selectStore(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 transition-colors cursor-pointer ${
                  s.id === store.id
                    ? 'bg-primary text-on-primary shadow-xs'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {s.name}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 bg-surface-container-high dark:bg-slate-800 p-1 rounded-xl">
            {([
              { id: 'today', label: 'Bugun' },
              { id: '7d', label: '7 kun' },
              { id: '30d', label: '30 kun' },
            ] as { id: PeriodKey; label: string }[]).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  period === p.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* P&L Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Yalpi tushum</span>
            <div className="text-xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
              {formatSum(grossRevenue)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-primary mt-1.5">
              <span className="material-symbols-outlined text-[14px]">trending_up</span> +18.4%
            </span>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Sof foyda (P&amp;L)</span>
            <div className="text-xl font-bold text-primary dark:text-emerald-400 mt-1 tabular-nums">
              {formatSum(netProfit)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mt-1.5 block">
              Rentabellik: {marginPct}%
            </span>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Xarajatlar va komissiya</span>
            <div className="text-xl font-bold text-error mt-1 tabular-nums">
              {formatSum(periodExpenses + commission)}{' '}
              <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-[11px] text-outline mt-1.5 block">
              Komissiya 8%: {formatSum(commission)} so‘m
            </span>
          </div>

          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">O‘rtacha chek</span>
            <div className="text-xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
              {formatSum(avgCheck)} <span className="text-xs font-normal">so‘m</span>
            </div>
            <span className="text-[11px] text-outline mt-1.5 block">
              Tayyorlash: {store.avgPrepTime} daq
            </span>
          </div>
        </div>

        {/* Chart + P&L Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Haftalik savdo grafigi
                </h3>
                <p className="text-xs text-outline">{store.name}</p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-secondary-container text-on-secondary-container text-xs font-bold">
                {Math.round(store.todayOrdersCount * multiplier[period])} ta buyurtma
              </span>
            </div>

            <div className="h-44 flex items-end justify-between gap-2 pt-2">
              {dailySeries.map((d) => (
                <div key={d.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <div className="w-full max-w-[40px] h-32 bg-surface-container-low dark:bg-slate-800 rounded-xl flex items-end p-1">
                    <div
                      className="w-full rounded-lg bg-primary transition-all"
                      style={{ height: `${d.val}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-semibold text-outline">{d.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Buyurtma sifat ko‘rsatkichlari
            </h3>
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between">
                <span className="font-medium">Muvaffaqiyatli yakunlangan</span>
                <span className="font-bold text-emerald-600 tabular-nums">94.8%</span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between">
                <span className="font-medium">Rad etilgan / Bekor qilingan</span>
                <span className="font-bold text-error tabular-nums">
                  {storeOrders.filter((o) => o.status === 'cancelled').length} ta (5.2%)
                </span>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between">
                <span className="font-medium">Mijozlar reytingi</span>
                <span className="font-bold text-amber-600 tabular-nums">
                  ★ {store.rating} ({store.reviewCount} sharh)
                </span>
              </div>
              <button
                type="button"
                onClick={() => navigate('expenses', { storeId: store.id })}
                className="w-full h-10 rounded-xl bg-secondary-container text-on-secondary-container font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">payments</span>
                <span>Xarajatlar jurnalini ochish</span>
              </button>
            </div>
          </div>
        </div>

        {/* Top Products for Store */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Eng ko‘p sotilgan mahsulotlar
            </h3>
            <button
              type="button"
              onClick={() => navigate('products', { storeId: store.id })}
              className="text-xs font-semibold text-primary cursor-pointer"
            >
              Ombor ko‘rish
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {topProducts.map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() =>
                  navigate('edit-product', { storeId: store.id, productId: p.id })
                }
                className="text-left flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-surface-container">
                    <SafeImage
                      src={p.images[0]}
                      alt={p.name.uz}
                      className="w-full h-full object-cover"
                      fallbackIcon="inventory_2"
                    />
                    <span className="absolute top-0 left-0 px-1.5 py-0.5 bg-primary text-on-primary text-[10px] font-bold rounded-br-md">
                      #{idx + 1}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                      {p.name.uz}
                    </div>
                    <div className="text-xs text-outline">
                      {p.soldCount} ta sotilgan · Qoldiq: {p.stock} {p.unit}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0 pl-2">
                  <div className="text-sm font-bold text-primary tabular-nums">
                    {formatSum(p.price)} so‘m
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </AppShell>
  );
};
