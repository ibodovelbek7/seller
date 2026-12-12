import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import {
  financeAnalyticsApi,
  FinanceOverviewDto,
  StoreAnalyticsDto,
} from '../services/financeAnalyticsApi';

const UZ_MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

export const StoreFinancialOverviewScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number | 'all'>(now.getMonth() + 1);
  const [overview, setOverview] = useState<FinanceOverviewDto | null>(null);
  const [analytics, setAnalytics] = useState<StoreAnalyticsDto | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const loadFinanceData = useCallback(async () => {
    if (!store) return;
    setLoading(true);
    setError(null);
    try {
      const [ov, an] = await Promise.all([
        financeAnalyticsApi.getFinanceOverview(store.id, year, month),
        financeAnalyticsApi
          .getStoreAnalytics(store.id, { period: month === 'all' ? 'year' : 'month' })
          .catch(() => null),
      ]);
      setOverview(ov);
      setAnalytics(an);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Moliyaviy ma’lumotlarni yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [store, year, month]);

  useEffect(() => {
    void loadFinanceData();
  }, [loadFinanceData]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Moliya va daromad" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="storefront"
          title="Do‘kon topilmadi"
          description="Moliyaviy ko‘rsatkichlarni ko‘rish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const periodLabel = month === 'all' ? `${year}-yil (Barchasi)` : `${UZ_MONTHS[month - 1]} ${year}`;

  const handlePrevPeriod = () => {
    if (month === 'all') {
      setYear((y) => y - 1);
      return;
    }
    if (month === 1) {
      setMonth(12);
      setYear((y) => y - 1);
    } else {
      setMonth(month - 1);
    }
  };

  const handleNextPeriod = () => {
    if (month === 'all') {
      setYear((y) => Math.min(now.getFullYear(), y + 1));
      return;
    }
    if (year > now.getFullYear() || (year === now.getFullYear() && month >= now.getMonth() + 1)) {
      return;
    }
    if (month === 12) {
      setMonth(1);
      setYear((y) => y + 1);
    } else {
      setMonth(month + 1);
    }
  };

  const handleExportCsv = () => {
    if (!overview) return;
    const rows = [
      ['Ko‘rsatkich', 'Qiymat (UZS)'],
      ['Davr', periodLabel],
      ['Jami daromad (tannarxgacha)', String(overview.revenue_before_cost)],
      ['POS kassa sof savdo', String(overview.pos.net_sales_amount)],
      ['Online buyurtmalar jami', String(overview.platform.total_orders_amount)],
      ['Platformadan olingan to‘lovlar', String(overview.platform.payouts_received_amount)],
      ['Kutilayotgan platforma to‘lovlari', String(overview.platform.total_pending_amount)],
      ['Operatsion xarajatlar', String(overview.expenses_amount)],
      ['Tannarx (COGS)', overview.cost_of_goods_sold !== null ? String(overview.cost_of_goods_sold) : 'To‘liq emas'],
      ['Sof foyda', overview.net_profit !== null ? String(overview.net_profit) : 'To‘liq emas'],
    ];
    const csv = rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moliya-${store.slug || store.id}-${year}-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Moliyaviy hisobot CSV yuklab olindi', 'success');
  };

  const posShare =
    overview?.pos && (overview.revenue_before_cost ?? 0) > 0
      ? Math.round(((overview.pos.net_sales_amount ?? 0) / overview.revenue_before_cost) * 100)
      : 0;
  const platformShare =
    overview?.pos && (overview.revenue_before_cost ?? 0) > 0
      ? Math.max(0, 100 - posShare)
      : 0;

  const dailyChart = analytics?.daily_chart ?? [];
  const maxDailyTotal = Math.max(
    1,
    ...dailyChart.map((d) => Math.max(d.pos_revenue + d.online_revenue, d.expenses))
  );

  return (
    <AppShell
      mode="stack"
      title="Moliya va daromad"
      subtitle={`${store.name} • ${periodLabel}`}
      rightAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('profit-loss', { storeId: store.id })}
            className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors cursor-pointer inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">receipt_long</span>
            <span>P&amp;L</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={!overview}
            className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-on-surface dark:text-white text-xs font-semibold hover:bg-surface-container transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            <span className="hidden sm:inline">CSV</span>
          </button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Period Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3 border border-surface-container/80 dark:border-slate-800">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevPeriod}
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
              onClick={handleNextPeriod}
              className="w-9 h-9 rounded-xl hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
              aria-label="Keyingi davr"
            >
              <span className="material-symbols-outlined text-[20px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setMonth(now.getMonth() + 1)}
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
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
              className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                month === 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Yillik ({year})
            </button>
            <button
              type="button"
              onClick={() => void loadFinanceData()}
              className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:text-primary flex items-center justify-center cursor-pointer"
              title="Yangilash"
            >
              <span className="material-symbols-outlined text-[18px]">refresh</span>
            </button>
          </div>
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={loadFinanceData} />}

        {loading && !overview ? (
          <div className="space-y-4">
            <KpiRowSkeleton count={4} />
            <ListRowSkeleton rows={3} />
          </div>
        ) : overview?.pos && overview?.platform ? (
          <>
            {/* Hero Revenue & Profit Banner */}
            <section className="rounded-3xl p-6 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">
                    Jami daromad • {periodLabel}
                  </div>
                  <div className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                    {formatSum(overview.revenue_before_cost)}{' '}
                    <span className="text-base font-semibold text-emerald-200">{overview.currency}</span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-emerald-100/90">
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">point_of_sale</span>
                      POS: <strong className="tabular-nums">{formatSum(overview.pos.net_sales_amount)}</strong> ({overview.pos.sales_count} ta)
                    </span>
                    <span className="text-emerald-300/60">•</span>
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[15px]">shopping_bag</span>
                      Online: <strong className="tabular-nums">{formatSum(overview.platform.total_orders_amount)}</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:min-w-[380px]">
                  <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-3.5 border border-white/10">
                    <div className="text-[11px] text-emerald-100/80 font-medium">Operatsion foyda</div>
                    <div className="mt-1 text-base font-bold tabular-nums">
                      {formatSum(overview.operating_surplus_before_cogs)}
                    </div>
                    <div className="text-[10px] text-emerald-200/75 mt-0.5">Tannarxgacha</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-3.5 border border-white/10">
                    <div className="text-[11px] text-emerald-100/80 font-medium">Xarajatlar</div>
                    <div className="mt-1 text-base font-bold tabular-nums text-amber-200">
                      {formatSum(overview.expenses_amount)}
                    </div>
                    <div className="text-[10px] text-emerald-200/75 mt-0.5">Do‘kon sarflari</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 border border-white/15">
                    <div className="text-[11px] text-emerald-100/85 font-medium">Sof foyda</div>
                    <div className="mt-1 text-base font-extrabold tabular-nums">
                      {overview.net_profit !== null ? formatSum(overview.net_profit) : 'To‘liq emas'}
                    </div>
                    <div className="text-[10px] text-emerald-200/80 mt-0.5">
                      {overview.profit_data_complete ? 'COGS hisoblangan' : 'Tannarx yetishmaydi'}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            {/* Accounting Notes Notice */}
            {(!overview.profit_data_complete || (overview.accounting_notes ?? []).length > 0) && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
                <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                  info
                </span>
                <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1 leading-relaxed">
                  {!overview.profit_data_complete && (
                    <div className="font-semibold">
                      Ayrim mahsulotlar tannarxi kiritilmagan — sof foyda to‘liq hisoblanishi uchun ombor kirim narxlarini to‘ldiring.
                    </div>
                  )}
                  {(overview.accounting_notes ?? []).map((note, idx) => (
                    <div key={idx}>{note}</div>
                  ))}
                </div>
              </div>
            )}

            {/* 4 Primary KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">point_of_sale</span>
                  </span>
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {overview.pos.sales_count} chek
                  </span>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  POS kassa tushumi
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(overview.pos.net_sales_amount)}
                </div>
                {overview.pos.refund_amount > 0 && (
                  <div className="mt-1 text-[11px] text-rose-600 dark:text-rose-400 tabular-nums">
                    Qaytarish: -{formatSum(overview.pos.refund_amount)}
                  </div>
                )}
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">account_balance</span>
                  </span>
                  <span className="text-[11px] font-bold text-blue-600 dark:text-blue-400 tabular-nums">
                    {overview.platform.paid_orders_count} to‘langan
                  </span>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Platformadan o‘tkazilgan
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(overview.platform.payouts_received_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                  Kutilmoqda: {formatSum(overview.platform.total_pending_amount)}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">payments</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('expenses', { storeId: store.id })}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Batafsil
                  </button>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Operatsion xarajatlar
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(overview.expenses_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Joriy davr xarajatlari
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('profit-loss', { storeId: store.id })}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    P&amp;L jadval
                  </button>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Tannarx (COGS)
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {overview.cost_of_goods_sold !== null
                    ? formatSum(overview.cost_of_goods_sold)
                    : '—'}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {overview.cost_of_goods_sold !== null ? 'Sotilgan tovar tannarxi' : 'Kirim narxi kiritilmagan'}
                </div>
              </div>
            </section>

            {/* Revenue Split + Real Daily Trend */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-on-surface dark:text-white">
                    Daromad kanallari ulushi
                  </h3>
                  <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                    {overview.currency}
                  </span>
                </div>

                <div className="h-3 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
                  <div
                    className="bg-emerald-500 transition-all"
                    style={{ width: `${posShare}%` }}
                  />
                  <div
                    className="bg-blue-500 transition-all"
                    style={{ width: `${platformShare}%` }}
                  />
                </div>

                <div className="space-y-2.5 text-xs">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                      <span className="font-semibold text-on-surface dark:text-white">POS Kassa (Do‘kon)</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold text-on-surface dark:text-white">
                        {formatSum(overview.pos.net_sales_amount)}
                      </div>
                      <div className="text-[11px] text-on-surface-variant dark:text-slate-400">{posShare}%</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                      <span className="font-semibold text-on-surface dark:text-white">OlibKel Online</span>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-bold text-on-surface dark:text-white">
                        {formatSum(overview.platform.total_orders_amount)}
                      </div>
                      <div className="text-[11px] text-on-surface-variant dark:text-slate-400">{platformShare}%</div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                      <span className="font-semibold text-on-surface dark:text-white">Kassada yig‘ilgan</span>
                    </div>
                    <div className="font-bold text-on-surface dark:text-white tabular-nums">
                      {formatSum(overview.pos.collected_at_checkout)}
                    </div>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/80 dark:border-slate-800 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-on-surface dark:text-white">
                      Kunlik tushum va xarajat dinamikasi
                    </h3>
                    <p className="text-xs text-on-surface-variant dark:text-slate-400">
                      Real server ma’lumotlari asosida
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      Daromad
                    </span>
                    <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                      <span className="w-2 h-2 rounded-full bg-rose-400" />
                      Xarajat
                    </span>
                  </div>
                </div>

                {dailyChart.length === 0 ? (
                  <div className="py-10 text-center text-xs text-on-surface-variant dark:text-slate-400">
                    Tanlangan davr uchun kunlik grafik ma’lumoti mavjud emas.
                  </div>
                ) : (
                  <div className="grid grid-flow-col auto-cols-fr items-end gap-1.5 h-44 pt-2 overflow-x-auto">
                    {dailyChart.slice(-14).map((d) => {
                      const totalRev = d.pos_revenue + d.online_revenue;
                      const revPct = Math.max(4, Math.round((totalRev / maxDailyTotal) * 100));
                      const expPct = d.expenses > 0 ? Math.max(4, Math.round((d.expenses / maxDailyTotal) * 100)) : 0;
                      const shortDate = d.date.slice(5);
                      return (
                        <div key={d.date} className="flex flex-col items-center gap-1.5 min-w-[26px]">
                          <div className="w-full h-32 flex items-end justify-center gap-0.5">
                            <div
                              title={`${d.date} daromad: ${formatSum(totalRev)}`}
                              className="w-2.5 rounded-t-md bg-emerald-500/85 hover:bg-emerald-500 transition-all"
                              style={{ height: `${revPct}%` }}
                            />
                            {expPct > 0 && (
                              <div
                                title={`${d.date} xarajat: ${formatSum(d.expenses)}`}
                                className="w-2 rounded-t-md bg-rose-400/85 hover:bg-rose-500 transition-all"
                                style={{ height: `${expPct}%` }}
                              />
                            )}
                          </div>
                          <span className="text-[10px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                            {shortDate}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Quick Finance Navigation */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => navigate('profit-loss', { storeId: store.id })}
                className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 hover:border-primary/40 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                  </span>
                  <div>
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      Foyda va Zarar (P&amp;L)
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-slate-400">
                      Batafsil daromad va tannarx qatorlari
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline">chevron_right</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('settlements', { storeId: store.id })}
                className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 hover:border-primary/40 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">account_balance_wallet</span>
                  </span>
                  <div>
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      Hisob-kitoblar
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                      {overview.platform.unsettled_orders_count} ta kutilayotgan buyurtma
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline">chevron_right</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('store-analytics', { storeId: store.id })}
                className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 hover:border-primary/40 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">bar_chart</span>
                  </span>
                  <div>
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      Do‘kon tahlili
                    </div>
                    <div className="text-xs text-on-surface-variant dark:text-slate-400">
                      Top mahsulotlar va tig‘iz soatlar
                    </div>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline">chevron_right</span>
              </button>
            </section>
          </>
        ) : (
          <EmptyStateCard
            icon="account_balance"
            title="Moliyaviy ma’lumot topilmadi"
            description="Tanlangan davr uchun hisob-kitoblar hali shakllanmagan."
          />
        )}
      </div>
    </AppShell>
  );
};
