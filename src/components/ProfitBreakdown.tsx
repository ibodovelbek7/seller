import React, { useState } from 'react';
import { ErrorRetryBanner } from './ApiStateNotice';
import { ProfitBars, profitTone, signedSum } from './ProfitBars';
import { ListRowSkeleton } from './Skeleton';
import { formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { financeAnalyticsApi, ProfitBreakdownDto, ProfitProductDto } from '../services/financeAnalyticsApi';
import { getTashkentTodayIso } from '../utils/expenseMeta';
import { formatQuantityWithUnit } from '../utils/orderItems';
import { bestAndWorst, fillProfitPoints, ProfitBy, profitDateLabel, profitRowRange, splitProducts } from '../utils/profitBreakdown';

const cardClass =
  'bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800';
const SHORT = 5;

const ProductList: React.FC<{ title: string; empty: string; products: ProfitProductDto[] }> = ({
  title,
  empty,
  products,
}) => {
  const [all, setAll] = useState(false);
  const total = products.reduce((sum, p) => sum + (p.profit ?? 0), 0);
  return (
    <div className="min-w-0">
      <div className="flex items-baseline justify-between gap-3 text-sm font-bold text-on-surface dark:text-white">
        <span>{title}</span>
        {products.length > 0 && <span className={`tabular-nums ${profitTone(total)}`}>{signedSum(total)}</span>}
      </div>
      {products.length === 0 ? (
        <p className="mt-2 text-xs text-on-surface-variant dark:text-slate-400">{empty}</p>
      ) : (
        <ul className="mt-1 divide-y divide-surface-container dark:divide-slate-800">
          {(all ? products : products.slice(0, SHORT)).map((p) => (
            <li key={p.product_id ?? 'none'} className="py-2 flex items-center justify-between gap-3 text-xs">
              <span className="min-w-0">
                <span className="block font-semibold text-on-surface dark:text-white break-words">
                  {p.name ?? 'Nomsiz mahsulot'}
                </span>
                <span className="block text-on-surface-variant dark:text-slate-400 tabular-nums">
                  {formatQuantityWithUnit(p.quantity, p.sale_unit)} · savdo {formatSum(p.sales)} · tannarx{' '}
                  {formatSum(p.cogs)}
                </span>
              </span>
              <span className={`font-bold tabular-nums whitespace-nowrap ${profitTone(p.profit ?? 0)}`}>
                {signedSum(p.profit ?? 0)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {products.length > SHORT && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="mt-1 text-xs font-bold text-primary cursor-pointer hover:underline"
        >
          {all ? 'Kamroq ko‘rsatish' : `Hammasini ko‘rsatish (${products.length} ta)`}
        </button>
      )}
    </div>
  );
};

const GainsAndLosses: React.FC<{ data: ProfitBreakdownDto }> = ({ data }) => {
  const { gains, losses, unknown } = splitProducts(data.products);
  return (
    <div className="space-y-3">
      <div className="grid md:grid-cols-2 gap-x-6 gap-y-4">
        <ProductList title="Foyda keltirganlar" empty="Foyda keltirgan mahsulot yo‘q." products={gains} />
        <ProductList title="Zarar keltirganlar" empty="Zarar keltirgan mahsulot yo‘q." products={losses} />
      </div>
      {unknown.length > 0 && (
        <p className="text-xs text-amber-800 dark:text-amber-200">
          Tannarxi yo‘q, foydasi noma’lum: {unknown.map((p) => p.name ?? 'nomsiz mahsulot').join(', ')}
        </p>
      )}
    </div>
  );
};

/** Tanlangan kun (oy) ichi: nimadan foyda, nimadan zarar va qanday xarajat bo‘lgan. */
const RowDetail: React.FC<{ storeId: string; date: string; by: ProfitBy }> = ({ storeId, date, by }) => {
  const range = profitRowRange(date, by);
  const { data, error, reload } = useServerData(
    `${storeId}:${range.from}:${range.to}`,
    (signal) => financeAnalyticsApi.getProfitBreakdown(storeId, { ...range, by }, signal),
    { errorText: 'Kun tafsilotini yuklab bo‘lmadi' }
  );
  if (error) return <ErrorRetryBanner message={error} onRetry={reload} />;
  if (!data) return <ListRowSkeleton rows={2} />;
  return (
    <div className="space-y-4">
      {data.products.length > 0 ? (
        <GainsAndLosses data={data} />
      ) : (
        <p className="text-xs text-on-surface-variant dark:text-slate-400">Savdo bo‘lmagan.</p>
      )}
      {data.expenses.length > 0 && (
        <div>
          <div className="text-sm font-bold text-on-surface dark:text-white">Xarajat va ish haqi</div>
          <ul className="mt-1 divide-y divide-surface-container dark:divide-slate-800">
            {data.expenses.map((e, index) => (
              <li key={`${e.date}-${index}`} className="py-2 flex justify-between gap-3 text-xs">
                <span className="text-on-surface dark:text-white">
                  {e.title}
                  {e.staff ? ` · ${e.staff}` : ''}
                </span>
                <span className="font-bold tabular-nums text-rose-600 dark:text-rose-400">{formatSum(-e.amount)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

/** Foyda qachon bo‘lgan (kunma-kun yoki oyma-oy) va nimadan bo‘lgan. */
export const ProfitBreakdown: React.FC<{
  storeId: string;
  range: { from: string; to: string };
  by: ProfitBy;
}> = ({ storeId, range, by }) => {
  const key = `${storeId}:${range.from}:${range.to}:${by}`;
  const [opened, setOpened] = useState<{ key: string; date: string } | null>(null);
  const selected = opened?.key === key ? opened.date : null;
  const toggle = (date: string) => setOpened(selected === date ? null : { key, date });
  const { data, error, reload } = useServerData(
    key,
    (signal) => financeAnalyticsApi.getProfitBreakdown(storeId, { ...range, by }, signal),
    { errorText: 'Kunlik foydani yuklab bo‘lmadi' }
  );
  if (error) return <ErrorRetryBanner message={error} onRetry={reload} />;
  if (!data) return <ListRowSkeleton rows={4} />;
  if (data.rows.length === 0) return null;

  const { best, worst } = bestAndWorst(data.rows);
  const unit = by === 'month' ? 'oy' : 'kun';
  return (
    <>
      <section className={`${cardClass} space-y-4`}>
        <div>
          <h3 className="text-sm font-bold text-on-surface dark:text-white">
            {by === 'month' ? 'Oyma-oy foyda va zarar' : 'Kunma-kun foyda va zarar'}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
            {best && (
              <>
                Eng foydali {unit}: {profitDateLabel(best.date, by)}{' '}
                <b className={profitTone(best.product_profit)}>{signedSum(best.product_profit)}</b>.{' '}
              </>
            )}
            {worst && (
              <>
                Eng zararli {unit}: {profitDateLabel(worst.date, by)}{' '}
                <b className={profitTone(worst.product_profit)}>{signedSum(worst.product_profit)}</b>.{' '}
              </>
            )}
            Grafikda mahsulotlar foydasi, xarajatlar alohida ustunda.
          </p>
        </div>
        <ProfitBars
          points={fillProfitPoints(data.rows, range, by, getTashkentTodayIso())}
          by={by}
          selected={selected}
          onSelect={(date) => data.rows.some((r) => r.date === date) && toggle(date)}
        />
        <div className="overflow-x-auto -mx-4 px-4">
          <table className="w-full sm:min-w-[640px] text-xs tabular-nums text-on-surface dark:text-white">
            <thead>
              <tr className="text-right text-on-surface-variant dark:text-slate-400 border-b border-surface-container dark:border-slate-800">
                {[by === 'month' ? 'Oy' : 'Kun', 'Savdo', 'Tannarx', 'Mahsulotlar foydasi', 'Xarajat va ish haqi', 'Sof foyda'].map(
                  (title, index) => (
                    <th key={title} className={`py-2 font-semibold ${index === 0 ? 'text-left' : 'pl-3'} ${
                        index === 1 || index === 2 ? 'hidden sm:table-cell' : ''
                      }`}>
                      {title}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {data.rows.map((row) => {
                const open = selected === row.date;
                return (
                  <React.Fragment key={row.date}>
                    <tr
                      onClick={() => toggle(row.date)}
                      className={`text-right cursor-pointer border-b border-surface-container/70 dark:border-slate-800/80 hover:bg-surface-container-low dark:hover:bg-slate-800/60 ${
                        open ? 'bg-surface-container-low dark:bg-slate-800/60' : ''
                      }`}
                    >
                      <td className="py-3 text-left">
                        <button
                          type="button"
                          aria-expanded={open}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggle(row.date);
                          }}
                          className="inline-flex items-center gap-1 font-semibold whitespace-nowrap cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px] text-outline">
                            {open ? 'expand_less' : 'expand_more'}
                          </span>
                          {profitDateLabel(row.date, by)}
                        </button>
                      </td>
                      <td className="hidden sm:table-cell py-3 pl-3">
                        {formatSum(row.sales)}
                        {row.uncosted_sales !== 0 && (
                          <span className="block text-[11px] text-amber-700 dark:text-amber-300">
                            {formatSum(row.uncosted_sales)} tannarxsiz
                          </span>
                        )}
                      </td>
                      <td className="hidden sm:table-cell py-3 pl-3">{formatSum(row.cogs)}</td>
                      <td className={`py-3 pl-3 font-bold ${profitTone(row.product_profit)}`}>
                        {signedSum(row.product_profit)}
                      </td>
                      <td className="py-3 pl-3">{formatSum(-(row.operating_expenses + row.payroll))}</td>
                      <td className={`py-3 pl-3 font-bold ${profitTone(row.net_profit)}`}>{signedSum(row.net_profit)}</td>
                    </tr>
                    {open && (
                      <tr>
                        <td colSpan={6} className="p-3 sm:p-4 bg-surface-container-low/60 dark:bg-slate-800/40">
                          <RowDetail storeId={storeId} date={row.date} by={by} />
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {data.products.length > 0 && (
        <section className={`${cardClass} space-y-3`}>
          <h3 className="text-sm font-bold text-on-surface dark:text-white">Nimadan foyda, nimadan zarar</h3>
          <GainsAndLosses data={data} />
        </section>
      )}
    </>
  );
};
