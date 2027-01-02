import React, { useState } from 'react';
import type { BusinessGroup, BusinessOverview, BusinessPoint } from '../../services/businessApi';
import { chartScale, money, pointTitle, SERIES, SeriesKey, seriesValue } from '../../utils/business';
import { Block, chip, muted, tone } from './ui';

const GROUPS: Array<{ id: BusinessGroup; label: string }> = [
  { id: 'day', label: 'Kun' },
  { id: 'week', label: 'Hafta' },
  { id: 'month', label: 'Oy' },
];

const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];
const short = (p: BusinessPoint, group: BusinessGroup) =>
  group === 'month' ? MONTHS[Number(p.from.slice(5, 7)) - 1] : `${Number(p.from.slice(8))}.${p.from.slice(5, 7)}`;

export const TrendChart: React.FC<{
  data: BusinessOverview;
  onGroup: (group: BusinessGroup) => void;
  onOpen: (point: BusinessPoint) => void;
}> = ({ data, onGroup, onOpen }) => {
  const [shown, setShown] = useState<SeriesKey[]>(['net_sales', 'product_profit']);
  const [active, setActive] = useState<string | null>(null);
  const [asTable, setAsTable] = useState(false);
  const { series, group } = data;
  const days = (Date.parse(data.period.to) - Date.parse(data.period.from)) / 86400000 + 1;
  const available = SERIES.filter((s) => data.expenses_included || (s.id !== 'expenses' && s.id !== 'net_profit'));
  const visible = available.filter((s) => shown.includes(s.id));
  const scale = chartScale(series.flatMap((p) => visible.map((s) => seriesValue(p, s.id) ?? 0)));
  const last = series[series.length - 1];
  const point = series.find((p) => p.from === active);
  const width = Math.max(28, visible.length * 9 + 8);
  const every = series.length <= 14 ? 1 : Math.ceil(42 / width);

  const toggle = (id: SeriesKey) =>
    setShown((now) => (now.includes(id) ? (now.length > 1 ? now.filter((x) => x !== id) : now) : [...now, id]));

  return (
    <Block
      title="Dinamika"
      note="Ustunni bosing: shu davrning savdo, foyda, mahsulot va cheklari ochiladi"
      action={
        <div className="flex gap-1.5">
          {GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              aria-pressed={group === g.id}
              disabled={g.id === 'day' && days > 366}
              onClick={() => onGroup(g.id)}
              className={`${chip(group === g.id)} disabled:opacity-40`}
            >
              {g.label}
            </button>
          ))}
          <button type="button" aria-pressed={asTable} onClick={() => setAsTable(!asTable)} className={chip(asTable)}>
            Jadval
          </button>
        </div>
      }
    >
      {(!last || last.to < data.period.to) && (
        <p className={`text-xs ${muted}`}>
          {last ? 'Hali kelmagan kunlar chizilmagan, ular savdosiz kun hisoblanmaydi.' : 'Bu davr hali boshlanmagan.'}
        </p>
      )}
      <div className="flex flex-wrap gap-1.5">
        {available.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={shown.includes(s.id)}
            onClick={() => toggle(s.id)}
            className={`h-8 px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
              shown.includes(s.id)
                ? 'border-outline/50 text-on-surface dark:text-white'
                : 'border-transparent opacity-50 text-on-surface-variant dark:text-slate-400'
            }`}
          >
            <span className={`w-2.5 h-2.5 rounded-sm ${s.color}`} aria-hidden="true" />
            {s.label}
          </button>
        ))}
      </div>

      {asTable ? (
        <div className="overflow-x-auto max-h-96">
          <table className="w-full text-xs tabular-nums whitespace-nowrap">
            <thead className={muted}>
              <tr>
                <th className="text-left py-2 font-medium">Davr</th>
                {available.map((s) => (
                  <th key={s.id} className="text-right py-2 pl-3 font-medium">
                    {s.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container dark:divide-slate-800">
              {series.map((p) => (
                <tr key={p.from} onClick={() => onOpen(p)} className="cursor-pointer hover:bg-surface-container-low dark:hover:bg-slate-800">
                  <td className="py-2">{pointTitle(p, group)}</td>
                  {available.map((s) => {
                    const value = seriesValue(p, s.id);
                    return (
                      <td key={s.id} className={`py-2 pl-3 text-right ${s.id.includes('profit') ? tone(value) : ''}`}>
                        {money(value)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <p className={`min-h-9 text-xs tabular-nums ${muted}`} aria-live="polite">
            {point ? (
              <>
                <b className="text-on-surface dark:text-white">{pointTitle(point, group)}</b>
                {visible.map((s) => (
                  <span key={s.id}>
                    {' · '}
                    {s.label}: <b className="text-on-surface dark:text-white">{money(seriesValue(point, s.id))}</b>
                  </span>
                ))}
                {!point.transactions && ' · savdo bo‘lmagan'}
              </>
            ) : (
              `Shkala: ${money(scale.bottom)} dan ${money(scale.top)} so‘mgacha. Nol chizig‘idan pasti zarar.`
            )}
          </p>
          <div className="overflow-x-auto pb-1">
            <div style={{ minWidth: series.length * width }} onMouseLeave={() => setActive(null)}>
              <div className="relative h-56 flex">
                <div
                  className="absolute inset-x-0 border-t border-outline/50 pointer-events-none z-10"
                  style={{ top: `${scale.zero}%` }}
                />
                {series.map((p) => (
                  <button
                    key={p.from}
                    type="button"
                    aria-label={`${pointTitle(p, group)}: ${visible
                      .map((s) => `${s.label} ${money(seriesValue(p, s.id))}`)
                      .join(', ')}`}
                    onMouseEnter={() => setActive(p.from)}
                    onFocus={() => setActive(p.from)}
                    onBlur={() => setActive(null)}
                    onClick={() => onOpen(p)}
                    className="relative flex-1 min-w-0 flex justify-center gap-[2px] px-1 rounded cursor-pointer hover:bg-surface-container/70 dark:hover:bg-slate-800"
                  >
                    {visible.map((s) => {
                      const value = seriesValue(p, s.id) ?? 0;
                      const size = !value || !scale.span ? 0 : Math.max(0.8, (Math.abs(value) / scale.span) * 100);
                      return (
                        <span key={s.id} className="relative flex-1 max-w-5 h-full">
                          <span
                            className={`absolute inset-x-0 ${s.color} ${value < 0 ? 'rounded-b' : 'rounded-t'}`}
                            style={
                              value < 0
                                ? { top: `${scale.zero}%`, height: `${size}%` }
                                : { bottom: `${100 - scale.zero}%`, height: `${size}%` }
                            }
                          />
                        </span>
                      );
                    })}
                  </button>
                ))}
              </div>
              <div className={`flex mt-1 text-[10px] tabular-nums ${muted}`}>
                {series.map((p, i) => (
                  <span key={p.from} className="flex-1 min-w-0 text-center whitespace-nowrap">
                    {i % every === 0 ? short(p, group) : ''}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </>
      )}
    </Block>
  );
};
