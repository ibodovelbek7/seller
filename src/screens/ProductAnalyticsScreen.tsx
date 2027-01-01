import React, { useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { Pager } from '../components/Pager';
import { ProductSalesDetail, ProfitText } from '../components/ProductSalesDetail';
import { SafeImage } from '../components/SafeImage';
import { KpiRowSkeleton, ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import {
  financeAnalyticsApi,
  type ProductReportPeriod,
  type ProductReportRowDto,
  type ProductReportSort,
  type ProductReportStatus,
} from '../services/financeAnalyticsApi';
import { formatPeriodRange } from '../utils/analyticsPeriod';
import { formatDateShort } from '../utils/dateFormat';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { defaultSort, periodQuery, REPORT_PERIODS, SORT_CHOICES, type SortChoice } from '../utils/productReport';
import { getTashkentTodayIso } from '../utils/expenseMeta';

const card =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/80 dark:border-slate-800';
const field =
  'h-10 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs text-on-surface dark:text-white';
const chip = (on: boolean) =>
  `h-9 px-3.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
    on
      ? 'bg-primary text-on-primary'
      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:text-on-surface'
  }`;

function rowNote(row: ProductReportRowDto): string {
  const parts = [];
  if (!row.status.sold) parts.push(row.last_sold_at ? `Oxirgi sotuv: ${formatDateShort(row.last_sold_at)}` : 'Hech qachon sotilmagan');
  if (row.sold_in_sets_quantity > 0)
    parts.push(`set ichida ${formatQuantityWithUnit(row.sold_in_sets_quantity, row.sale_unit)}`);
  parts.push(
    row.remaining_quantity === null
      ? 'omborga bog‘lanmagan'
      : `qoldiq ${formatQuantityWithUnit(row.remaining_quantity, row.sale_unit)}`
  );
  if (!row.is_active) parts.push('o‘chirilgan');
  return parts.join(' · ');
}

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
        { ...query!, status, sort: by, order, page, limit: 20, search: term || undefined },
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
              { label: 'Tushum', value: formatSum(summary.revenue), note: 'so‘m, chegirma va qaytarish ayrilgan' },
              {
                label: 'Mahsulotlar foydasi',
                value: `${summary.known_profit < 0 ? '−' : ''}${formatSum(Math.abs(summary.known_profit))}`,
                note: summary.profit_data_complete
                  ? 'so‘m, tannarx va komissiya ayrilgan'
                  : `so‘m, ${summary.missing_cost_count} ta tannarxsiz mahsulot kirmagan`,
              },
              { label: 'Sotilgan', value: `${summary.sold_count} ta`, note: `${summary.products_count} ta mahsulotdan` },
              { label: 'Sotilmayotgan', value: `${summary.unsold_count} ta`, note: 'shu davrda bironta ham sotilmagan' },
            ].map((kpi) => (
              <div key={kpi.label} className={`${card} p-4`}>
                <div className="text-xs text-on-surface-variant dark:text-slate-400 font-medium">{kpi.label}</div>
                <div className="mt-2 text-xl font-extrabold text-on-surface dark:text-white tabular-nums">{kpi.value}</div>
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
            <select
              value={sort}
              onChange={(e) => change(() => setSort(e.target.value as SortChoice))}
              aria-label="Saralash"
              className={field}
            >
              {SORT_CHOICES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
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
          <section
            aria-busy={isLoading}
            className={`${card} overflow-hidden divide-y divide-surface-container dark:divide-slate-800 ${isLoading ? 'opacity-60' : ''}`}
          >
            {data.items.map((row) => {
              const open = openId === row.product_id;
              return (
                <div key={row.product_id}>
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : row.product_id)}
                    className="w-full text-left p-3.5 flex items-center gap-3 hover:bg-surface-container-low/60 dark:hover:bg-slate-800/40 cursor-pointer"
                  >
                    <div className="w-11 h-11 rounded-lg overflow-hidden shrink-0 bg-surface-container-high dark:bg-slate-800">
                      <SafeImage src={row.image_url} alt="" className="w-full h-full object-cover" fallbackIcon="inventory_2" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                        {row.name || `Mahsulot #${row.product_id}`}
                      </div>
                      <div className="text-xs text-on-surface-variant dark:text-slate-400">
                        {row.sales_count > 0 && (
                          <span className="font-semibold text-primary">
                            {formatQuantityWithUnit(row.sold_quantity, row.sale_unit)} sotildi ·{' '}
                          </span>
                        )}
                        {rowNote(row)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <div className="text-sm font-bold text-on-surface dark:text-white">{formatSum(row.revenue)}</div>
                      {(row.sales_count > 0 || row.revenue !== 0) && (
                        <div className="text-[11px]">
                          <span className="text-on-surface-variant dark:text-slate-400">Foyda: </span>
                          <ProfitText figures={row} className="font-semibold" />
                          {row.margin_percent !== null && (
                            <span className="text-on-surface-variant dark:text-slate-400"> ({String(Math.round(row.margin_percent)).replace('-', '−')}%)</span>
                          )}
                        </div>
                      )}
                    </div>
                    <span className="material-symbols-outlined text-[20px] text-outline shrink-0">
                      {open ? 'expand_less' : 'expand_more'}
                    </span>
                  </button>
                  {open && query && (
                    <ProductSalesDetail storeId={store.id} productId={row.product_id} query={query} range={data.period} />
                  )}
                </div>
              );
            })}
          </section>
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
