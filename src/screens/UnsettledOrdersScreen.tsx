import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { financeAnalyticsApi, type UnsettledOrdersDto } from '../services/financeAnalyticsApi';
import { downloadCsv } from '../utils/settlementLabels';
import { getTashkentTodayIso } from '../utils/staffHelpers';

type UnsettledItem = UnsettledOrdersDto['items'][number];

const PAGE_LIMIT = 100;

/** Server yil bo‘yicha beradi: yil boshida o‘tgan yilgi qarz ham ko‘rinib tursin. */
async function loadUnsettled(storeId: string): Promise<UnsettledItem[]> {
  const year = Number(getTashkentTodayIso().slice(0, 4));
  const loadYear = async (target: number) => {
    const items: UnsettledItem[] = [];
    for (let page = 1; ; page += 1) {
      const res = await financeAnalyticsApi.getUnsettledOrders(storeId, {
        year: target,
        month: 'all',
        page,
        limit: PAGE_LIMIT,
      });
      items.push(...res.items);
      if (!res.pagination.has_next) return items;
    }
  };
  const [current, previous] = await Promise.all([loadYear(year), loadYear(year - 1)]);
  return [...current, ...previous];
}

export const UnsettledOrdersScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [items, setItems] = useState<UnsettledItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [byAmount, setByAmount] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  useEffect(() => {
    if (!storeId) return;
    let active = true;
    setItems(null);
    setError(null);
    loadUnsettled(storeId)
      .then((rows) => {
        if (active) setItems(rows);
      })
      .catch((err) => {
        if (active) setError(getReadableErrorMessage(err, 'Kutilayotgan buyurtmalarni yuklab bo‘lmadi'));
      });
    return () => {
      active = false;
    };
  }, [storeId, attempt]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = (items ?? []).filter((o) => !q || o.order_number.toLowerCase().includes(q));
    return byAmount ? [...rows].sort((a, b) => b.net_payable_amount - a.net_payable_amount) : rows;
  }, [items, query, byAmount]);

  if (!store) {
    return (
      <AppShell mode="stack" title="Kutilayotgan to‘lovlar">
        <EmptyStateCard
          icon="storefront"
          title="Do‘kon topilmadi"
          description="Kutilayotgan to‘lovlarni ko‘rish uchun do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  const all = items ?? [];
  const gross = all.reduce((sum, o) => sum + o.order_amount, 0);
  const fee = all.reduce((sum, o) => sum + o.platform_fee, 0);
  const paid = all.reduce((sum, o) => sum + o.paid_amount, 0);
  const payable = all.reduce((sum, o) => sum + o.net_payable_amount, 0);

  const handleDownload = () => {
    downloadCsv(`kutilayotgan-buyurtmalar-${store.slug || store.id}.csv`, [
      ['Buyurtma', 'Yakunlangan vaqti', 'Mahsulotlar summasi', 'Platforma haqi', 'To‘langan', 'Do‘konga qoldiq'],
      ...visible.map((o) => [
        o.order_number,
        formatDateTime(o.completed_at),
        o.order_amount,
        o.platform_fee,
        o.paid_amount,
        o.net_payable_amount,
      ]),
    ]);
    showToast('Hisobot yuklab olindi', 'download');
  };

  const cells = [
    { label: 'Mahsulotlar summasi', value: gross, sign: '' },
    { label: 'Platforma xizmat haqi', value: fee, sign: '-' },
    { label: 'Qisman to‘langan', value: paid, sign: '-' },
  ];

  return (
    <AppShell
      mode="stack"
      title="Kutilayotgan to‘lovlar"
      subtitle={store.name}
      headerBadge={
        items && (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
            {items.length} ta
          </span>
        )
      }
    >
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        {error ? (
          <ErrorRetryBanner message={error} onRetry={retry} />
        ) : !items ? (
          <ListRowSkeleton rows={5} />
        ) : items.length === 0 ? (
          <EmptyStateCard
            icon="task_alt"
            title="Kutilayotgan to‘lov yo‘q"
            description="Yakunlangan barcha buyurtmalar bo‘yicha platforma to‘lovi amalga oshirilgan."
          />
        ) : (
          <>
            <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-amber-500/30 space-y-3">
              <div>
                <div className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                  Platforma do‘konga to‘lashi kerak
                </div>
                <div className="mt-1 text-3xl font-bold text-on-surface dark:text-white tabular-nums">
                  {formatSum(payable)} <span className="text-base font-semibold">so‘m</span>
                </div>
                <p className="mt-1 text-xs text-on-surface-variant dark:text-slate-400">
                  Yetkazilgan {items.length} ta buyurtma. Yetkazib berish puli bu hisobga kirmaydi. To‘lov
                  sanasini OlibKel ma’muriyati belgilaydi.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {cells.map((cell) => (
                  <div key={cell.label} className="bg-surface-container-low dark:bg-slate-800 rounded-xl p-3">
                    <div className="text-[11px] text-on-surface-variant dark:text-slate-400">{cell.label}</div>
                    <div className="mt-1 text-sm font-bold text-on-surface dark:text-white tabular-nums">
                      {cell.value > 0 ? cell.sign : ''}
                      {formatSum(cell.value)} so‘m
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <div className="flex gap-2">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buyurtma raqami"
                aria-label="Buyurtma raqami bo‘yicha qidirish"
                className="flex-1 min-w-0 h-11 px-4 bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white text-sm rounded-xl border border-surface-container dark:border-slate-800 outline-none focus:ring-2 focus:ring-primary/25"
              />
              <button
                type="button"
                aria-pressed={byAmount}
                onClick={() => setByAmount((v) => !v)}
                className={`h-11 px-4 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                  byAmount
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border border-surface-container dark:border-slate-800'
                }`}
              >
                Yuqori summa
              </button>
            </div>

            <div className="flex flex-col gap-2.5">
              {visible.map((o) => (
                <button
                  key={o.order_id}
                  type="button"
                  onClick={() => navigate('order-detail', { storeId: store.id, orderId: String(o.order_id) })}
                  className="text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white">{o.order_number}</div>
                    <div className="mt-0.5 text-xs text-on-surface-variant dark:text-slate-400">
                      {formatDateTime(o.completed_at)}
                    </div>
                    <div className="mt-0.5 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                      {formatSum(o.order_amount)}
                      {o.platform_fee > 0 && `, platforma haqi ${formatSum(o.platform_fee)}`}
                      {o.paid_amount > 0 && `, to‘langan ${formatSum(o.paid_amount)}`}
                    </div>
                  </div>
                  <div className="text-sm font-bold text-primary dark:text-emerald-400 tabular-nums shrink-0">
                    {formatSum(o.net_payable_amount)} so‘m
                  </div>
                </button>
              ))}
              {visible.length === 0 && (
                <div className="p-6 text-center text-xs text-on-surface-variant dark:text-slate-400">
                  Bu raqam bilan buyurtma topilmadi.
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="w-full h-12 bg-primary text-on-primary text-sm font-bold rounded-xl flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">download</span>
              <span>Hisobotni yuklab olish (CSV)</span>
            </button>
          </>
        )}
      </div>
    </AppShell>
  );
};
