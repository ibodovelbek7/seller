import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ProductReportTable } from '../components/ProductReportTable';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import {
  financeAnalyticsApi,
  type ProductReportPeriod,
  type ProductReportSort,
  type ProductReportStatus,
} from '../services/financeAnalyticsApi';
import { formatPeriodRange } from '../utils/analyticsPeriod';
import { defaultSort, periodQuery, REPORT_PERIODS, SORT_CHOICES, toggleSort, type SortChoice } from '../utils/productReport';
import { getTashkentTodayIso } from '../utils/expenseMeta';

const card =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/80 dark:border-slate-800';
const field =
  'h-11 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs text-on-surface dark:text-white';
const chip = (on: boolean) =>
  `h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
    on
      ? 'bg-primary text-on-primary'
      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:text-on-surface'
  }`;

const PAGE_SIZE = 50;
const money = (value: number) => `${value < 0 ? '−' : ''}${formatSum(Math.abs(value))}`;

export const ProductAnalyticsScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId);
  const today = getTashkentTodayIso();

  const [period, setPeriod] = useState<ProductReportPeriod>('month');
  const [from, setFrom] = useState(`${today.slice(0, 8)}01`);
  const [to, setTo] = useState(today);
  const [status, setStatus] = useState<ProductReportStatus>('all');
  const [sort, setSort] = useState<SortChoice>('revenue:desc');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<number | null>(null);
  const term = useDebouncedValue(search.trim());

  const query = periodQuery(period, from, to);
  const scope = store && query ? [store.id, period, query.from, query.to].join(':') : '';
  const { data, error, isLoading, reload } = useServerData(
    store && query ? [scope, status, sort, page, term].join(':') : null,
    (signal) => {
      const [by, order] = sort.split(':') as [ProductReportSort, 'asc' | 'desc'];
      return financeAnalyticsApi.getProductReport(
        store!.id,
        { ...query!, status, sort: by, order, page, limit: PAGE_SIZE, search: term || undefined },
        signal
      );
    },
    { errorText: 'Mahsulotlar analitikasini yuklab bo‘lmadi', scope }
  );

  /** Har qanday filtr birinchi sahifadan boshlanadi. */
  const change = (apply: () => void) => {
    apply();
    setPage(1);
    setOpenId(null);
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Mahsulotlar analitikasi" subtitle="Do‘kon tanlanmagan">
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

  const summary = data?.summary;
  const tabs: Array<{ id: ProductReportStatus; label: string; count?: number }> = [
    { id: 'all', label: 'Hammasi', count: summary?.products_count },
    { id: 'sold', label: 'Sotilgan', count: summary?.sold_count },
    { id: 'unsold', label: 'Sotilmayotganlar', count: summary?.unsold_count },
    { id: 'missing_cost', label: 'Tannarxsiz', count: summary?.missing_cost_count },
    { id: 'loss', label: 'Zararda', count: summary?.loss_count },
  ];

  return (
    <AppShell mode="stack" title="Mahsulotlar analitikasi" subtitle={store.name}>
      <div className="space-y-5 pb-12">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {REPORT_PERIODS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  aria-pressed={period === p.id}
                  onClick={() => change(() => setPeriod(p.id))}
                  className={chip(period === p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            {data && (
              <span className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                {formatPeriodRange(data.period.from, data.period.to)}
              </span>
            )}
          </div>
          {period === 'custom' && (
            <div className="flex flex-wrap items-end gap-2.5">
              <label className="text-[11px] font-semibold text-outline flex flex-col gap-1">
                Dan
                <input type="date" value={from} max={to || undefined} onChange={(e) => change(() => setFrom(e.target.value))} className={field} />
              </label>
              <label className="text-[11px] font-semibold text-outline flex flex-col gap-1">
                Gacha
                <input type="date" value={to} min={from || undefined} onChange={(e) => change(() => setTo(e.target.value))} className={field} />
              </label>
              {!query && (
                <p className="text-xs text-error pb-2.5">
                  Ikkala sanani tanlang, boshlanishi tugashidan keyin bo‘lmasin.
                </p>
              )}
            </div>
          )}
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={reload} />}

        {summary ? (
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              { icon: 'payments', label: 'Tushum', value: money(summary.revenue), note: 'so‘m, chegirma va qaytarish ayrilgan' },
              {
                icon: 'inventory_2',
                label: 'Sotilganning tannarxi',
                value: money(summary.cost),
                note: summary.profit_data_complete
                  ? 'so‘m, sotilgan paytdagi kelish narxida'
                  : `so‘m, ${summary.missing_cost_count} ta mahsulotning tannarxsiz sotuvlari kirmagan`,
              },
              {
                icon: summary.known_profit < 0 ? 'trending_down' : 'trending_up',
                label: summary.known_profit < 0 ? 'Mahsulotlar zarari' : 'Mahsulotlar foydasi',
                value: money(summary.known_profit),
                note: summary.profit_data_complete
                  ? 'so‘m, tannarx va komissiya ayrilgan'
                  : `so‘m, ${summary.missing_cost_count} ta mahsulotning tannarxsiz sotuvlari kirmagan`,
                tone: summary.known_profit < 0 ? 'text-error' : 'text-emerald-600 dark:text-emerald-400',
              },
              {
                icon: 'shopping_basket',
                label: 'Sotilgan mahsulotlar',
                value: `${summary.sold_count} / ${summary.products_count}`,
                note: `${summary.unsold_count} ta mahsulot bu davrda sotilmagan`,
              },
            ].map((kpi) => (
              <div key={kpi.label} className={`${card} p-4`}>
                <div className="flex items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400 font-medium">
                  <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-primary dark:text-emerald-400">
                    {kpi.icon}
                  </span>
                  {kpi.label}
                </div>
                <div className={`mt-2 text-xl font-extrabold tabular-nums ${kpi.tone ?? 'text-on-surface dark:text-white'}`}>
                  {kpi.value}
                </div>
                <div className="mt-1 text-[11px] text-on-surface-variant dark:text-slate-400">{kpi.note}</div>
              </div>
            ))}
          </section>
        ) : (
          isLoading && <KpiRowSkeleton count={4} />
        )}

        <div className="space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={status === t.id}
                onClick={() =>
                  change(() => {
                    setStatus(t.id);
                    setSort(defaultSort(t.id));
                  })
                }
                className={chip(status === t.id)}
              >
                {t.label}
                {t.count !== undefined && <span className="ml-1.5 opacity-70 tabular-nums">{t.count}</span>}
              </button>
            ))}
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="search"
              value={search}
              onChange={(e) => change(() => setSearch(e.target.value))}
              placeholder="Mahsulot nomi"
              aria-label="Mahsulot qidirish"
              maxLength={100}
              className={`${field} sm:flex-1`}
            />
            <div className="flex gap-2.5">
            <select
              value={sort}
              onChange={(e) => change(() => setSort(e.target.value as SortChoice))}
              aria-label="Saralash"
              className={`${field} flex-1 min-w-0 sm:flex-none`}
            >
              {SORT_CHOICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
            {query && (
              <ExportButtons
                endpoint={`/api/v1/stores/${store.id}/analytics/products/export`}
                query={{ ...query, status, sort: sort.split(':')[0], order: sort.split(':')[1], search: term || undefined }}
                filename={`mahsulotlar-${data ? `${data.period.from}_${data.period.to}` : period}`}
                formats={['xlsx']}
                disabled={!data || data.items.length === 0}
              />
            )}
            </div>
          </div>
        </div>

        {!data ? (
          isLoading && <ListRowSkeleton rows={6} />
        ) : data.items.length === 0 ? (
          !isLoading && (
            <EmptyStateCard
              icon="inventory_2"
              title={status === 'unsold' && !term ? 'Hamma mahsulot sotilgan' : 'Mahsulot topilmadi'}
              description="Boshqa davr yoki filtrni tanlab ko‘ring."
            />
          )
        ) : (
          query && (
            <ProductReportTable
              storeId={store.id}
              data={data}
              query={query}
              sort={sort}
              busy={isLoading}
              openId={openId}
              onOpen={setOpenId}
              onSort={(by) => change(() => setSort(toggleSort(sort, by)))}
            />
          )
        )}
        <Pager
          info={data?.pagination}
          disabled={isLoading}
          onPage={(next) => {
            setPage(next);
            setOpenId(null);
          }}
        />
        <p className="text-[11px] text-on-surface-variant dark:text-slate-400">
          Foyda = tushum − tannarx − platforma komissiyasi. Ijara va ish haqi kabi do‘kon xarajatlari bu yerga kirmaydi.
        </p>
      </div>
    </AppShell>
  );
};
