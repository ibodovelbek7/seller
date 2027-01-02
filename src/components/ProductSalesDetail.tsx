import React, { useState } from 'react';
import { formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import {
  financeAnalyticsApi,
  type ProductFiguresDto,
  type ProductReportDetailDto,
  type ProductReportGroup,
  type ProductReportPeriod,
} from '../services/financeAnalyticsApi';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { formatDateShort } from '../utils/dateFormat';
import { defaultGroup, pointLabel, profitView } from '../utils/productReport';
import { ErrorRetryBanner } from './ApiStateNotice';
import { ListRowSkeleton } from './Skeleton';

const GROUPS: Array<{ id: ProductReportGroup; label: string }> = [
  { id: 'day', label: 'Kunlik' },
  { id: 'week', label: 'Haftalik' },
  { id: 'month', label: 'Oylik' },
];

export const ProfitText: React.FC<{ figures: ProductFiguresDto; className?: string }> = ({
  figures,
  className = '',
}) => {
  const view = profitView(figures);
  if (view.kind === 'unknown') return <span className={`text-outline ${className}`}>Tannarxsiz</span>;
  const color = view.amount < 0 ? 'text-error' : 'text-emerald-600 dark:text-emerald-400';
  return (
    <span
      className={`${view.kind === 'partial' ? 'text-amber-700 dark:text-amber-300' : color} ${className}`}
      title={view.kind === 'partial' ? 'Faqat tannarxi ma’lum sotuvlar bo‘yicha' : undefined}
    >
      {view.kind === 'partial' ? 'qisman ' : ''}
      {view.amount < 0 ? '−' : ''}
      {formatSum(Math.abs(view.amount))}
    </span>
  );
};

const Money: React.FC<{ value: number | null }> = ({ value }) =>
  value === null ? (
    <span className="text-outline">noma’lum</span>
  ) : (
    <span className={value < 0 ? 'text-error' : ''}>
      {value < 0 ? '−' : ''}
      {formatSum(Math.abs(value))}
    </span>
  );

const BatchTable: React.FC<{ title: string; heads: string[]; rows: React.ReactNode[][] }> = ({
  title,
  heads,
  rows,
}) => (
  <div className="min-w-0 overflow-x-auto">
    <h4 className="text-xs font-bold text-on-surface dark:text-white mb-1">{title}</h4>
    <table className="w-full text-xs tabular-nums">
      <thead className="text-on-surface-variant dark:text-slate-400">
        <tr>
          {heads.map((head, i) => (
            <th key={head} className={`py-1.5 font-medium ${i ? 'pl-2 text-right' : 'text-left'}`}>
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-surface-container dark:divide-slate-800 text-on-surface dark:text-white">
        {rows.map((cells, r) => (
          <tr key={r}>
            {cells.map((cell, i) => (
              <td key={i} className={`py-1.5 ${i ? 'pl-2 text-right' : ''}`}>
                {cell}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** Kelish narxi o‘zgarganda har bir narxdan nechta sotilgani, foydasi va omborda qolgani. */
const CostBatches: React.FC<{ data: ProductReportDetailDto }> = ({ data }) => {
  const unit = data.product.sale_unit;
  const sold = data.cost_batches ?? [];
  const stock = data.stock_batches ?? [];
  if (!sold.some((b) => b.unit_cost !== null) && stock.length === 0) return null;
  return (
    <div className="space-y-2">
      <div className="grid gap-4 lg:gap-8 lg:grid-cols-2">
        {sold.length > 0 && (
          <BatchTable
            title="Kelish narxi bo‘yicha sotilgani"
            heads={['Kelish narxi', 'Sotildi', '1 tadan foyda', 'Jami foyda']}
            rows={sold.map((b) => [
              <Money value={b.unit_cost} />,
              formatQuantityWithUnit(b.sold_quantity, unit),
              <Money value={b.profit_per_unit} />,
              <Money value={b.profit} />,
            ])}
          />
        )}
        {stock.length > 0 && (
          <BatchTable
            title="Omborda qolgan partiyalar"
            heads={['Kelgan sana', 'Qoldi', 'Kelish narxi', '1 tadan foyda']}
            rows={stock.map((b) => [
              b.received_at ? formatDateShort(b.received_at) : 'Oldingi qoldiq',
              formatQuantityWithUnit(b.remaining, unit),
              <Money value={b.unit_cost} />,
              <Money value={b.expected_profit_per_unit} />,
            ])}
          />
        )}
      </div>
      <p className="text-[11px] text-on-surface-variant dark:text-slate-400">
        Avval kelgan partiya avval sotiladi. Ombordagi foyda hozirgi sotuv narxida, platforma komissiyasisiz.
      </p>
    </div>
  );
};

/** Bitta mahsulotning tanlangan davrdagi kunlik, haftalik yoki oylik savdosi. */
export const ProductSalesDetail: React.FC<{
  storeId: string;
  productId: number;
  query: { period: ProductReportPeriod; from?: string; to?: string };
  range: { from: string; to: string };
}> = ({ storeId, productId, query, range }) => {
  const [picked, setPicked] = useState<ProductReportGroup | null>(null);
  const group = picked ?? defaultGroup(range.from, range.to);
  const { data, error, isLoading, reload } = useServerData(
    [storeId, productId, query.period, query.from, query.to, group].join(':'),
    (signal) => financeAnalyticsApi.getProductReportDetail(storeId, productId, { ...query, group }, signal),
    { errorText: 'Mahsulot savdosini yuklab bo‘lmadi' }
  );
  const unit = data?.product.sale_unit;
  const points = data?.points ?? [];
  const max = Math.max(0, ...points.map((p) => p.sold_quantity));
  const active = points.filter((p) => p.sales_count > 0 || p.sold_quantity !== 0).reverse();

  return (
    <div className="p-4 space-y-4 bg-surface-container-low/60 dark:bg-slate-800/40">
      <div className="flex items-center gap-1.5">
        {GROUPS.map((g) => (
          <button
            key={g.id}
            type="button"
            aria-pressed={group === g.id}
            onClick={() => setPicked(g.id)}
            className={`h-8 px-3 rounded-lg text-xs font-semibold cursor-pointer ${
              group === g.id
                ? 'bg-primary text-on-primary'
                : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
            }`}
          >
            {g.label}
          </button>
        ))}
      </div>

      {error && <ErrorRetryBanner message={error} onRetry={reload} />}
      {isLoading && !data ? (
        <ListRowSkeleton rows={2} />
      ) : data ? (
        <>
          <dl className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            {[
              ['Sotildi', formatQuantityWithUnit(data.totals.sold_quantity, unit)],
              ['Tushum', `${formatSum(data.totals.revenue)} so‘m`],
              ['Tannarx', data.totals.cost === null ? 'To‘liq emas' : `${formatSum(data.totals.cost)} so‘m`],
              ['Platforma komissiyasi', `${formatSum(data.totals.platform_fee)} so‘m`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-on-surface-variant dark:text-slate-400">{label}</dt>
                <dd className="font-bold text-on-surface dark:text-white tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {data.totals.missing_cost_quantity !== 0 && (
            <p className="text-xs text-amber-800 dark:text-amber-200">
              {formatQuantityWithUnit(data.totals.missing_cost_quantity, unit)} tannarxsiz sotilgan, shuning
              uchun to‘liq foyda noma’lum. Omborda kelish narxini kiritsangiz, keyingi sotuvlar hisoblanadi.
            </p>
          )}

          {(data.cards?.length ?? 0) > 1 && (
            <BatchTable
              title="Kartalar bo‘yicha (ombor qoldig‘i umumiy)"
              heads={['Karta', 'Narxi', 'Sotildi', 'Tushum', 'Foyda']}
              rows={data.cards!.map((c) => [
                <>
                  {c.name || `Mahsulot #${c.product_id}`} <span className="text-outline">#{c.product_id}</span>
                  {!c.is_active && <span className="text-outline"> · o‘chirilgan</span>}
                </>,
                formatSum(c.price),
                formatQuantityWithUnit(c.sold_quantity, unit),
                formatSum(c.revenue),
                <ProfitText figures={c} />,
              ])}
            />
          )}

          <CostBatches data={data} />

          {max > 0 && (
            <div>
              <div className="flex justify-between text-[11px] text-on-surface-variant dark:text-slate-400 mb-1.5">
                <span>Sotilgan miqdor</span>
                <span className="tabular-nums">eng ko‘pi {formatQuantityWithUnit(max, unit)}</span>
              </div>
              <div className="flex items-end gap-0.5 h-28 border-b border-surface-container-high dark:border-slate-700">
                {points.map((p) => (
                  <div
                    key={p.from}
                    title={`${pointLabel(p, group)}: ${formatQuantityWithUnit(p.sold_quantity, unit)}, ${formatSum(p.revenue)} so‘m`}
                    className="flex-1 h-full flex items-end min-w-0 max-w-12"
                  >
                    <div
                      className="w-full rounded-t bg-primary/80 hover:bg-primary"
                      style={{ height: p.sold_quantity > 0 ? `${Math.max(3, (p.sold_quantity / max) * 100)}%` : 0 }}
                    />
                  </div>
                ))}
              </div>
              <div className="flex justify-between gap-2 mt-1 text-[10px] text-outline">
                <span>{pointLabel(points[0], group)}</span>
                {points.length > 1 && <span>{pointLabel(points[points.length - 1], group)}</span>}
              </div>
            </div>
          )}

          {active.length === 0 ? (
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              {data.product.sold_in_sets_quantity > 0
                ? 'Bu davrda faqat set tarkibida sotilgan, tushumi setga yozilgan.'
                : 'Bu davrda sotilmagan.'}
            </p>
          ) : (
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-xs tabular-nums">
                <thead className="text-left text-on-surface-variant dark:text-slate-400">
                  <tr>
                    <th className="py-1.5 font-medium">Sana</th>
                    <th className="py-1.5 font-medium text-right">Sotildi</th>
                    <th className="py-1.5 font-medium text-right">Tushum</th>
                    <th className="py-1.5 font-medium text-right">Foyda</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container dark:divide-slate-800">
                  {active.map((p) => (
                    <tr key={p.from} className="text-on-surface dark:text-white">
                      <td className="py-1.5 pr-2">{pointLabel(p, group)}</td>
                      <td className="py-1.5 pl-2 text-right">{formatQuantityWithUnit(p.sold_quantity, unit)}</td>
                      <td className="py-1.5 pl-2 text-right">{formatSum(p.revenue)}</td>
                      <td className="py-1.5 pl-2 text-right">
                        <ProfitText figures={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
};
