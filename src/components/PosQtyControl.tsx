import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { isWeighed, unitLabel } from '../utils/posCart';

interface Props {
  productId: string;
  name: string;
  compact?: boolean;
}

/** The only quantity buttons of the till: every press goes through the shared stock and step rules. */
export const PosQtyControl: React.FC<Props> = ({ productId, name, compact }) => {
  const { posCart, updatePosCartQty, setPosCartQty } = useApp();
  const [typed, setTyped] = useState<string | null>(null);
  const item = posCart.find((line) => line.productId === productId);
  if (!item) return null;

  const commit = () => {
    if (typed === null) return;
    const qty = Number(typed.replace(',', '.'));
    if (typed.trim() && qty !== item.qty) setPosCartQty(productId, qty);
    setTyped(null);
  };
  const size = compact ? 'w-7 h-7 rounded-lg text-xs' : 'w-9 h-9 rounded-xl text-sm';

  return (
    <div className="flex items-center gap-1 shrink-0">
      <button
        type="button"
        aria-label={`${name}: kamaytirish`}
        onClick={() => updatePosCartQty(productId, -1)}
        className={`${size} bg-surface-container dark:bg-slate-800 font-bold flex items-center justify-center cursor-pointer`}
      >
        -
      </button>
      <input
        type="text"
        inputMode={isWeighed(item.unit) ? 'decimal' : 'numeric'}
        aria-label={`${name}: miqdor, ${unitLabel(item.unit)}`}
        value={typed ?? String(item.qty)}
        onFocus={(e) => e.target.select()}
        onChange={(e) => setTyped(e.target.value.replace(/[^\d.,]/g, ''))}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className={`${compact ? 'w-9 h-7' : 'w-12 h-9'} text-center text-xs font-bold tabular-nums rounded-lg bg-transparent focus:outline-none focus:ring-2 focus:ring-primary`}
      />
      <button
        type="button"
        aria-label={`${name}: ko‘paytirish`}
        onClick={() => updatePosCartQty(productId, 1)}
        className={`${size} bg-primary text-on-primary font-bold flex items-center justify-center cursor-pointer`}
      >
        +
      </button>
    </div>
  );
};
