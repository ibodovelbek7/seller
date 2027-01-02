import type { ProfitProductDto, ProfitRowDto } from '../services/financeAnalyticsApi';

export interface ProfitPoint {
  /** Kun yoki oyning birinchi kuni, YYYY-MM-DD. */
  date: string;
  profit: number;
}

export type ProfitBy = 'day' | 'month';

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'];

export function profitDateLabel(date: string, by: ProfitBy): string {
  const [year, month, day] = date.slice(0, 10).split('-').map(Number);
  return by === 'month' ? `${MONTHS[month - 1]} ${year}` : `${day}-${MONTHS[month - 1]}`;
}

/** Bitta qator qamragan oraliq: kun uchun o‘sha kun, oy uchun butun oy. */
export function profitRowRange(date: string, by: ProfitBy): { from: string; to: string } {
  if (by === 'day') return { from: date, to: date };
  const [year, month] = date.split('-').map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return { from: date, to: `${date.slice(0, 8)}${String(last).padStart(2, '0')}` };
}

/** Savdosiz kunlar ham grafikda o‘z o‘rnida turadi; hali kelmagan kunlar ko‘rsatilmaydi. */
export function fillProfitPoints(
  rows: Array<Pick<ProfitRowDto, 'date' | 'product_profit'>>,
  range: { from: string; to: string },
  by: ProfitBy,
  today: string
): ProfitPoint[] {
  const known = new Map(rows.map((r) => [r.date, r.product_profit]));
  const end = range.to < today ? range.to : today;
  const points: ProfitPoint[] = [];
  const cursor = new Date(`${range.from}T00:00:00Z`);
  for (;;) {
    const date = cursor.toISOString().slice(0, 10);
    if (date > end) break;
    points.push({ date, profit: known.get(date) ?? 0 });
    if (by === 'month') cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return points;
}

/** Uzun davrda yuzlab ustun o‘rniga oylar ko‘rsatiladi. */
export function groupProfitPoints(points: ProfitPoint[], maxDays = 62): { by: ProfitBy; points: ProfitPoint[] } {
  if (points.length <= maxDays) return { by: 'day', points };
  const months = new Map<string, number>();
  for (const p of points) {
    const key = `${p.date.slice(0, 7)}-01`;
    months.set(key, (months.get(key) ?? 0) + p.profit);
  }
  return { by: 'month', points: [...months].map(([date, profit]) => ({ date, profit })) };
}

export function splitProducts(products: ProfitProductDto[]) {
  return {
    gains: products.filter((p) => (p.profit ?? 0) > 0),
    losses: products.filter((p) => (p.profit ?? 0) < 0).sort((a, b) => a.profit! - b.profit!),
    unknown: products.filter((p) => p.profit === null),
  };
}

/** Eng foydali va eng zararli kun (oy); foyda yoki zarar bo‘lmasa null. */
export function bestAndWorst<T extends { product_profit: number }>(rows: T[]): { best: T | null; worst: T | null } {
  const sorted = [...rows].sort((a, b) => b.product_profit - a.product_profit);
  const best = sorted[0];
  const worst = sorted[sorted.length - 1];
  return {
    best: best && best.product_profit > 0 ? best : null,
    worst: worst && worst.product_profit < 0 ? worst : null,
  };
}
