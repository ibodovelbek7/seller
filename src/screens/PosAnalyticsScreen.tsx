import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

type AnalyticsPeriod = 'today' | '7d' | '30d' | 'month';

const HOURLY_SLOTS = [
  { hour: '08', amount: 180000 },
  { hour: '09', amount: 240000 },
  { hour: '10', amount: 310000 },
  { hour: '11', amount: 420000 },
  { hour: '12', amount: 680000, tag: 'Kunduzgi Pik' },
  { hour: '13', amount: 610000 },
  { hour: '14', amount: 380000 },
  { hour: '15', amount: 290000 },
  { hour: '16', amount: 340000 },
  { hour: '17', amount: 470000 },
  { hour: '18', amount: 740000, tag: 'Kechki Pik' },
  { hour: '19', amount: 650000 },
  { hour: '20', amount: 390000 },
];

export const PosAnalyticsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    posTransactions,
    products,
    staffMembers,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [period, setPeriod] = useState<AnalyticsPeriod>('today');
  const [loading, setLoading] = useState(false);
  const [activeHour, setActiveHour] = useState<string>('18');

  const switchPeriod = (next: AnalyticsPeriod) => {
    if (next === period) return;
    setPeriod(next);
    setLoading(true);
    window.setTimeout(() => setLoading(false), 180);
  };

  const multiplier = period === 'today' ? 1 : period === '7d' ? 6.4 : period === '30d' ? 24 : 26;

  const metrics = useMemo(() => {
    const storeTx = posTransactions.filter((t) => t.storeId === store.id);
    const baseSales = storeTx.reduce(
      (acc, t) => acc + Math.max(0, t.totalAmount - (t.refundedAmount ?? 0)),
      0
    );
    const baseReceipts = storeTx.length || 1;
    const totalSales = Math.round(Math.max(baseSales, 2850000) * multiplier);
    const totalReceipts = Math.round(Math.max(baseReceipts, 38) * multiplier);
    const avgCheck = Math.round(totalSales / totalReceipts);
    const itemsSold = Math.round(totalReceipts * 2.7);

    const nasiyaSum = storeTx
      .filter((t) => t.paymentMethod === 'Nasiya')
      .reduce((acc, t) => acc + t.totalAmount, 0);
    const nasiyaShare = baseSales > 0 ? Math.min(35, Math.round((nasiyaSum / baseSales) * 100)) : 9;

    return { totalSales, totalReceipts, avgCheck, itemsSold, nasiyaShare };
  }, [posTransactions, store.id, multiplier]);

  const maxHourly = Math.max(...HOURLY_SLOTS.map((s) => s.amount));
  const selectedSlot = HOURLY_SLOTS.find((s) => s.hour === activeHour) || HOURLY_SLOTS[10];

  const topProducts = useMemo(
    () =>
      products
        .filter((p) => p.storeId === store.id)
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 4),
    [products, store.id]
  );

  const cashiers = useMemo(() => {
    const list = staffMembers.filter((st) => st.storeId === store.id).slice(0, 3);
    return list.map((st, idx) => ({
      id: st.id,
      name: st.fullName,
      role: st.customTitle || 'Kassir',
      receipts: Math.round((24 - idx * 6) * multiplier),
      turnover: Math.round((1650000 - idx * 420000) * multiplier),
    }));
  }, [staffMembers, store.id, multiplier]);

  return (
    <AppShell
      mode="stack"
      title="Kassa Analitikasi va Tushumlar"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => showToast('Kassa analitikasi PDF shakllantirildi', 'picture_as_pdf')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-error">picture_as_pdf</span>
            <span className="hidden sm:inline">PDF</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Excel hisobot yuklab olindi', 'table_view')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[17px] text-primary">download</span>
            <span className="hidden sm:inline">Excel</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        {/* Period Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'today', label: 'Bugun' },
              { id: '7d', label: '7 kun' },
              { id: '30d', label: '30 kun' },
              { id: 'month', label: 'Joriy oy' },
            ] as { id: AnalyticsPeriod; label: string }[]
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => switchPeriod(t.id)}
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
        ) : (
          <>
            {/* 2x2 KPI Grid */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Jami Savdo
                </span>
                <div className="text-xl font-extrabold text-primary mt-1 tabular-nums">
                  {formatSum(metrics.totalSales)}
                </div>
                <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">+14.2% o‘sish</div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  O‘rtacha Chek
                </span>
                <div className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                  {formatSum(metrics.avgCheck)}
                </div>
                <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                  {metrics.totalReceipts} ta chek
                </div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Sotilgan Mahsulotlar
                </span>
                <div className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                  {metrics.itemsSold} dona
                </div>
                <div className="text-[11px] text-outline mt-0.5">Kassa terminali</div>
              </div>

              <div className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Nasiya Ulushi
                </span>
                <div className="text-xl font-extrabold text-amber-600 mt-1 tabular-nums">
                  {metrics.nasiyaShare}%
                </div>
                <div className="text-[11px] text-outline mt-0.5">Kassa nasiya cheklari</div>
              </div>
            </section>

            {/* Hourly Velocity Bar Chart */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold">Soatlik savdo dinamikasi (08:00 – 20:00)</h3>
                  <p className="text-xs text-outline">
                    Tanlangan soat: <strong>{selectedSlot.hour}:00</strong> ·{' '}
                    <strong className="text-primary tabular-nums">
                      {formatSum(Math.round(selectedSlot.amount * multiplier))} so‘m
                    </strong>
                    {selectedSlot.tag ? ` (${selectedSlot.tag})` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-end gap-1.5 sm:gap-2.5 h-44 pt-4">
                {HOURLY_SLOTS.map((slot) => {
                  const pct = Math.max(12, Math.round((slot.amount / maxHourly) * 100));
                  const isActive = activeHour === slot.hour;
                  return (
                    <button
                      key={slot.hour}
                      type="button"
                      onClick={() => setActiveHour(slot.hour)}
                      className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end cursor-pointer group"
                    >
                      <div className="w-full flex-1 flex items-end">
                        <div
                          className={`w-full rounded-t-lg transition-all ${
                            isActive
                              ? 'bg-primary'
                              : slot.tag
                              ? 'bg-primary/60 group-hover:bg-primary/80'
                              : 'bg-surface-container-high dark:bg-slate-800 group-hover:bg-primary/40'
                          }`}
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <span
                        className={`text-[10px] font-mono ${
                          isActive ? 'font-extrabold text-primary' : 'text-outline'
                        }`}
                      >
                        {slot.hour}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Payment Channels Breakdown */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 space-y-3">
              <h3 className="text-sm font-extrabold">To‘lov kanallari ulushi</h3>
              <div className="w-full h-3 rounded-full bg-surface-container dark:bg-slate-800 flex overflow-hidden">
                <div className="bg-primary h-full" style={{ width: '48%' }} />
                <div className="bg-sky-500 h-full" style={{ width: '28%' }} />
                <div className="bg-indigo-500 h-full" style={{ width: '15%' }} />
                <div className="bg-amber-400 h-full" style={{ width: `${metrics.nasiyaShare}%` }} />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs pt-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-primary shrink-0" />
                  <span>Naqd: <strong>48%</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-sky-500 shrink-0" />
                  <span>Humo/Uzcard: <strong>28%</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 shrink-0" />
                  <span>Click/Payme: <strong>15%</strong></span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 shrink-0" />
                  <span>Nasiya: <strong>{metrics.nasiyaShare}%</strong></span>
                </div>
              </div>
            </section>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Top Selling Products */}
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-extrabold">Eng ko‘p sotilgan mahsulotlar</h3>
                <div className="space-y-2.5">
                  {topProducts.map((p, idx) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 text-center text-xs font-extrabold text-outline">
                          #{idx + 1}
                        </span>
                        <SafeImage
                          src={p.images[0]}
                          alt={p.name.uz}
                          className="w-10 h-10 rounded-xl object-cover shrink-0"
                          fallbackIcon="lunch_dining"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{p.name.uz}</div>
                          <div className="text-[11px] text-outline tabular-nums">
                            {Math.round(p.soldCount * (multiplier === 1 ? 0.25 : multiplier * 0.15))} ta sotildi
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-primary tabular-nums shrink-0">
                        {formatSum(p.price)} so‘m
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              {/* Cashier Leaderboard */}
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
                <h3 className="text-sm font-extrabold">Kassirlar samaradorligi</h3>
                <div className="space-y-2.5">
                  {cashiers.map((c, idx) => (
                    <div
                      key={c.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-primary/10 text-primary font-extrabold text-xs flex items-center justify-center shrink-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{c.name}</div>
                          <div className="text-[11px] text-outline">
                            {c.role} · {c.receipts} chek
                          </div>
                        </div>
                      </div>
                      <span className="text-xs font-extrabold text-on-surface dark:text-white tabular-nums shrink-0">
                        {formatSum(c.turnover)} so‘m
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
};
