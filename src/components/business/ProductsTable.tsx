import React, { useState } from 'react';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useServerData } from '../../hooks/useServerData';
import { businessApi, type BusinessProduct, type BusinessSelection, type ProductSort, type ProductStatus } from '../../services/businessApi';
import { businessPath, businessQuery, money, percentText } from '../../utils/business';
import { formatDateShort } from '../../utils/dateFormat';
import { formatQuantityWithUnit } from '../../utils/orderItems';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { ExportButtons } from '../ExportButtons';
import { Pager } from '../Pager';
import { ListRowSkeleton } from '../Skeleton';
import { unitTitle } from './Insights';
import { chip, Empty, field, muted, ProductImage, tone, usePage } from './ui';

const STATUSES: Array<{ id: ProductStatus; label: string }> = [
  { id: 'all', label: 'Hammasi' },
  { id: 'sold', label: 'Sotilgan' },
  { id: 'loss', label: 'Zararli' },
  { id: 'missing_cost', label: 'Tannarxsiz' },
  { id: 'low_stock', label: 'Tugayotgan' },
  { id: 'slow', label: 'Sekin sotiladigan' },
  { id: 'unsold', label: 'Sotilmagan' },
];

const COLUMNS: Array<{ label: string; sort?: ProductSort; cell: (p: BusinessProduct) => React.ReactNode }> = [
  { label: 'Sotilgan', cell: (p) => formatQuantityWithUnit(p.sold_quantity, p.sale_unit) },
  { label: 'Savdolar', cell: (p) => p.sales_count },
  { label: 'Qaytgan', sort: 'returned', cell: (p) => (p.returned_quantity ? formatQuantityWithUnit(p.returned_quantity, p.sale_unit) : '—') },
  { label: 'Sof miqdor', sort: 'quantity', cell: (p) => <b>{formatQuantityWithUnit(p.quantity, p.sale_unit)}</b> },
  {
    label: 'Qaytarish foizi',
    sort: 'refund_percent',
    cell: (p) => (p.refund_percent ? `${percentText(p.refund_percent)}${p.small_sample ? ' (namuna kam)' : ''}` : '—'),
  },
  {
    label: 'Hozirgi narx',
    cell: (p) => (p.price_min === p.price_max ? money(p.price) : `${money(p.price_min)} – ${money(p.price_max)}`),
  },
  { label: 'Hozirgi tannarx', cell: (p) => (p.unit_cost === null ? 'yo‘q' : money(p.unit_cost)) },
  { label: 'Sotilgandagi tannarx', cell: (p) => (p.average_sale_cost === null ? 'yo‘q' : money(p.average_sale_cost)) },
  { label: 'Sof savdo', sort: 'revenue', cell: (p) => <b>{money(p.net_sales)}</b> },
  { label: 'Chegirma', cell: (p) => (p.discounts ? money(p.discounts) : '—') },
  { label: 'Jami tannarx', sort: 'cogs', cell: (p) => money(p.cogs) },
  { label: 'Komissiya', cell: (p) => (p.commission ? money(p.commission) : '—') },
  {
    label: 'Foyda',
    sort: 'profit',
    cell: (p) => (
      <b className={tone(p.product_profit)}>
        {money(p.product_profit)}
        {!p.profit_complete && p.product_profit !== null && ' (qisman)'}
      </b>
    ),
  },
  { label: 'Marja', sort: 'margin', cell: (p) => percentText(p.margin_percent) },
  { label: 'Birlik foydasi', sort: 'profit_per_unit', cell: (p) => money(p.profit_per_unit) },
  { label: 'Tannarxsiz savdo', sort: 'uncosted', cell: (p) => (p.uncosted_sales ? money(p.uncosted_sales) : '—') },
  { label: 'Qoldiq', sort: 'stock', cell: (p) => (p.remaining_quantity === null ? '—' : `${formatQuantityWithUnit(p.remaining_quantity, p.sale_unit)}${p.stock_shared ? ' (umumiy)' : ''}`) },
  { label: 'Necha kunga yetadi', sort: 'stock_days', cell: (p) => (p.stock_days_left === null ? '—' : `${Math.round(p.stock_days_left)} kun`) },
  { label: 'Aylanish', sort: 'turnover', cell: (p) => (p.turnover === null ? '—' : `${p.turnover} marta`) },
  {
    label: 'Oxirgi savdo',
    sort: 'last_sold',
    cell: (p) => (p.last_sold_at ? `${formatDateShort(p.last_sold_at)}${p.days_unsold ? ` (${p.days_unsold} kun oldin)` : ''}` : 'sotilmagan'),
  },
];

export interface ListStart {
  search?: string;
  status?: ProductStatus;
  sort?: ProductSort;
  order?: 'asc' | 'desc';
}

export const ProductsTable: React.FC<{
  selection: BusinessSelection;
  start?: ListStart;
  onProduct: (p: { product_id: number; store_id: number; name: string | null }) => void;
}> = ({ selection, start, onProduct }) => {
  const [status, setStatus] = useState<ProductStatus>(start?.status ?? 'all');
  const [sort, setSort] = useState<ProductSort>(start?.sort ?? 'revenue');
  const [order, setOrder] = useState<'asc' | 'desc'>(start?.order ?? 'desc');
  const [unit, setUnit] = useState('');
  const [search, setSearch] = useState(start?.search ?? '');
  const term = useDebouncedValue(search.trim());
  const base = JSON.stringify(selection);
  const scope = [base, status, sort, order, unit, term].join('|');
  const [page, setPage] = usePage(scope);
  const list = { status, sort, order, sale_unit: unit || undefined, search: term || undefined };
  const { data, error, isLoading, reload } = useServerData(
    `${scope}|${page}`,
    (signal) => businessApi.products(selection, { ...list, page, limit: 20 }, signal),
    { errorText: 'Mahsulotlarni yuklab bo‘lmadi', scope: base }
  );

  const choose = (by: ProductSort) => {
    setOrder(sort === by && order === 'desc' ? 'asc' : 'desc');
    setSort(by);
  };
  const pick = (next: ProductStatus) => {
    setStatus(next);
    if (next === 'loss') {
      setSort('profit');
      setOrder('asc');
    } else if (next === 'missing_cost') {
      setSort('uncosted');
      setOrder('desc');
    } else if (next === 'slow') {
      setSort('stock_value');
      setOrder('desc');
    }
  };

  return (
    <div className="space-y-3 min-w-0">
      <div className="flex gap-1.5 overflow-x-auto">
        {STATUSES.map((s) => (
          <button key={s.id} type="button" aria-pressed={status === s.id} className={chip(status === s.id)} onClick={() => pick(s.id)}>
            {s.label}
            {data && ` ${data.counts[s.id]}`}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Nomi, shtrix-kod yoki SKU"
          aria-label="Mahsulot qidirish"
          className={`${field} flex-1 min-w-[180px]`}
        />
        {(unit || (data?.units.length ?? 0) > 1) && (
          <select aria-label="Birlik" value={unit} onChange={(e) => setUnit(e.target.value)} className={field}>
            <option value="">Barcha birliklar</option>
            {(data?.units ?? [unit]).map((u) => (
              <option key={u} value={u}>
                {unitTitle(u)}
              </option>
            ))}
          </select>
        )}
        <ExportButtons
          endpoint={`${businessPath(selection.storeId)}/export`}
          query={{ ...businessQuery(selection), ...list }}
          filename="biznes-tahlil"
          formats={['xlsx']}
        />
      </div>
      {sort === 'quantity' && !unit && (data?.units.length ?? 0) > 1 && (
        <p className={`text-xs ${muted}`}>
          Ro‘yxatda har xil birliklar bor. Miqdorni to‘g‘ri solishtirish uchun bitta birlikni tanlang.
        </p>
      )}
      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {!data && isLoading && <ListRowSkeleton rows={4} />}
      {data && !data.items.length && <Empty>Bu filtrga mos mahsulot yo‘q.</Empty>}
      {data && data.items.length > 0 && (
        <div className={`overflow-x-auto ${isLoading ? 'opacity-60' : ''}`}>
          <table className="w-full text-xs tabular-nums whitespace-nowrap">
            <thead className={muted}>
              <tr>
                <th className="sticky left-0 z-10 bg-surface-container-lowest dark:bg-slate-900 text-left py-2 font-medium">
                  <button type="button" className="cursor-pointer" onClick={() => choose('name')}>
                    Mahsulot{sort === 'name' ? (order === 'desc' ? ' ↓' : ' ↑') : ''}
                  </button>
                </th>
                {COLUMNS.map((c) => (
                  <th key={c.label} className="text-right py-2 pl-4 font-medium" aria-sort={c.sort === sort ? (order === 'desc' ? 'descending' : 'ascending') : undefined}>
                    {c.sort ? (
                      <button type="button" onClick={() => choose(c.sort!)} className={`cursor-pointer ${sort === c.sort ? 'font-bold text-on-surface dark:text-white' : ''}`}>
                        {c.label}
                        {sort === c.sort ? (order === 'desc' ? ' ↓' : ' ↑') : ''}
                      </button>
                    ) : (
                      c.label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container dark:divide-slate-800">
              {data.items.map((p) => (
                <tr key={p.product_id} onClick={() => onProduct(p)} className="cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800">
                  <td className="sticky left-0 bg-surface-container-lowest dark:bg-slate-900 py-2 pr-2">
                    <button type="button" className="flex items-center gap-2 text-left cursor-pointer w-40 sm:w-64 whitespace-normal">
                      <ProductImage src={p.image_url} name={p.name} />
                      <span className="min-w-0">
                        <b className="block break-words">{p.name ?? 'Nomsiz mahsulot'}</b>
                        <span className={`block text-[11px] break-words ${muted}`}>
                          {[p.category, p.barcode, p.sku].filter(Boolean).join(' · ')}
                        </span>
                        {p.cards.length > 1 && (
                          <span className={`block text-[11px] ${muted}`}>{p.cards.length} ta kartochka, ombori bitta hisobda</span>
                        )}
                      </span>
                    </button>
                  </td>
                  {COLUMNS.map((c) => (
                    <td key={c.label} className="text-right pl-4">
                      {c.cell(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-surface-container dark:border-slate-700 font-bold">
                <td className="sticky left-0 bg-surface-container-lowest dark:bg-slate-900 py-2">Jami ({data.pagination.total_items} ta)</td>
                {COLUMNS.map((c) => (
                  <td key={c.label} className="text-right pl-4">
                    {c.sort === 'revenue' && money(data.totals.net_sales)}
                    {c.sort === 'cogs' && money(data.totals.cogs)}
                    {c.label === 'Chegirma' && money(data.totals.discounts)}
                    {c.label === 'Komissiya' && money(data.totals.commission)}
                    {c.sort === 'profit' && <span className={tone(data.totals.product_profit)}>{money(data.totals.product_profit)}</span>}
                    {c.sort === 'margin' && percentText(data.totals.product_margin_percent)}
                    {c.sort === 'uncosted' && money(data.totals.uncosted_sales)}
                    {c.sort === 'stock' && `${money(data.stock.value)} so‘mlik`}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      )}
      <Pager info={data?.pagination} onPage={setPage} disabled={isLoading} />
    </div>
  );
};
