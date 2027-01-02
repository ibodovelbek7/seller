import React, { useState } from 'react';
import { formatSum } from '../../data/seedData';
import { unitFromPack } from '../../utils/warehouseHelpers';

const input =
  'w-full h-10 px-3 rounded-xl border border-outline-variant/60 dark:border-slate-700 bg-surface-container-lowest dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:border-primary';

/** Qadoq narxi bir birlik tannarxi o‘rniga yozilib ketmasin: bo‘lishni forma bajaradi. */
export const PackPrice: React.FC<{ unit: string; onApply: (unitCost: number) => void }> = ({ unit, onApply }) => {
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState('');
  const [count, setCount] = useState('');
  const result = unitFromPack(Number(price), Number(count));
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-[11px] font-semibold text-primary dark:text-emerald-400 hover:underline cursor-pointer">
        Qadoq narxidan hisoblash
      </button>
    );
  }
  return (
    <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-2 text-[11px]">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span>Qadoq narxi (so‘m)</span>
          <input type="number" min={0} step="any" value={price} onChange={(e) => setPrice(e.target.value)} className={input} />
        </label>
        <label className="space-y-1">
          <span>Ichida necha {unit}</span>
          <input type="number" min={0} step="any" value={count} onChange={(e) => setCount(e.target.value)} className={input} />
        </label>
      </div>
      <button
        type="button"
        disabled={result === null}
        onClick={() => {
          onApply(result!);
          setOpen(false);
        }}
        className="w-full min-h-9 px-2 rounded-lg bg-primary/10 text-primary dark:text-emerald-400 font-bold disabled:opacity-40 cursor-pointer"
      >
        {result === null ? 'Ikkala sonni kiriting' : `1 ${unit}: ${formatSum(result)} so‘m. Qo‘yish`}
      </button>
    </div>
  );
};
