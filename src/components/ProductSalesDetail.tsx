import React, { useState } from 'react';
import { formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import {
  financeAnalyticsApi,
  type ProductFiguresDto,
  type ProductReportGroup,
  type ProductReportPeriod,
} from '../services/financeAnalyticsApi';
import { formatQuantityWithUnit } from '../utils/orderItems';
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
