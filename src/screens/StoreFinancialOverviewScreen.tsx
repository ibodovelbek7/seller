import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

type FinancePeriod = 'today' | '7days' | 'current-month' | 'year';

export const StoreFinancialOverviewScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenses,
    settlements,
    nasiyaRecords,
    posTransactions,
    smsBillingSettings,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [period, setPeriod] = useState<FinancePeriod>('current-month');

  const multiplier: Record<FinancePeriod, number> = {
    today: 0.05,
    '7days': 0.25,
    'current-month': 1,
    year: 11.4,
  };

  const storePosTotal = useMemo(
    () =>
      posTransactions
        .filter((t) => t.storeId === store.id)
        .reduce((acc, t) => acc + t.totalAmount, 0),
    [posTransactions, store.id]
  );

  const storeExpensesTotal = useMemo(
    () =>
      expenses
        .filter((e) => e.storeId === store.id)
        .reduce((acc, e) => acc + e.amount, 0),
    [expenses, store.id]
  );

  const storeNasiyaCount = useMemo(
    () =>
      nasiyaRecords.filter((n) => n.storeId === store.id && n.status !== 'closed').length,
    [nasiyaRecords, store.id]
  );

  const storePaidPayout = useMemo(
    () =>
      settlements
        .filter((s) => s.storeId === store.id && s.status === 'paid')
        .reduce((acc, s) => acc + s.netAmount, 0),
    [settlements, store.id]
  );

  const m = multiplier[period];
  const onlineRevenue = Math.round((21700000 + store.todayRevenue * 3) * m);
  const posRevenue = Math.round((34800000 + storePosTotal) * m);
  const totalRevenue = onlineRevenue + posRevenue;
  const totalExpenses = Math.round((store.monthlyExpenses + storeExpensesTotal) * m);
  const netProfit = Math.max(0, totalRevenue - totalExpenses - Math.round(onlineRevenue * 0.1));
  const marginPct = totalRevenue > 0 ? ((netProfit / totalRevenue) * 100).toFixed(1) : '0.0';
  const posSharePct = totalRevenue > 0 ? Math.round((posRevenue / totalRevenue) * 1000) / 10 : 61.6;
  const onlineSharePct = Math.round((100 - posSharePct) * 10) / 10;

  const cashSafe = 1840000 + storePosTotal;
  const bankBalance = 15420000;
  const pendingSettlement = store.pendingSettlement;
  const totalLiquid = cashSafe + bankBalance + pendingSettlement;

  const chartMonths = [
    { label: 'Sen', revH: 60, expH: 38, active: false },
    { label: 'Okt', revH: 68, expH: 42, active: false },
    { label: 'Noy', revH: 74, expH: 44, active: false },
    { label: 'Dek', revH: 85, expH: 52, active: false },
    { label: 'Yan', revH: 78, expH: 40, active: false },
    { label: 'Fev', revH: 98, expH: 32, active: true },
  ];

  const handleExport = (format: 'Excel (.csv)' | 'PDF Auditi') => {
    const content = [
      `DO'KON UMUMIY MOLIYASI: ${store.name}`,
      `Jami tushum: ${formatSum(totalRevenue)} so'm`,
      `POS chakana savdo: ${formatSum(posRevenue)} so'm (${posSharePct}%)`,
      `OlibKel onlayn: ${formatSum(onlineRevenue)} so'm (${onlineSharePct}%)`,
      `Jami xarajatlar: ${formatSum(totalExpenses)} so'm`,
      `Sof foyda (Net Profit): ${formatSum(netProfit)} so'm (${marginPct}% marja)`,
      `Jami likvid mablag': ${formatSum(totalLiquid)} so'm`,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moliya-hisobot-${store.slug}.${format.includes('Excel') ? 'csv' : 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`${format} muvaffaqiyatli tayyorlandi`, 'download');
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘kon Umumiy Moliyasi"
      headerBadge={
        <div className="flex items-center gap-1.5 bg-surface-container-high dark:bg-slate-800 px-2.5 py-1 rounded-full">
          <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
          <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-300">
            Jonli rejim
          </span>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-10 max-w-4xl mx-auto">
        {/* Header Executive Summary & Period Selector */}
        <section className="flex flex-col gap-3">
          <div>
            <span className="text-[11px] text-secondary uppercase font-bold tracking-wider">
              Moliyaviy Nazorat Markazi · {store.name}
            </span>
            <h2 className="text-lg font-bold text-on-surface dark:text-white">
              Kassa va foyda tahlili
            </h2>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
            {(
              [
                { key: 'today', label: 'Bugun' },
                { key: '7days', label: '7 kun' },
                { key: 'current-month', label: 'Fevral (Shu oy)' },
                { key: 'year', label: 'Yillik' },
              ] as { key: FinancePeriod; label: string }[]
            ).map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setPeriod(btn.key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  period === btn.key
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </section>

        {/* High-Level P&L Hero Card */}
        <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary via-primary to-primary-container p-5 text-on-primary shadow-md">
          <div className="absolute -right-12 -top-12 w-40 h-40 bg-primary-fixed-dim/20 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-[18px] text-primary-fixed">
                  query_stats
                </span>
                <span className="text-[11px] text-primary-fixed uppercase tracking-wider font-bold">
                  Sof Foyda (Net Profit)
                </span>
              </div>
              <span className="flex items-center gap-1 text-[11px] font-bold bg-secondary-container/40 text-on-primary px-2.5 py-0.5 rounded-full">
                <span className="material-symbols-outlined text-[14px]">trending_up</span> +12.4%
              </span>
            </div>

            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl sm:text-4xl font-bold tracking-tight tabular-nums">
                +{formatSum(netProfit)}
              </span>
              <span className="text-sm text-primary-fixed-dim font-medium">so‘m</span>
            </div>

            <div className="mt-2 flex items-center justify-between bg-black/15 rounded-xl px-3.5 py-2">
              <span className="text-xs text-primary-fixed-dim">Operatsion rentabellik (Marja):</span>
              <span className="text-sm font-bold">{marginPct}%</span>
            </div>
          </div>
        </section>

        {/* 2x2 Financial Pillars Grid */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-2">
              <span className="w-8 h-8 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container">
                <span className="material-symbols-outlined text-[18px]">payments</span>
              </span>
              <span className="text-[11px] text-primary font-bold">POS + Onlayn</span>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Jami Tushum (Savdo)
              </span>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                {formatSum(totalRevenue)}
              </div>
              <span className="text-[11px] text-outline">so‘m (100%)</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('expenses', { storeId: store.id })}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="w-8 h-8 rounded-lg bg-error-container flex items-center justify-center text-on-error-container">
                <span className="material-symbols-outlined text-[18px]">trending_down</span>
              </span>
              <span className="text-[11px] text-error font-semibold">Chiqimlar</span>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Jami Xarajatlar
              </span>
              <div className="text-lg font-bold text-error mt-0.5 tabular-nums">
                {formatSum(totalExpenses)}
              </div>
              <span className="text-[11px] text-outline">
                so‘m ({totalRevenue > 0 ? ((totalExpenses / totalRevenue) * 100).toFixed(1) : 0}%)
              </span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('settlements', { storeId: store.id })}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="w-8 h-8 rounded-lg bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed-variant">
                <span className="material-symbols-outlined text-[18px]">sync_alt</span>
              </span>
              <span className="text-[11px] text-tertiary font-semibold">Reestr</span>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                OlibKel Payout
              </span>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                {formatSum(storePaidPayout || 19250000)}
              </div>
              <span className="text-[11px] text-secondary font-medium">Yechib olingan</span>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('nasiya', { storeId: store.id })}
            className="text-left bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between hover:shadow-md transition-shadow cursor-pointer"
          >
            <div className="flex items-center justify-between mb-2">
              <span className="w-8 h-8 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-on-surface-variant">
                <span className="material-symbols-outlined text-[18px]">history_edu</span>
              </span>
              <span className="text-[11px] text-on-secondary-container font-semibold">Qarzlar</span>
            </div>
            <div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Faol Nasiyalar
              </span>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                {formatSum(store.nasiyaTotal)}
              </div>
              <span className="text-[11px] text-outline">{storeNasiyaCount} ta mijozda</span>
            </div>
          </button>
        </section>

        {/* Cash Flow Channels Composition */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">pie_chart</span>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Tushumlar Manbalar Balansi
              </h3>
            </div>
            <span className="text-xs text-on-surface-variant dark:text-slate-400">Ulushlar</span>
          </div>

          <div className="w-full h-3 bg-surface-container dark:bg-slate-800 rounded-full overflow-hidden flex my-3">
            <div
              className="h-full bg-primary transition-all duration-500 rounded-l-full"
              style={{ width: `${posSharePct}%` }}
            />
            <div
              className="h-full bg-tertiary-container transition-all duration-500 rounded-r-full"
              style={{ width: `${onlineSharePct}%` }}
            />
          </div>

          <div className="flex flex-col gap-3 mt-3">
            <div className="flex items-center justify-between p-2 rounded-xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-primary shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    POS Chakana Kassa Savdosi
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Naqd pul &amp; Humo / Uzcard terminallari
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                  {formatSum(posRevenue)} so‘m
                </div>
                <div className="text-xs text-primary font-semibold">{posSharePct}% ulush</div>
              </div>
            </div>

            <div className="flex items-center justify-between p-2 rounded-xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors">
              <div className="flex items-center gap-2.5">
                <div className="w-3 h-3 rounded-full bg-tertiary-container shrink-0" />
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    OlibKel Platformasi (Onlayn)
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Ilova orqali yetkazilgan buyurtmalar
                  </div>
                </div>
              </div>
              <div className="text-right">
                <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                  {formatSum(onlineRevenue)} so‘m
                </div>
                <div className="text-xs text-tertiary font-semibold">{onlineSharePct}% ulush</div>
              </div>
            </div>
          </div>
        </section>

        {/* Expense vs Revenue Monthly Dynamics */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-secondary text-[20px]">bar_chart</span>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Moliyaviy Oqim Grafigi
              </h3>
            </div>
            <div className="flex items-center gap-3 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-primary" />
                <span className="text-on-surface-variant dark:text-slate-400">Tushum</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-sm bg-error" />
                <span className="text-on-surface-variant dark:text-slate-400">Xarajat</span>
              </div>
            </div>
          </div>

          <div className="bg-secondary-container/50 dark:bg-emerald-950/50 px-3 py-1.5 rounded-xl my-3 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5">
              <span className="material-symbols-outlined text-on-secondary-container dark:text-emerald-300 text-[16px]">
                verified
              </span>
              <span className="font-semibold text-on-secondary-container dark:text-emerald-300">
                Fevral rekordi:
              </span>
            </div>
            <span className="font-bold text-on-secondary-container dark:text-emerald-300">
              +{(netProfit / 1000000).toFixed(1)} mln so‘m sof marja
            </span>
          </div>

          <div className="pt-4 pb-1 h-44 w-full flex items-end justify-between gap-2 px-1">
            {chartMonths.map((item) => (
              <div
                key={item.label}
                className={`flex-1 flex flex-col items-center gap-1 h-full justify-end ${
                  item.active ? 'bg-surface-container/60 dark:bg-slate-800 rounded-xl p-1' : ''
                }`}
              >
                <div className="w-full flex items-end justify-center gap-1 h-32 relative">
                  {item.active && (
                    <span className="absolute -top-4 text-[9px] text-primary font-bold tracking-tight">
                      TOP
                    </span>
                  )}
                  <div
                    className={`w-3 rounded-t-sm transition-all duration-300 ${
                      item.active ? 'bg-primary shadow-sm' : 'bg-primary/70'
                    }`}
                    style={{ height: `${item.revH}%` }}
                  />
                  <div
                    className={`w-3 rounded-t-sm transition-all duration-300 ${
                      item.active ? 'bg-error shadow-sm' : 'bg-error/60'
                    }`}
                    style={{ height: `${item.expH}%` }}
                  />
                </div>
                <span
                  className={`text-[11px] mt-1 ${
                    item.active ? 'text-primary font-bold' : 'text-outline font-medium'
                  }`}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Real Cash Position / Treasury Status */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Mavjud Pul Mablag‘lari
              </h3>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Kassa va bankdagi jonli qoldiq
              </span>
            </div>
            <div className="w-9 h-9 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container">
              <span className="material-symbols-outlined text-[20px]">account_balance</span>
            </div>
          </div>

          <div className="bg-surface-container-low dark:bg-slate-800 p-4 rounded-xl flex items-center justify-between mb-4">
            <div>
              <span className="text-xs font-medium text-on-surface-variant dark:text-slate-400">
                Jami Likvid Mablag‘:
              </span>
              <h4 className="text-2xl font-bold text-primary dark:text-emerald-400 tabular-nums mt-0.5">
                {formatSum(totalLiquid)} <span className="text-sm text-secondary">so‘m</span>
              </h4>
            </div>
            <button
              type="button"
              aria-label="Hisoblarni yangilash"
              onClick={() => showToast('Jonli qoldiqlar bank bilan yangilandi', 'refresh')}
              className="w-10 h-10 rounded-full bg-surface-container-highest dark:bg-slate-700 flex items-center justify-center text-on-surface dark:text-white active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">refresh</span>
            </button>
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
                </span>
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    Asosiy Kassa (POS)
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Do‘kondagi naqd seyf
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                {formatSum(cashSafe)} so‘m
              </span>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">credit_card</span>
                </span>
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    Korporativ Bank Hisobi
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Ipak Yo‘li Banki (Asosiy h/r)
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                {formatSum(bankBalance)} so‘m
              </span>
            </div>

            <div className="flex items-center justify-between py-1">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center">
                  <span className="material-symbols-outlined text-[18px]">schedule</span>
                </span>
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    OlibKel&apos;da Kutilmoqda
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Bugungi savdolar yechimi
                  </div>
                </div>
              </div>
              <span className="text-sm font-bold text-secondary dark:text-emerald-400 tabular-nums">
                {formatSum(pendingSettlement)} so‘m
              </span>
            </div>
          </div>
        </section>

        {/* Quick Ecosystem Navigation Links */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Boshqaruv Modullari
            </h3>
            <span className="text-xs text-outline">Tezkor o‘tish</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => navigate('settlements', { storeId: store.id })}
              className="text-left flex items-center justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-all shadow-sm border border-surface-container/60 dark:border-slate-800 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-on-secondary-container shrink-0">
                  <span className="material-symbols-outlined text-[20px]">hub</span>
                </span>
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    Platforma hisob-kitoblari
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Komissiyalar va reestrlar arxivi
                  </div>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline text-[20px]">arrow_forward</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('expenses', { storeId: store.id })}
              className="text-left flex items-center justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-all shadow-sm border border-surface-container/60 dark:border-slate-800 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-error-container flex items-center justify-center text-on-error-container shrink-0">
                  <span className="material-symbols-outlined text-[20px]">
                    shopping_cart_checkout
                  </span>
                </span>
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    Xarajatlar boshqaruv paneli
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Ijara, ta&apos;minot va xodimlar maoshi
                  </div>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline text-[20px]">arrow_forward</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('nasiya', { storeId: store.id })}
              className="text-left flex items-center justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-all shadow-sm border border-surface-container/60 dark:border-slate-800 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-on-surface shrink-0">
                  <span className="material-symbols-outlined text-[20px]">menu_book</span>
                </span>
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    Qarzdorlar tahlili
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Nasiya daftari va to‘lov muddati
                  </div>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline text-[20px]">arrow_forward</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('sms-dashboard', { storeId: store.id })}
              className="text-left flex items-center justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl hover:bg-surface-container-low dark:hover:bg-slate-800 transition-all shadow-sm border border-surface-container/60 dark:border-slate-800 cursor-pointer"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-lg bg-tertiary-fixed flex items-center justify-center text-on-tertiary-fixed-variant shrink-0">
                  <span className="material-symbols-outlined text-[20px]">sms</span>
                </span>
                <div>
                  <div className="text-sm font-bold text-on-surface dark:text-white">
                    SMS xarajatlari va aloqa
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Balans: {formatSum(smsBillingSettings.balance)} so‘m
                  </div>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline text-[20px]">arrow_forward</span>
            </button>
          </div>
        </section>

        {/* Export & Accountant Handoff Actions */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2 mb-1">
            <span className="material-symbols-outlined text-secondary text-[20px]">receipt_long</span>
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Eksport va Buxgalteriya
            </h3>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-slate-400 mb-4">
            1C va soliq deklaratsiyalari uchun rasmiy formatda tasdiqlangan hujjatlarni yuklab
            oling.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => handleExport('Excel (.csv)')}
              className="w-full h-12 bg-secondary-container text-on-secondary-container hover:bg-secondary-fixed transition-all rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">table_view</span>
              <span>[Excel] P&amp;L Moliyaviy hisobot (.csv)</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport('PDF Auditi')}
              className="w-full h-12 bg-surface-container dark:bg-slate-800 text-on-surface dark:text-white hover:bg-surface-container-high transition-all rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">picture_as_pdf</span>
              <span>[PDF] Buxgalteriya auditi xulosasi</span>
            </button>
          </div>
        </section>
      </div>
    </AppShell>
  );
};
