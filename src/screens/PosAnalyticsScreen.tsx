import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { MissingCostNotice } from '../components/MissingCostNotice';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { profitTone, signedSum } from '../components/ProfitBars';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { percentShares } from '../utils/percentShares';

type AnalyticsPeriod = 'today' | 'week' | 'month' | 'year';

export const PosAnalyticsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId);
  const [period, setPeriod] = useState<AnalyticsPeriod>('today');
  const {
    data: analytics,
    error,
    isLoading: loading,
    reload,
  } = useServerData(
    store ? `${store.id}:${period}` : null,
    (signal) => financeAnalyticsApi.getStoreAnalytics(store!.id, { period }, signal),
    { errorText: 'Analitika ma’lumotlarini yuklab bo‘lmadi' }
  );
  // Foydalanuvchi soat tanlamaguncha eng ko‘p tushum bo‘lgan soat ko‘rsatiladi.
  const [pickedHour, setPickedHour] = useState<{ period: string; hour: string } | null>(null);

  const kpi = analytics?.kpi;
  const revSource = analytics?.revenue_by_source;
  const hourlySlots = analytics?.hourly_peak_hours || [];
  const dailyChart = analytics?.daily_chart || [];
  const topProducts = analytics?.top_products || [];

  const cashVal = Number(revSource?.pos_cash ?? 0);
  const cardVal = Number(revSource?.pos_card ?? 0);
  const debtVal = Number(revSource?.pos_debt_nasiya ?? 0);
  const onlineVal = Number(revSource?.online_orders ?? 0);
  const unallocatedVal = Number(revSource?.pos_unallocated ?? 0);
  const [cashPct, cardPct, debtPct, onlinePct, unallocatedPct] = percentShares([
    cashVal,
    cardVal,
    debtVal,
    onlineVal,
    unallocatedVal,
  ]);

  const maxHourly = Math.max(1, ...hourlySlots.map((h) => h.revenue));
  const peakSlot = hourlySlots.reduce<(typeof hourlySlots)[number] | null>(
    (best, slot) => (slot.revenue > (best?.revenue ?? 0) ? slot : best),
    null
  );
  const selectedSlot =
    hourlySlots.find((s) => pickedHour?.period === period && s.hour === pickedHour.hour) ?? peakSlot;

  if (!store) {
    return (
      <AppShell mode="stack" title="Kassa & Do‘kon Analitikasi">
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

  return (
    <AppShell
      mode="stack"
      title="Kassa & Do‘kon Analitikasi"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('pos-history')}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">receipt_long</span>
          <span className="hidden sm:inline">Cheklar</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        {/* Period Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'today', label: 'Bugun' },
              { id: 'week', label: 'Shu hafta' },
              { id: 'month', label: 'Shu oy' },
              { id: 'year', label: 'Shu yil' },
            ] as { id: AnalyticsPeriod; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPeriod(t.id)}
              className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                period === t.id
                  ? 'bg-primary text-on-primary shadow-xs'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {loading ? (
          <CardGridSkeleton count={4} />
        ) : error ? (
          <div className="p-6 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-center space-y-3">
            <p className="text-xs font-semibold text-error">{error}</p>
            <button
              type="button"
              onClick={reload}
              className="h-9 px-4 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
            >
              Qayta yuklash
            </button>
          </div>
        ) : (
          <>
            <MissingCostNotice products={kpi?.missing_cost_products} />

            {/* KPI Grid */}
            <section className="grid grid-cols-2 lg:grid-cols-5 gap-3">
              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Jami tushum
                </span>
                <div className="text-xl font-extrabold text-primary mt-1 tabular-nums">
                  {formatSum(kpi?.total_revenue ?? 0)}
                </div>
                <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                  {kpi?.revenue_growth_percent !== null && kpi?.revenue_growth_percent !== undefined
                    ? `${kpi.revenue_growth_percent >= 0 ? '+' : ''}${kpi.revenue_growth_percent.toFixed(1)}% o‘sish`
                    : 'so‘m'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  O‘rtacha Chek
                </span>
                <div className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                  {kpi?.average_check !== null && kpi?.average_check !== undefined
                    ? formatSum(Math.round(kpi.average_check))
                    : '—'}
                </div>
                <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                  {kpi?.total_orders_and_sales_count ?? 0} ta savdo/buyurtma
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Mahsulotlar foydasi
                </span>
                <div className={`text-xl font-extrabold mt-1 tabular-nums ${profitTone(kpi?.product_profit ?? 0)}`}>
                  {signedSum(kpi?.product_profit ?? 0)}
                </div>
                <div className="text-[11px] text-outline mt-0.5">Xarajat va ish haqisiz</div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Sof foyda
                </span>
                <div className={`text-xl font-extrabold mt-1 tabular-nums ${profitTone(kpi?.net_profit ?? 0)}`}>
                  {signedSum(kpi?.net_profit ?? 0)}
                </div>
                <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                  {kpi?.net_profit_growth_percent !== null &&
                  kpi?.net_profit_growth_percent !== undefined
                    ? `${kpi.net_profit_growth_percent >= 0 ? '+' : ''}${kpi.net_profit_growth_percent.toFixed(1)}%`
                    : 'Xarajatdan keyin'}
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Xarajat & Komissiya
                </span>
                <div className="text-xl font-extrabold text-error mt-1 tabular-nums">
                  {formatSum((kpi?.total_expenses ?? 0) + (kpi?.platform_fee ?? 0))}
                </div>
                <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                  Xarajat: {formatSum(kpi?.total_expenses ?? 0)} · Kom: {formatSum(kpi?.platform_fee ?? 0)}
                </div>
              </div>
            </section>

            {/* Revenue by Source Breakdown */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 space-y-3">
              <h3 className="text-sm font-extrabold">Tushum manbalari taqsimoti</h3>
              <div className="w-full h-3 rounded-full bg-surface-container dark:bg-slate-800 flex overflow-hidden">
                <div className="bg-primary h-full" style={{ width: `${cashPct}%` }} />
                <div className="bg-sky-500 h-full" style={{ width: `${cardPct}%` }} />
                <div className="bg-amber-400 h-full" style={{ width: `${debtPct}%` }} />
                <div className="bg-indigo-500 h-full" style={{ width: `${onlinePct}%` }} />
                <div className="bg-slate-400 h-full" style={{ width: `${unallocatedPct}%` }} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 text-xs pt-1">
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Kassa Naqd</span>
                  <strong className="tabular-nums">{formatSum(cashVal)} so‘m</strong>
                  <span className="text-outline tabular-nums"> · {cashPct}%</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Kassa Karta</span>
                  <strong className="tabular-nums">{formatSum(cardVal)} so‘m</strong>
                  <span className="text-outline tabular-nums"> · {cardPct}%</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Nasiya</span>
                  <strong className="tabular-nums text-amber-600">{formatSum(debtVal)} so‘m</strong>
                  <span className="text-outline tabular-nums"> · {debtPct}%</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Onlayn buyurtma</span>
                  <strong className="tabular-nums text-indigo-600">{formatSum(onlineVal)} so‘m</strong>
                  <span className="text-outline tabular-nums"> · {onlinePct}%</span>
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Taqsimlanmagan</span>
                  <strong className="tabular-nums">{formatSum(unallocatedVal)} so‘m</strong>
                  <span className="text-outline tabular-nums"> · {unallocatedPct}%</span>
                </div>
              </div>
            </section>

            {/* Hourly Peak Hours Chart */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 space-y-4">
              <div>
                <h3 className="text-sm font-extrabold">Soatlik savdo dinamikasi</h3>
                {selectedSlot ? (
                  <p className="text-xs text-outline">
                    Tanlangan soat: <strong>{selectedSlot.hour}</strong> ·{' '}
                    <strong className="text-primary tabular-nums">
                      {formatSum(selectedSlot.revenue)} so‘m
                    </strong>{' '}
                    ({selectedSlot.orders_count} ta chek)
                  </p>
                ) : (
                  <p className="text-xs text-outline">Tanlangan davrda soatlik ma’lumot mavjud emas</p>
                )}
              </div>

              {hourlySlots.length > 0 && (
                <div className="flex items-end gap-1.5 sm:gap-2.5 h-44 pt-4">
                  {hourlySlots.map((slot) => {
                    const pct = slot.revenue > 0 ? Math.max(3, (slot.revenue / maxHourly) * 100) : 0;
                    const isActive = selectedSlot?.hour === slot.hour;
                    return (
                      <button
                        key={slot.hour}
                        type="button"
                        onClick={() => setPickedHour({ period, hour: slot.hour })}
                        className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                      >
                        <div className="w-full flex-1 flex items-end">
                          <div
                            className={`w-full rounded-t-lg transition-all ${
                              isActive
                                ? 'bg-primary'
                                : 'bg-surface-container-high dark:bg-slate-800 group-hover:bg-primary/50'
                            }`}
                            style={{ height: `${pct}%` }}
                          />
                        </div>
                        <span
                          className={`text-[10px] font-mono ${
                            isActive ? 'font-extrabold text-primary' : 'text-outline'
                          }`}
                        >
                          {slot.hour.slice(0, 2)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Selling Products */}
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold">Eng ko‘p sotilgan mahsulotlar</h3>
                  <button
                    type="button"
                    onClick={() => navigate('product-analytics', { storeId: store.id })}
                    className="text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
                  >
                    Barcha mahsulotlar
                  </button>
                </div>
                {topProducts.length === 0 ? (
                  <p className="text-xs text-outline py-4 text-center">
                    Tanlangan davrda mahsulot savdolari topilmadi
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {topProducts.map((p, idx) => (
                      <div
                        key={p.product_id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="w-6 text-center text-xs font-extrabold text-outline">
                            #{idx + 1}
                          </span>
                          <div className="min-w-0">
                            <div className="text-xs font-bold truncate">
                              {p.name || `Mahsulot #${p.product_id}`}
                            </div>
                            <div className="text-[11px] text-outline tabular-nums">
                              {formatQuantityWithUnit(p.sold_quantity, p.sale_unit)} sotildi
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="text-xs font-extrabold text-primary tabular-nums">
                            {formatSum(p.total_revenue)} so‘m
                          </div>
                          {p.profit !== null && p.profit !== undefined && (
                            <div className={`text-[10px] tabular-nums ${profitTone(p.profit)}`}>
                              {p.profit < 0 ? 'Zarar' : 'Foyda'}: {formatSum(Math.abs(p.profit))}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Daily Chart Breakdown */}
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-extrabold">Kunlik tushum, foyda va xarajatlar</h3>
                {dailyChart.length === 0 ? (
                  <p className="text-xs text-outline py-4 text-center">
                    Kunlik kesim ma’lumotlari mavjud emas
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {dailyChart.map((d) => (
                      <div
                        key={d.date}
                        className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <div className="font-bold">{formatDateShort(d.date)}</div>
                          <div className="text-[11px] text-outline tabular-nums">
                            POS: {formatSum(d.pos_revenue)} · Onlayn: {formatSum(d.online_revenue)}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-extrabold text-primary">
                            {formatSum(d.pos_revenue + d.online_revenue)} so‘m
                          </div>
                          <div className={`text-[11px] font-bold ${profitTone(d.product_profit)}`}>
                            {d.product_profit < 0 ? 'Zarar' : 'Foyda'}: {formatSum(Math.abs(d.product_profit))}
                          </div>
                          <div className="text-[10px] text-outline">
                            Xarajat: {formatSum(d.expenses)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
