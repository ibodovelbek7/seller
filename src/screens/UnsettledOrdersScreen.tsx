import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi, type UnsettledSort, type UnsettledStatus } from '../services/financeAnalyticsApi';
import { getTashkentTodayIso, UZ_MONTH_NAMES } from '../utils/expenseMeta';
import { formatRate } from '../utils/orderPayment';
import { periodLabel, periodQuery } from '../utils/settlementPeriod';

const PAGE_LIMIT = 20;
const FIRST_YEAR = 2024;
const selectClass =
  'h-11 px-3 rounded-xl text-xs font-semibold bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border border-surface-container dark:border-slate-800 cursor-pointer';

/** Hisob-kitoblar sahifasidagi "Kutilayotgan" summa bilan bitta manba: server ro‘yxati. */
export const UnsettledOrdersScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, settlementPeriod, setSettlementPeriod } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeId = store?.id;

  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<UnsettledStatus>('all');
  const [sort, setSort] = useState<UnsettledSort>('newest');
  const search = useDebouncedValue(query.trim());

  const filter = { ...periodQuery(settlementPeriod), search: search || undefined, status, sort };
  const scope = `${storeId}|${JSON.stringify(filter)}`;
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;

  const { data, error, isLoading, reload } = useServerData(
    storeId ? `${scope}|${page}` : null,
    (signal) => financeAnalyticsApi.getUnsettledOrders(storeId!, { ...filter, page, limit: PAGE_LIMIT }, signal),
    { errorText: 'Kutilayotgan buyurtmalarni yuklab bo‘lmadi', scope }
  );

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

  const currentYear = Number(getTashkentTodayIso().slice(0, 4));
  const years = Array.from({ length: currentYear - FIRST_YEAR + 1 }, (_, i) => currentYear - i);
  const filtered = Boolean(search) || status !== 'all';
  const summary = data?.summary;
  const label = periodLabel(settlementPeriod);
  const cells = summary
    ? [
        { label: 'Mahsulotlar summasi', value: summary.gross_amount, sign: '' },
        { label: 'Platforma xizmat haqi', value: summary.platform_fee, sign: '-' },
        { label: 'Chegirma', value: summary.discount_amount, sign: '-' },
        { label: 'Qisman to‘langan', value: summary.paid_amount, sign: '-' },
      ].filter((cell) => cell.value !== undefined)
    : [];

  return (
    <AppShell
      mode="stack"
      title="Kutilayotgan to‘lovlar"
      subtitle={`${store.name} • ${label}`}
      headerBadge={
        summary && (
          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
            {summary.unsettled_orders_count} ta
          </span>
        )
      }
    >
      <div className="flex flex-col gap-4 pb-10 max-w-3xl mx-auto">
        <div className="flex flex-wrap gap-2">
          <select
            aria-label="Yil"
            value={settlementPeriod.year}
            onChange={(e) =>
              setSettlementPeriod(
                e.target.value === 'all'
                  ? { year: 'all', month: 'all' }
                  : { year: Number(e.target.value), month: settlementPeriod.month }
              )
            }
            className={selectClass}
          >
            <option value="all">Barcha yillar</option>
            {years.map((year) => (
              <option key={year} value={year}>
                {year}
              </option>
            ))}
          </select>
          <select
            aria-label="Oy"
            disabled={settlementPeriod.year === 'all'}
            value={settlementPeriod.month}
            onChange={(e) =>
              setSettlementPeriod({
                year: settlementPeriod.year,
                month: e.target.value === 'all' ? 'all' : Number(e.target.value),
              })
            }
            className={`${selectClass} disabled:opacity-50`}
          >
            <option value="all">Barcha oylar</option>
            {UZ_MONTH_NAMES.map((name, i) => (
              <option key={name} value={i + 1}>
                {name}
              </option>
            ))}
          </select>
          <select
            aria-label="To‘lov holati"
            value={status}
            onChange={(e) => setStatus(e.target.value as UnsettledStatus)}
            className={selectClass}
          >
            <option value="all">Barcha holatlar</option>
            <option value="unpaid">To‘lanmagan</option>
            <option value="partially_paid">Qisman to‘langan</option>
          </select>
          <select
            aria-label="Saralash"
            value={sort}
            onChange={(e) => setSort(e.target.value as UnsettledSort)}
            className={selectClass}
          >
            <option value="newest">Avval yangilari</option>
            <option value="oldest">Avval eskilari</option>
            <option value="amount_desc">Yuqori summa</option>
            <option value="amount_asc">Past summa</option>
          </select>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buyurtma raqami"
            aria-label="Buyurtma raqami bo‘yicha qidirish"
            className="h-11 flex-1 min-w-[160px] px-4 rounded-xl text-sm bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border border-surface-container dark:border-slate-800"
          />
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={reload} />}
        {!data ? (
          !error && <ListRowSkeleton rows={5} />
        ) : (
          <>
            {summary && (
              <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-amber-500/30">
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Do‘konga o‘tkazilishi kerak ({label}
                  {filtered ? ', filtr bo‘yicha' : ''})
                </div>
                <div className="mt-1 text-3xl font-bold text-on-surface dark:text-white tabular-nums">
                  {formatSum(summary.total_pending_amount)} <span className="text-base font-semibold">so‘m</span>
                </div>
                {cells.length > 0 && (
                  <dl className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {cells.map((cell) => (
                      <div key={cell.label}>
                        <dt className="text-[11px] text-on-surface-variant dark:text-slate-400">{cell.label}</dt>
                        <dd className="text-sm font-semibold text-on-surface dark:text-white tabular-nums">
                          {cell.value ? cell.sign : ''}
                          {formatSum(cell.value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                )}
              </section>
            )}

            {data.items.length === 0 ? (
              <EmptyStateCard
                icon={filtered ? 'search_off' : 'task_alt'}
                title={filtered ? 'Filtrga mos buyurtma topilmadi' : 'Kutilayotgan to‘lov yo‘q'}
                description={
                  filtered
                    ? 'Qidiruv yoki holat filtrini o‘zgartiring.'
                    : `${label} uchun platforma to‘lovini kutayotgan buyurtma yo‘q.`
                }
              />
            ) : (
              <div className={`flex flex-col gap-2.5 ${isLoading ? 'opacity-50' : ''}`}>
                {data.items.map((o) => (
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
                        {o.platform_fee > 0 &&
                          `, platforma haqi ${formatSum(o.platform_fee)}${
                            formatRate(o.platform_fee_percent) && ` (${formatRate(o.platform_fee_percent)})`
                          }`}
                        {!!o.discount_amount && `, chegirma ${formatSum(o.discount_amount)}`}
                        {o.paid_amount > 0 && `, qisman to‘langan ${formatSum(o.paid_amount)}`}
                      </div>
                    </div>
                    <div className="text-sm font-bold text-amber-700 dark:text-amber-400 tabular-nums shrink-0">
                      {formatSum(o.net_payable_amount)} so‘m
                    </div>
                  </button>
                ))}
              </div>
            )}

            <Pager info={data.pagination} disabled={isLoading} onPage={(next) => setPageState({ scope, page: next })} />

            <ExportButtons
              endpoint={`/api/v1/stores/${store.id}/finance/unsettled-orders/export`}
              query={filter}
              filename={`kutilayotgan-buyurtmalar-${settlementPeriod.year}-${settlementPeriod.month}`}
              disabled={data.pagination.total_items === 0}
            />
          </>
        )}
      </div>
    </AppShell>
  );
};
