import type {
  ProductFiguresDto,
  ProductReportGroup,
  ProductReportPeriod,
  ProductReportSort,
  ProductReportStatus,
} from '../services/financeAnalyticsApi';
import { formatDateShort } from './dateFormat';

export const REPORT_PERIODS: Array<{ id: ProductReportPeriod; label: string }> = [
  { id: 'today', label: 'Bugun' },
  { id: 'week', label: 'Shu hafta' },
  { id: 'month', label: 'Shu oy' },
  { id: 'year', label: 'Shu yil' },
  { id: 'custom', label: 'Oraliq sana' },
];

export type SortChoice = `${ProductReportSort}:${'asc' | 'desc'}`;

export const SORT_CHOICES: Array<{ id: SortChoice; label: string }> = [
  { id: 'revenue:desc', label: 'Tushumi ko‘p' },
  { id: 'revenue:asc', label: 'Tushumi kam' },
  { id: 'profit:desc', label: 'Foydasi ko‘p' },
  { id: 'profit:asc', label: 'Foydasi kam' },
  { id: 'margin:desc', label: 'Marjasi yuqori' },
  { id: 'margin:asc', label: 'Marjasi past' },
  { id: 'quantity:desc', label: 'Ko‘p sotilgan' },
  { id: 'quantity:asc', label: 'Kam sotilgan' },
  { id: 'last_sold:asc', label: 'Ko‘pdan beri sotilmagan' },
  { id: 'last_sold:desc', label: 'Yaqinda sotilgan' },
  { id: 'stock:desc', label: 'Qoldig‘i ko‘p' },
  { id: 'stock:asc', label: 'Qoldig‘i kam' },
  { id: 'price:desc', label: 'Narxi yuqori' },
  { id: 'price:asc', label: 'Narxi past' },
  { id: 'cost:desc', label: 'Tannarxi yuqori' },
  { id: 'cost:asc', label: 'Tannarxi past' },
  { id: 'name:asc', label: 'Nomi A–Z' },
  { id: 'name:desc', label: 'Nomi Z–A' },
];

/** Ustun sarlavhasi bosilganda: avval kattasi (nomda A dan), ikkinchi bosishda teskarisi. */
export function toggleSort(current: SortChoice, by: ProductReportSort): SortChoice {
  const first = by === 'name' ? 'asc' : 'desc';
  const second = first === 'asc' ? 'desc' : 'asc';
  return `${by}:${current === `${by}:${first}` ? second : first}`;
}

/** Sotilmayotganlarda tushum hammasida 0, shuning uchun eng eskisi birinchi turadi. */
export function defaultSort(status: ProductReportStatus): SortChoice {
  return status === 'unsold' ? 'last_sold:asc' : status === 'loss' ? 'profit:asc' : 'revenue:desc';
}

/** Oraliq to‘liq va to‘g‘ri bo‘lmaguncha so‘rov yuborilmaydi (null). */
export function periodQuery(
  period: ProductReportPeriod,
  from: string,
  to: string
): { period: ProductReportPeriod; from?: string; to?: string } | null {
  if (period !== 'custom') return { period };
  return from && to && from <= to ? { period, from, to } : null;
}

const DAY = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to.slice(0, 10)) - Date.parse(from.slice(0, 10))) / DAY) + 1;
}

/** Uzun davrda kunlik ustunlar o‘qilmaydi. */
export function defaultGroup(from: string, to: string): ProductReportGroup {
  const days = daysBetween(from, to);
  return days <= 31 ? 'day' : days <= 120 ? 'week' : 'month';
}

const MONTHS = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'];

export function pointLabel(point: { from: string; to: string }, group: ProductReportGroup): string {
  if (group === 'month') return `${MONTHS[Number(point.from.slice(5, 7)) - 1]} ${point.from.slice(0, 4)}`;
  return point.from === point.to
    ? formatDateShort(point.from)
    : `${formatDateShort(point.from)} – ${formatDateShort(point.to)}`;
}

export type ProfitView =
  | { kind: 'known'; amount: number }
  | { kind: 'partial'; amount: number }
  | { kind: 'unknown' };

/** Tannarxi yo‘q sotuvni nol tannarx deb ko‘rsatmaydi. */
export function profitView(figures: ProductFiguresDto): ProfitView {
  if (figures.profit !== null) return { kind: 'known', amount: figures.profit };
  return figures.known_profit !== null
    ? { kind: 'partial', amount: figures.known_profit }
    : { kind: 'unknown' };
}

/**
 * Sotilgan paytdagi o‘rtacha kelish narxi, agar u hozirgisidan farq qilsa.
 * Foyda shu narxda hisoblangan, shuning uchun farq ko‘rinib turishi kerak.
 */
export function costWhenSold(
  row: Pick<ProductFiguresDto, 'cost' | 'sold_quantity' | 'missing_cost_quantity'> & { unit_cost: number | null }
): number | 'unknown' | null {
  if (row.unit_cost === null || row.sold_quantity <= 0) return null;
  if (row.cost === null) return row.missing_cost_quantity > 0 ? 'unknown' : null;
  const sold = row.cost / row.sold_quantity;
  return Math.abs(sold - row.unit_cost) > row.unit_cost * 0.01 ? Math.round(sold) : null;
}
