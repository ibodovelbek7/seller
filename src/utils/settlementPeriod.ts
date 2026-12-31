import { UZ_MONTH_NAMES } from './expenseMeta';

/** `year: 'all'` faqat kutilayotgan buyurtmalar uchun: hamma yillar. */
export interface SettlementPeriod {
  year: number | 'all';
  month: number | 'all';
}

export function periodLabel({ year, month }: SettlementPeriod): string {
  if (year === 'all') return 'Barcha davr';
  return month === 'all' ? `${year}-yil` : `${UZ_MONTH_NAMES[month - 1]} ${year}`;
}

/** Oldingi yoki keyingi oy/yil; joriy davrdan oldinga o‘tmaydi. `today` — Toshkent sanasi. */
export function shiftPeriod(period: SettlementPeriod, step: 1 | -1, today: string): SettlementPeriod {
  const [nowYear, nowMonth] = today.split('-').map(Number);
  if (period.year === 'all') return { year: nowYear, month: 'all' };
  if (period.month === 'all') {
    return { year: Math.min(nowYear, period.year + step), month: 'all' };
  }
  const index = period.year * 12 + period.month - 1 + step;
  if (index > nowYear * 12 + nowMonth - 1) return period;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** So‘rov parametrlari: `all` yil yuborilmaydi. */
export function periodQuery({ year, month }: SettlementPeriod): { year?: number; month: number | 'all' } {
  return year === 'all' ? { month: 'all' } : { year, month };
}
