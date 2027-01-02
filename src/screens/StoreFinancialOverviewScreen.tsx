import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { DailyFinanceChart } from '../components/DailyFinanceChart';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { UncostedSalesNotice } from '../components/UncostedSalesNotice';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { buildAnalyticsQueryForPeriod, withPaymentBreakdown } from '../utils/chartHelpers';
import { percentShares } from '../utils/percentShares';
import { buildProfitLossDateRange } from '../utils/reportNormalizers';
import { monthOrYear, recallRange, rememberRange } from '../utils/screenRange';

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
  const store = stores.find((s) => s.id === selectedStoreId);

  const [currentYear, currentMonth] = getTashkentTodayIso().split('-').map(Number);
  const [opened] = useState(() => monthOrYear(recallRange('store-financials')));
  const [year, setYear] = useState<number>(opened?.year ?? currentYear);
  const [month, setMonth] = useState<number | 'all'>(opened?.month ?? currentMonth);
  // Batafsil sahifalar aynan shu davr bilan ochiladi.
  const range = buildProfitLossDateRange(year, month);
  useEffect(
    () => rememberRange('store-financials', buildProfitLossDateRange(year, month)),
    [year, month]
  );
  const key = store ? `${store.id}:${year}:${month}` : null;
  const {
    data: overview,
    error,
    isLoading: loading,
    reload: loadFinanceData,
  } = useServerData(
    key,
    (signal) => financeAnalyticsApi.getFinanceOverview(store!.id, year, month, signal),
    { errorText: 'Moliyaviy ma’lumotlarni yuklab bo‘lmadi' }
  );
  const chart = useServerData(
    key,
    (signal) =>
      financeAnalyticsApi.getStoreAnalytics(store!.id, buildAnalyticsQueryForPeriod(year, month), signal),
    { errorText: 'Kunlik grafikni yuklab bo‘lmadi' }
  );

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
      setYear((y) => Math.min(currentYear, y + 1));
      return;
    }
    if (year > currentYear || (year === currentYear && month >= currentMonth)) {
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
      ['Ko‘rsatkich', 'Qiymat (so‘m)'],
      ['Davr', periodLabel],
      ['Jami savdo', String(overview.profit.total_sales)],
      ['POS kassa sof savdo', String(overview.pos.net_sales_amount)],
      ['Online buyurtmalar jami', String(overview.profit.online_sales)],
      ['Tannarxi yo‘q savdo (foydaga kirmagan)', String(overview.profit.uncosted.revenue)],
      ['Platforma komissiyasi', String(overview.profit.commission)],
      ['Tannarx (COGS)', String(overview.cost_of_goods_sold)],
      ['Mahsulotlar foydasi', String(overview.profit.gross_profit)],
      ['Platformadan olingan to‘lovlar', String(overview.platform.payouts_received_amount)],
      ['Kutilayotgan platforma to‘lovlari', String(overview.platform.total_pending_amount)],
      ['Jami xarajat (ish haqi bilan)', String(overview.expenses_amount)],
      ...(overview.payroll_amount === undefined
        ? []
        : [
            ['Operatsion xarajatlar (ish haqisiz)', String(overview.operating_expenses_amount)],
            ['Ish haqi', String(overview.payroll_amount)],
          ]),
      ['Sof foyda', String(overview.net_profit)],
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

  const [posShare, platformShare] = percentShares([
    overview?.pos?.net_sales_amount ?? 0,
    overview?.profit?.online_sales ?? 0,
  ]);

  return (
    <AppShell
      mode="stack"
      title="Moliya va daromad"
      subtitle={`${store.name} • ${periodLabel}`}
      rightAction={
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('profit-loss', { storeId: store.id, range })}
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
              onClick={() => setMonth(currentMonth)}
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
              onClick={() => {
                loadFinanceData();
                chart.reload();
              }}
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
        ) : overview?.pos && overview?.platform && overview?.profit ? (
          <>
            {/* Hero Revenue & Profit Banner */}
            <section className="rounded-3xl p-6 bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-sm">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">
                    Jami savdo • {periodLabel}
                  </div>
                  <div className="mt-1.5 text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                    {formatSum(overview.profit.total_sales)}{' '}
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
                      Online: <strong className="tabular-nums">{formatSum(overview.profit.online_sales)}</strong>
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 lg:min-w-[380px]">
                  <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-3.5 border border-white/10">
                    <div className="text-[11px] text-emerald-100/80 font-medium">Mahsulotlar foydasi</div>
                    <div className="mt-1 text-base font-bold tabular-nums">
                      {formatSum(overview.profit.gross_profit)}
                    </div>
                    <div className="text-[10px] text-emerald-200/75 mt-0.5">Tannarx va komissiya ayirilgan</div>
                  </div>
                  <div className="rounded-2xl bg-white/10 backdrop-blur-sm p-3.5 border border-white/10">
                    <div className="text-[11px] text-emerald-100/80 font-medium">Xarajatlar</div>
                    <div className="mt-1 text-base font-bold tabular-nums text-amber-200">
                      {formatSum(overview.expenses_amount)}
                    </div>
                    <div className="text-[10px] text-emerald-200/75 mt-0.5">Ish haqi bilan birga</div>
                  </div>
                  <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/15 backdrop-blur-sm p-3.5 border border-white/15">
                    <div className="text-[11px] text-emerald-100/85 font-medium">Sof foyda</div>
                    <div className="mt-1 text-base font-extrabold tabular-nums">
                      {formatSum(overview.net_profit)}
                    </div>
                    <div className="text-[10px] text-emerald-200/80 mt-0.5">
                      {overview.profit_data_complete ? 'Xarajatlar ham ayirilgan' : 'Tannarxsiz savdo kirmagan'}
                    </div>
                  </div>
                </div>
              </div>
            </section>

            <UncostedSalesNotice uncosted={overview.profit.uncosted} />

            {/* Accounting Notes Notice */}
            {(overview.unreconciled_orders.length > 0 || (overview.accounting_notes ?? []).length > 0) && (
              <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 flex items-start gap-3">
                <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
                  info
                </span>
                <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1 leading-relaxed">
                  {overview.unreconciled_orders.length > 0 && (
                    <div className="font-semibold">
                      Yetkazilgan {overview.unreconciled_orders.length} ta buyurtma uchun platformaning do‘konga to‘lovi
                      yozilmagan:{' '}
                      {overview.unreconciled_orders
                        .map((o) => `#${o.order_number.replace(/^#/, '')} (${formatSum(o.amount)} so‘m)`)
                        .join(', ')}
                      . Ular savdoga kirgan, lekin kutilayotgan to‘lovga kirmagan.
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
                    onClick={() => navigate('expenses', { storeId: store.id, range })}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    Batafsil
                  </button>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Jami xarajat (ish haqi bilan)
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(overview.expenses_amount)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  {overview.payroll_amount === undefined
                    ? periodLabel
                    : `Operatsion: ${formatSum(overview.operating_expenses_amount ?? 0)} · Ish haqi: ${formatSum(overview.payroll_amount)}`}
                </div>
              </div>

              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">inventory_2</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('profit-loss', { storeId: store.id, range })}
                    className="text-[11px] font-bold text-primary hover:underline cursor-pointer"
                  >
                    P&amp;L jadval
                  </button>
                </div>
                <div className="mt-3 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  Tannarx (COGS)
                </div>
                <div className="mt-0.5 text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                  {formatSum(overview.cost_of_goods_sold)}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                  Sotilgan tovar tannarxi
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
                        {formatSum(overview.profit.online_sales)}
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

              <div className="lg:col-span-7">
                {chart.error ? (
                  <ErrorRetryBanner message={chart.error} onRetry={chart.reload} />
                ) : chart.isLoading && !chart.data ? (
                  <ListRowSkeleton rows={3} />
                ) : (
                  <DailyFinanceChart
                    data={withPaymentBreakdown(chart.data?.daily_chart ?? [])}
                    currency={overview.currency}
                    title="Kunlik tushum va xarajat dinamikasi"
                  />
                )}
              </div>
            </div>

            {/* Quick Finance Navigation */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => navigate('profit-loss', { storeId: store.id, range })}
                className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 hover:border-primary/40 transition-colors text-left flex items-center justify-between gap-3 cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                    <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                  </span>
                  <div>
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      Foyda va zarar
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
