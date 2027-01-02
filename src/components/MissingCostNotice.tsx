import React from 'react';
import { useApp } from '../context/AppContext';

export interface MissingCostProduct {
  product_id: number | null;
  name: string;
  lines: number;
}

/** Foydaga kirmagan savdoni aniq mahsulotlar bilan ko‘rsatadi. */
export const MissingCostNotice: React.FC<{ products?: MissingCostProduct[] }> = ({ products }) => {
  const { navigate } = useApp();
  if (!products?.length) return null;
  return (
    <section className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 space-y-2">
      <p className="font-bold">
        Tannarxi yo‘q savdo foydaga kirmagan. Shu {products.length} ta mahsulotning tannarxini omborda kiriting
      </p>
      <ul className="flex flex-wrap gap-1.5">
        {products.map((p) => (
          <li key={`${p.product_id}-${p.name}`} className="px-2.5 py-1 rounded-lg bg-white/70 dark:bg-slate-900/60">
            {p.name} ({p.lines} marta sotilgan)
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => navigate('warehouse')} className="font-bold underline cursor-pointer">
        Omborga o‘tish
      </button>
    </section>
  );
};
