import { formatSum } from '../data/seedData';
import type {
  BusinessBounds,
  BusinessCompare,
  BusinessPayment,
  BusinessPeriod,
  BusinessPoint,
  BusinessSelection,
  CardKey,
  TimeBasis,
} from '../services/businessApi';
import { profitDateLabel } from './profitBreakdown';

export const money = (value: number | null | undefined): string =>
  value === null || value === undefined ? 'N/A' : `${value < 0 ? '−' : ''}${formatSum(Math.abs(value))}`;

export const percentText = (value: number | null | undefined): string =>
  value === null || value === undefined ? 'N/A' : `${value < 0 ? '−' : ''}${Math.abs(value).toFixed(1)}%`;

export const cardValue = (card: Pick<BusinessCompare, 'kind' | 'value'>): string =>
  card.kind === 'money' ? money(card.value) : card.kind === 'percent' ? percentText(card.value) : String(card.value ?? 'N/A');

export const PAYMENT_LABELS: Record<BusinessPayment, string> = {
  cash: 'Kassa: naqd',
  card: 'Kassa: karta',
  debt: 'Kassa: nasiya',
  online_cash: 'Onlayn: naqd',
  online_card: 'Onlayn: karta',
  unknown: 'Aniqlanmagan',
};

export const WEEKDAY_NAMES = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'];

export const TIME_LABELS: Record<TimeBasis, string> = {
  placed: 'Buyurtma berilgan vaqt',
  completed: 'Yakunlangan savdo vaqti',
};

export const ATTENTION_LABELS: Record<string, string> = {
  suspicious_cost: 'Shubhali tannarx',
  suspicious_price: 'Shubhali narx',
  loss_sales: 'Zarariga sotilgan',
  profit_drop: 'Foydasi kamaygan',
  missing_cost: 'Tannarxsiz',
  high_refunds: 'Ko‘p qaytarilgan',
  low_stock: 'Tugayotgan',
  dead_stock: 'Sotilmayapti',
  never_sold: 'Hali sotilmagan',
  same_barcode: 'Bir xil shtrix-kod',
  peak_hour: 'Savdo soati',
};

export const CARD_LABELS: Record<CardKey, { label: string; hint: string }> = {
  gross_sales: { label: 'Yalpi savdo', hint: 'Chegirma va qaytarishdan oldin' },
  discounts: { label: 'Chegirmalar', hint: 'Do‘kon bergan' },
  refunds: { label: 'Qaytarishlar', hint: 'Mijozga qaytgan summa' },
  net_sales: { label: 'Sof savdo', hint: 'Yalpi savdo − chegirma − qaytarish' },
  cogs: { label: 'Sotilgan mahsulot tannarxi', hint: 'Sotilmagan qoldiq kirmaydi' },
  commission: { label: 'Platforma komissiyasi', hint: 'Faqat onlayn buyurtmalar' },
  product_profit: { label: 'Mahsulot foydasi', hint: 'Sof savdo − tannarx − komissiya' },
  product_margin_percent: { label: 'Mahsulot marjasi', hint: 'Foyda ÷ tannarxi bor savdo' },
  operating_expenses: { label: 'Operatsion xarajatlar', hint: 'Ish haqidan tashqari' },
  payroll: { label: 'Ish haqi', hint: 'Shu davrga tegishli' },
  net_profit: { label: 'Sof foyda', hint: 'Mahsulot foydasi − xarajat − ish haqi' },
  net_margin_percent: { label: 'Sof marja', hint: 'Sof foyda ÷ tannarxi bor savdo' },
  transactions: { label: 'Savdolar soni', hint: 'Chek va buyurtmalar' },
  average_check: { label: 'O‘rtacha chek', hint: 'Sof savdo ÷ savdolar soni' },
  cost_coverage_percent: { label: 'Tannarx qamrovi', hint: 'Savdoning tannarxi ma’lum qismi' },
};

/** Tannarxsiz savdo bo‘lsa foyda to‘liq emas: u «sof foyda» deb atalmaydi. */
export function cardLabel(key: CardKey, complete: boolean): string {
  if (!complete && key === 'net_profit') return 'Sof foyda (ma’lum qismi)';
  if (!complete && key === 'product_profit') return 'Mahsulot foydasi (ma’lum qismi)';
  return CARD_LABELS[key].label;
}

/**
 * Oldingi davrga nisbatan o‘zgarish so‘z bilan. Zarar o‘sganda «+46%» emas, «zarar oshdi» deyiladi;
 * oldingi davr 0 bo‘lsa foiz o‘ylab topilmaydi.
 */
export function changeText(c: BusinessCompare): string {
  if (c.change === null) return 'Taqqoslab bo‘lmaydi';
  if (c.change === 0) return 'O‘zgarmagan';
  if (c.turned === 'to_loss') return `Foydadan zararga o‘tdi (oldin ${money(c.previous)})`;
  if (c.turned === 'to_profit') return `Zarardan foydaga chiqdi (oldin ${money(c.previous)})`;
  const size = Math.abs(c.change);
  if (c.kind === 'percent') return `${c.change > 0 ? '+' : '−'}${size.toFixed(1)} foiz punkti`;
  const amount = c.kind === 'money' ? formatSum(size) : String(size);
  if (!c.previous) return `${c.change > 0 ? '+' : '−'}${amount} (oldin 0 edi)`;
  const percent = c.growth_percent === null ? '' : ` (${Math.abs(c.growth_percent).toFixed(1)}%)`;
  if ((c.value ?? 0) <= 0 && c.previous < 0) return `Zarar ${amount} ga ${c.change < 0 ? 'oshdi' : 'kamaydi'}${percent}`;
  return `${c.change > 0 ? '+' : '−'}${amount}${percent}`;
}

export const trendTone = (trend: BusinessCompare['trend']): string =>
  trend === 'better'
    ? 'text-emerald-700 dark:text-emerald-400'
    : trend === 'worse'
      ? 'text-rose-600 dark:text-rose-400'
      : 'text-on-surface-variant dark:text-slate-400';

export const trendIcon = (c: BusinessCompare): string =>
  !c.change ? 'trending_flat' : c.change > 0 ? 'trending_up' : 'trending_down';

// ---------------------------------------------------------------- so‘rov

export const businessPath = (storeId: string) =>
  storeId === 'all' ? '/api/v1/analytics/business' : `/api/v1/stores/${storeId}/analytics/business`;

export function businessQuery(s: BusinessSelection): Record<string, string | number | undefined> {
  return {
    period: s.period,
    from: s.period === 'custom' ? s.from : undefined,
    to: s.period === 'custom' ? s.to : undefined,
    channel: s.channel,
    product_id: s.productId,
    category_id: s.categoryId,
    payment: s.payment,
    staff_id: s.staffId,
  };
}

// ---------------------------------------------------------------- davr

/** Server ham shuncha kundan uzun oraliqni qabul qilmaydi. */
const MAX_DAYS = 1100;
const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const iso = (d: Date) => d.toISOString().slice(0, 10);
const plusDays = (day: string, n: number) => {
  const d = utc(day);
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const monthStart = (day: string, n = 0) => {
  const d = utc(`${day.slice(0, 7)}-01`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return iso(d);
};

export type PeriodUnit = 'day' | 'week' | 'month' | 'year' | 'range';

export function periodUnit(period: BusinessPeriod, from: string, to: string): PeriodUnit {
  if (period === 'today' || period === 'yesterday') return 'day';
  if (period !== 'custom') return period;
  if (from === to) return 'day';
  if (from.endsWith('-01-01') && to === `${from.slice(0, 4)}-12-31`) return 'year';
  if (from.endsWith('-01') && to === plusDays(monthStart(from, 1), -1)) return 'month';
  if (utc(from).getUTCDay() === 1 && to === plusDays(from, 6)) return 'week';
  return 'range';
}

/** Oldingi yoki keyingi to‘liq davr; joriy davrga yetsa yana «Shu oy» kabi nomli davr bo‘ladi. */
export function stepPeriod(
  selection: BusinessSelection,
  bounds: Pick<BusinessBounds, 'from' | 'to'>,
  step: -1 | 1,
  today: string
): BusinessSelection | null {
  const unit = periodUnit(selection.period, bounds.from, bounds.to);
  let from: string;
  let to: string;
  if (unit === 'year') {
    from = `${Number(bounds.from.slice(0, 4)) + step}-01-01`;
    to = `${from.slice(0, 4)}-12-31`;
  } else if (unit === 'month') {
    from = monthStart(bounds.from, step);
    to = plusDays(monthStart(from, 1), -1);
  } else if (unit === 'range') {
    const length = Math.round((utc(bounds.to).getTime() - utc(bounds.from).getTime()) / 86400000) + 1;
    from = plusDays(bounds.from, step * length);
    to = plusDays(bounds.to, step * length);
  } else {
    const length = unit === 'week' ? 7 : 1;
    from = plusDays(bounds.from, step * length);
    to = plusDays(from, length - 1);
  }
  if (from > today) return null;
  if (to >= today && unit !== 'range') {
    return { ...selection, period: unit === 'day' ? 'today' : unit, from: undefined, to: undefined };
  }
  return { ...selection, period: 'custom', from, to: to > today ? today : to };
}

/** Oraliqdagi xato oddiy so‘z bilan; null bo‘lsa so‘rov yuborish mumkin. */
export function rangeProblem(s: Pick<BusinessSelection, 'period' | 'from' | 'to'>): string | null {
  if (s.period !== 'custom') return null;
  if (!s.from || !s.to) return 'Boshlanish va tugash sanasini to‘liq tanlang.';
  if (s.from > s.to) return 'Boshlanish sanasi tugash sanasidan keyin turibdi. Sanalarni almashtiring.';
  if (utc(s.to).getTime() - utc(s.from).getTime() >= MAX_DAYS * 86400000) return 'Oraliq 3 yildan oshmasin.';
  return null;
}

/** Oraliq to‘liq va to‘g‘ri bo‘lmaguncha so‘rov yuborilmaydi. */
export const isReady = (s: BusinessSelection): boolean => rangeProblem(s) === null;

export const pointTitle = (p: Pick<BusinessPoint, 'from' | 'to'>, group: 'day' | 'week' | 'month'): string =>
  group === 'week'
    ? p.from === p.to
      ? profitDateLabel(p.from, 'day')
      : `${profitDateLabel(p.from, 'day')} – ${profitDateLabel(p.to, 'day')}`
    : profitDateLabel(p.from, group);

/** Savdosiz kunlar nomi bilan: ular «eng past kun» ichida yashirinib qolmaydi. */
export function emptyDaysText(days: { days_without_sales: number; empty_days?: string[] }): string {
  const last = (days.empty_days ?? []).slice(-7).map((d) => profitDateLabel(d, 'day'));
  const more = days.days_without_sales - last.length;
  return !last.length ? '' : `${last.join(', ')}${more > 0 ? ` va yana ${more} kun` : ''}`;
}

// ---------------------------------------------------------------- grafik

export type SeriesKey = 'net_sales' | 'cogs' | 'product_profit' | 'expenses' | 'net_profit';

export const SERIES: Array<{ id: SeriesKey; label: string; color: string }> = [
  { id: 'net_sales', label: 'Sof savdo', color: 'bg-[#257de0] dark:bg-[#338ced]' },
  { id: 'cogs', label: 'Tannarx', color: 'bg-[#f47230] dark:bg-[#e76624]' },
  { id: 'product_profit', label: 'Mahsulot foydasi', color: 'bg-[#00b894] dark:bg-[#00a888]' },
  { id: 'expenses', label: 'Xarajat va ish haqi', color: 'bg-[#f2a600] dark:bg-[#d28e05]' },
  { id: 'net_profit', label: 'Sof foyda', color: 'bg-[#ee7fac] dark:bg-[#e24d8b]' },
];

export function seriesValue(point: BusinessPoint, key: SeriesKey): number | null {
  if (key !== 'expenses') return point[key];
  return point.operating_expenses === null || point.payroll === null
    ? null
    : point.operating_expenses + point.payroll;
}

/** Nol har doim shkalada: manfiy ustunlar undan pastga tushadi. */
export function chartScale(values: number[]): { top: number; bottom: number; zero: number; span: number } {
  const top = Math.max(0, ...values);
  const bottom = Math.min(0, ...values);
  const span = top - bottom;
  return { top, bottom, span, zero: span ? (top / span) * 100 : 50 };
}

// ---------------------------------------------------------------- filtrni saqlash

const KEY = 'olibkel_business_filters_v1';

export function readSelection(storage: () => Storage): BusinessSelection | null {
  try {
    const saved = JSON.parse(storage().getItem(KEY) ?? 'null') as BusinessSelection | null;
    return saved && typeof saved.period === 'string' && typeof saved.channel === 'string' ? saved : null;
  } catch {
    return null;
  }
}

export function writeSelection(storage: () => Storage, selection: BusinessSelection): void {
  try {
    storage().setItem(KEY, JSON.stringify(selection));
  } catch {
    // Xotira yopiq bo‘lsa filtr shunchaki eslab qolinmaydi.
  }
}
