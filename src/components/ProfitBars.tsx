import React, { useState } from 'react';
import { formatSum } from '../data/seedData';
import { ProfitBy, profitDateLabel, ProfitPoint } from '../utils/profitBreakdown';

export const signedSum = (value: number) => `${value > 0 ? '+' : ''}${formatSum(value)}`;

export const profitTone = (value: number) =>
  value < 0
    ? 'text-rose-600 dark:text-rose-400'
    : value > 0
      ? 'text-emerald-700 dark:text-emerald-400'
      : 'text-on-surface-variant dark:text-slate-400';

/** Foyda noldan yuqoriga, zarar pastga chiziladi. Ustun bosilsa o‘sha kun ochiladi. */
export const ProfitBars: React.FC<{
  points: ProfitPoint[];
  by: ProfitBy;
  selected?: string | null;
  onSelect?: (date: string) => void;
}> = ({ points, by, selected, onSelect }) => {
  const [hovered, setHovered] = useState<string | null>(null);
  const top = Math.max(0, ...points.map((p) => p.profit));
  const bottom = Math.min(0, ...points.map((p) => p.profit));
  const span = top - bottom;
  if (!points.length || span === 0) {
    return (
      <p className="py-6 text-center text-xs text-on-surface-variant dark:text-slate-400">
        Bu davrda tannarxi ma’lum savdo yo‘q, shuning uchun foyda ham, zarar ham chiqmagan.
      </p>
    );
  }
  const zero = (top / span) * 100;
  const active = points.find((p) => p.date === (hovered ?? selected));
  const every = Math.ceil(points.length / 8);
  return (
    <div>
      <p className="h-5 text-xs tabular-nums text-on-surface-variant dark:text-slate-400">
        {active ? (
          <>
            {profitDateLabel(active.date, by)}:{' '}
            <b className={profitTone(active.profit)}>{signedSum(active.profit)} so‘m</b>
          </>
        ) : (
          `Eng yuqori ${signedSum(top)}, eng past ${signedSum(bottom)} so‘m`
        )}
      </p>
      <div className="relative h-40 mt-2 flex gap-0.5" onMouseLeave={() => setHovered(null)}>
        <div
          className="absolute inset-x-0 border-t border-outline/40 pointer-events-none"
          style={{ top: `${zero}%` }}
        />
        {points.map((p) => {
          const size = p.profit === 0 ? 0 : Math.max(1.5, (Math.abs(p.profit) / span) * 100);
          return (
            <button
              key={p.date}
              type="button"
              aria-label={`${profitDateLabel(p.date, by)}: ${signedSum(p.profit)} so‘m`}
              onMouseEnter={() => setHovered(p.date)}
              onFocus={() => setHovered(p.date)}
              onBlur={() => setHovered(null)}
              onClick={() => onSelect?.(p.date)}
              className={`relative flex-1 min-w-0 rounded ${onSelect ? 'cursor-pointer' : 'cursor-default'} ${
                selected === p.date ? 'bg-primary/10' : 'hover:bg-surface-container dark:hover:bg-slate-800'
              }`}
            >
              <span
                className={`absolute inset-x-0 mx-auto w-[70%] max-w-7 ${
                  p.profit < 0 ? 'bg-rose-500 rounded-b' : 'bg-emerald-600 rounded-t'
                }`}
                style={
                  p.profit < 0
                    ? { top: `${zero}%`, height: `${size}%` }
                    : { bottom: `${100 - zero}%`, height: `${size}%` }
                }
              />
            </button>
          );
        })}
      </div>
      <div className="flex gap-0.5 mt-1 text-[10px] text-on-surface-variant dark:text-slate-400 tabular-nums">
        {points.map((p, index) => (
          <span key={p.date} className="flex-1 min-w-0 text-center whitespace-nowrap overflow-visible">
            {index % every === 0
              ? by === 'month'
                ? profitDateLabel(p.date, by).slice(0, 3)
                : Number(p.date.slice(8, 10))
              : ''}
          </span>
        ))}
      </div>
    </div>
  );
};
