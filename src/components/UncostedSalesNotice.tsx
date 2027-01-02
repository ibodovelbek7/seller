import React from 'react';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { UncostedSalesDto } from '../services/financeAnalyticsApi';
import { formatQuantityWithUnit } from '../utils/orderItems';

/** Foydaga kirmagan savdo va tannarxi kiritilishi kerak bo‘lgan mahsulotlar. */
export const UncostedSalesNotice: React.FC<{ uncosted: UncostedSalesDto }> = ({ uncosted }) => {
  const { navigate } = useApp();
  if (!uncosted.products.length) return null;
  const toPrice = uncosted.products.filter((p) => !p.has_cost_now);
  const pricedLater = uncosted.products.filter((p) => p.has_cost_now);
  const list = (products: UncostedSalesDto['products']) => (
    <ul className="divide-y divide-amber-200/70 dark:divide-amber-900/50">
      {products.map((p) => (
        <li key={`${p.product_id}-${p.name}`} className="py-2 flex items-center justify-between gap-3">
          <span className="font-semibold min-w-0 break-words">
            {p.name ?? 'Nomsiz mahsulot'}
            <span className="font-normal"> · {formatQuantityWithUnit(p.quantity, p.sale_unit)}</span>
          </span>
          <span className="tabular-nums whitespace-nowrap">{formatSum(p.revenue)} so‘m</span>
        </li>
      ))}
    </ul>
  );
  return (
    <section className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-900/60 text-xs text-amber-900 dark:text-amber-200 space-y-3">
      <p className="font-bold">
        {formatSum(uncosted.revenue)} so‘mlik savdoning tannarxi yo‘q, shuning uchun uning foydasi hisobga kirmagan
      </p>
      {toPrice.length > 0 && (
        <div>
          <p>Shu mahsulotlarning tannarxini belgilang:</p>
          {list(toPrice)}
          <button type="button" onClick={() => navigate('warehouse')} className="mt-1 font-bold underline cursor-pointer">
            Omborga o‘tish
          </button>
        </div>
      )}
      {pricedLater.length > 0 && (
        <div>
          <p>Tannarxi savdodan keyin kiritilgan. Yangi savdolari foydaga qo‘shiladi:</p>
          {list(pricedLater)}
        </div>
      )}
    </section>
  );
};
