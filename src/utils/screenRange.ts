import { getTashkentTodayIso } from './expenseMeta';
import { buildProfitLossDateRange } from './reportNormalizers';

export type DateRange = { from: string; to: string };

const kept = new Map<string, DateRange>();

/** Sahifada tanlangan davr: bog‘langan sahifa shu davr bilan ochiladi, «orqaga» qaytganda ham saqlanadi. */
export const rememberRange = (screen: string, { from, to }: DateRange): void => {
  kept.set(screen, { from, to });
};

export const recallRange = (screen: string): DateRange | null => kept.get(screen) ?? null;

/** Menyudan yangidan ochilgan sahifa yana joriy oydan boshlanadi. */
export const forgetRange = (screen: string): void => {
  kept.delete(screen);
};

/** To‘liq yoki bugungacha kelgan oy va yil oddiy davr tanlagichi bilan ko‘rsatiladi. */
export function monthOrYear(range: DateRange | null, today = getTashkentTodayIso()): { year: number; month: number | 'all' } | null {
  if (!range) return null;
  const year = Number(range.from.slice(0, 4));
  for (const month of [Number(range.from.slice(5, 7)), 'all'] as const) {
    const whole = buildProfitLossDateRange(year, month);
    if (whole.from === range.from && (whole.to === range.to || (range.to === today && today < whole.to))) return { year, month };
  }
  return null;
}
