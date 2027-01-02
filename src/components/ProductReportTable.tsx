import React from 'react';
import { formatSum } from '../data/seedData';
import type {
  ProductReportDto,
  ProductReportPeriod,
  ProductReportRowDto,
  ProductReportSort,
} from '../services/financeAnalyticsApi';
import { formatDateShort } from '../utils/dateFormat';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { costWhenSold, type SortChoice } from '../utils/productReport';
import { ProductSalesDetail, ProfitText } from './ProductSalesDetail';
import { SafeImage } from './SafeImage';

const COLUMNS: Array<{ id: ProductReportSort; label: string; width: string }> = [
  { id: 'price', label: 'Narxi', width: 'min-w-[78px]' },
  { id: 'cost', label: 'Tannarxi', width: 'min-w-[112px]' },
  { id: 'quantity', label: 'Sotilgan', width: 'min-w-[82px]' },
  { id: 'stock', label: 'Qoldiq', width: 'min-w-[82px]' },
  { id: 'revenue', label: 'Tushum', width: 'min-w-[92px]' },
  { id: 'profit', label: 'Foyda / zarar', width: 'min-w-[108px]' },
  { id: 'margin', label: 'Marja', width: 'min-w-[64px]' },
];

const line = 'border-b border-r last:border-r-0 border-surface-container dark:border-slate-800';
const head = `${line} sticky top-0 bg-surface-container-low dark:bg-slate-800 p-0 font-semibold`;
const number = `${line} px-2.5 py-2 text-right whitespace-nowrap tabular-nums`;
const dash = <span className="text-outline">—</span>;
const money = (value: number) => `${value < 0 ? '−' : ''}${formatSum(Math.abs(value))}`;

function rowNote(row: ProductReportRowDto): string {
  const parts = [];
  if (row.product_ids && row.product_ids.length > 1) parts.push(`${row.product_ids.length} ta karta birga`);
  if (!row.status.sold) parts.push(row.last_sold_at ? `Oxirgi sotuv: ${formatDateShort(row.last_sold_at)}` : 'Hech qachon sotilmagan');
  if (row.sold_in_sets_quantity > 0)
    parts.push(`Set ichida ${formatQuantityWithUnit(row.sold_in_sets_quantity, row.sale_unit)}`);
  if (!row.is_active) parts.push('O‘chirilgan');
  return parts.join(' · ');
}

/** Excel kabi jadval: sarlavha, mahsulot nomi va jami qator aylantirganda ham ko‘rinib turadi. */
export const ProductReportTable: React.FC<{
  storeId: string;
  data: ProductReportDto;
  query: { period: ProductReportPeriod; from?: string; to?: string };
  sort: SortChoice;
  busy: boolean;
  openId: number | null;
  onOpen: (id: number | null) => void;
  onSort: (by: ProductReportSort) => void;
}> = ({ storeId, data, query, sort, busy, openId, onOpen, onSort }) => {
  const [sortBy, order] = sort.split(':');
  const first = (data.pagination.current_page - 1) * data.pagination.limit;
  const { totals } = data;

  const sortHead = (id: ProductReportSort, label: string, left = false) => (
    <button
      type="button"
      onClick={() => onSort(id)}
      className={`w-full h-11 px-2.5 flex items-center gap-1 whitespace-nowrap cursor-pointer hover:text-primary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
        left ? '' : 'justify-end'
      } ${sortBy === id ? 'text-primary dark:text-emerald-400' : ''}`}
    >
      {label}
      {sortBy === id && (
        <span aria-hidden="true" className="material-symbols-outlined !text-[15px] leading-none">
          {order === 'asc' ? 'arrow_upward' : 'arrow_downward'}
        </span>
      )}
    </button>
  );
  const ariaSort = (id: ProductReportSort) =>
    sortBy === id ? (order === 'asc' ? 'ascending' : 'descending') : 'none';

  return (
    <div
      aria-busy={busy}
      className={`max-h-[75vh] overflow-auto [container-type:inline-size] rounded-2xl border border-surface-container dark:border-slate-800 bg-surface-container-lowest dark:bg-slate-900 transition-opacity ${
        busy ? 'opacity-60' : ''
      }`}
    >
      <table className="w-full border-separate border-spacing-0 text-[13px] text-on-surface dark:text-white">
        <thead className="text-xs text-on-surface-variant dark:text-slate-300">
          <tr>
            <th scope="col" className={`${head} z-20 hidden sm:table-cell min-w-9 text-center`}>
              №
            </th>
            <th scope="col" aria-sort={ariaSort('name')} className={`${head} z-30 left-0`}>
              {sortHead('name', 'Mahsulot', true)}
            </th>
            {COLUMNS.map((c) => (
              <th key={c.id} scope="col" aria-sort={ariaSort(c.id)} className={`${head} z-20 ${c.width}`}>
                {sortHead(c.id, c.label)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.items.map((row, index) => {
            const open = openId === row.product_id;
            const note = rowNote(row);
            const overpriced = row.unit_cost !== null && row.unit_cost > row.price;
            const soldCost = costWhenSold(row);
            const idle = row.sales_count === 0 && row.revenue === 0;
            const tint = row.status.loss
              ? 'bg-red-50 dark:bg-red-950'
              : 'bg-surface-container-lowest dark:bg-slate-900 group-hover:bg-surface-container-low dark:group-hover:bg-slate-800';
            return (
              <React.Fragment key={row.product_id}>
                <tr onClick={() => onOpen(open ? null : row.product_id)} className="group cursor-pointer">
                  <td className={`${line} ${tint} hidden sm:table-cell text-center text-xs text-outline tabular-nums`}>
                    {first + index + 1}
                  </td>
                  <th scope="row" className={`${line} ${tint} sticky left-0 z-10 p-0 text-left font-normal`}>
                    <button
                      type="button"
                      aria-expanded={open}
                      className="w-[196px] sm:w-full sm:min-w-[228px] px-3 py-2 flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
                    >
                      <span className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg overflow-hidden shrink-0 bg-white border border-surface-container dark:border-slate-700">
                        <SafeImage src={row.image_url} alt="" className="w-full h-full object-contain" fallbackIcon="inventory_2" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="font-semibold leading-snug line-clamp-2">
                          {row.name || `Mahsulot #${row.product_id}`}
                        </span>
                        {note && <span className="block text-[11px] text-on-surface-variant dark:text-slate-400">{note}</span>}
                      </span>
                      <span aria-hidden="true" className="material-symbols-outlined text-[18px] text-outline shrink-0">
                        {open ? 'expand_less' : 'expand_more'}
                      </span>
                    </button>
                  </th>
                  <td className={`${number} ${tint}`}>
                    {row.price_min !== undefined && row.price_max !== undefined && row.price_min !== row.price_max
                      ? `${formatSum(row.price_min)} – ${formatSum(row.price_max)}`
                      : formatSum(row.price)}
                  </td>
                  <td
                    className={`${number} ${tint} ${overpriced ? 'text-error font-semibold' : ''}`}
                    title={overpriced ? 'Tannarxi sotuv narxidan yuqori' : undefined}
                  >
                    {row.unit_cost === null ? (
                      <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-300">kiritilmagan</span>
                    ) : (
                      formatSum(row.unit_cost)
                    )}
                    {soldCost !== null && (
                      <span
                        className={`block text-[11px] font-normal ${
                          soldCost === 'unknown' ? 'text-amber-700 dark:text-amber-300' : 'text-on-surface-variant dark:text-slate-400'
                        }`}
                        title="Foyda sotilgan paytdagi tannarx bilan hisoblangan"
                      >
                        {soldCost === 'unknown' ? 'sotilganda yo‘q edi' : `sotilganda ${formatSum(soldCost)}`}
                      </span>
                    )}
                  </td>
                  <td className={`${number} ${tint}`}>
                    {row.sold_quantity ? formatQuantityWithUnit(row.sold_quantity, row.sale_unit) : dash}
                  </td>
                  <td
                    className={`${number} ${tint} ${row.remaining_quantity === 0 ? 'text-error font-semibold' : ''}`}
                    title={row.remaining_quantity === null ? 'Omborga bog‘lanmagan' : undefined}
                  >
                    {row.remaining_quantity === null ? dash : formatQuantityWithUnit(row.remaining_quantity, row.sale_unit)}
                  </td>
                  <td className={`${number} ${tint} font-semibold`}>{idle ? dash : money(row.revenue)}</td>
                  <td className={`${number} ${tint}`}>{idle ? dash : <ProfitText figures={row} className="font-bold" />}</td>
                  <td className={`${number} ${tint}`}>
                    {row.margin_percent === null ? dash : `${String(Math.round(row.margin_percent)).replace('-', '−')}%`}
                  </td>
                </tr>
                {open && (
                  <tr>
                    <td colSpan={COLUMNS.length + 2} className="p-0 border-b border-surface-container dark:border-slate-800">
                      <div className="sticky left-0 w-[100cqw]">
                        <ProductSalesDetail storeId={storeId} productId={row.product_id} query={query} range={data.period} />
                      </div>
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
        <tfoot className="font-bold">
          <tr className="[&>*]:sticky [&>*]:bottom-0 [&>*]:z-10 [&>*]:bg-emerald-50 dark:[&>*]:bg-emerald-950 [&>*]:border-b-0 [&>*]:border-t">
            <td className={`${line} hidden sm:table-cell`} />
            <th scope="row" className={`${line} !z-20 left-0 px-3 py-3 text-left font-bold`}>
              Jami: {totals.products_count} ta
            </th>
            <td className={number} />
            <td className={number} />
            <td className={number} />
            <td className={number} />
            <td className={number}>{money(totals.revenue)}</td>
            <td
              className={`${number} ${totals.known_profit < 0 ? 'text-error' : 'text-emerald-700 dark:text-emerald-400'}`}
              title={totals.missing_cost_count ? `${totals.missing_cost_count} ta mahsulotning tannarxsiz sotuvlari kirmagan` : undefined}
            >
              {money(totals.known_profit)}
            </td>
            <td className={number} />
          </tr>
        </tfoot>
      </table>
    </div>
  );
};
