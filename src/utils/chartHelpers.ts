import type { PosSalesHistoryItemDto } from '../services/posApi';

export interface DailyChartPoint {
  date: string;
  pos_revenue: number;
  online_revenue: number;
  expenses: number;
  net_profit: number | null;
  profit_data_complete: boolean;
  pos_cash?: number;
  pos_card?: number;
  pos_debt_nasiya?: number;
  pos_unallocated?: number;
  has_payment_breakdown?: boolean;
}

export interface NiceChartScale {
  ceiling: number;
  step: number;
  ticks: number[]; // Descending from ceiling down to 0
}

export interface DailyFinanceSummary {
  totalRevenue: number;
  totalPosRevenue: number;
  totalOnlineRevenue: number;
  totalExpenses: number;
  averageRevenue: number;
  activeDaysCount: number;
  peakDay: {
    date: string;
    totalRevenue: number;
    expenses: number;
  } | null;
}

export type ChartSeriesKey =
  | 'pos_cash'
  | 'pos_card'
  | 'pos_debt_nasiya'
  | 'pos_unallocated'
  | 'pos_revenue'
  | 'online_revenue'
  | 'expenses';

export interface ChartLineSeries {
  key: ChartSeriesKey;
  label: string;
  shortLabel: string;
  color: string;
  dotClass: string;
  textClass: string;
  chipClass: string;
  dashed?: boolean;
  isExpense?: boolean;
  total: number;
  values: number[];
}

export interface SvgPoint {
  x: number;
  y: number;
}

const UZ_MONTH_GENITIVE = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
];

const NICE_MULTIPLIERS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

export function computeNiceChartScale(maxValue: number, segments = 4): NiceChartScale {
  const safeSegments = Math.max(2, Math.floor(segments));
  if (!Number.isFinite(maxValue) || maxValue <= 0) {
    const defaultCeiling = 100_000;
    const step = defaultCeiling / safeSegments;
    const ticks = Array.from({ length: safeSegments + 1 }, (_, i) =>
      Math.round(defaultCeiling - i * step)
    );
    return { ceiling: defaultCeiling, step, ticks };
  }

  const rawStep = maxValue / safeSegments;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const residual = rawStep / magnitude;

  const chosenMultiplier =
    NICE_MULTIPLIERS.find((m) => m >= residual - 1e-9) ?? 10;
  const step = Math.max(1, Math.round(chosenMultiplier * magnitude));
  const ceiling = step * safeSegments;
  const ticks = Array.from({ length: safeSegments + 1 }, (_, i) => ceiling - i * step);

  return { ceiling, step, ticks };
}

function trimDecimal(num: number): string {
  const fixed = num >= 10 ? num.toFixed(1) : num.toFixed(2);
  return fixed.replace(/\.0+$/, '').replace(/(\.\d*[1-9])0+$/, '$1');
}

export function formatCompactSumUz(
  amount: number,
  mode: 'axis' | 'bar' = 'axis'
): string {
  if (!Number.isFinite(amount) || amount === 0) return '0';
  const sign = amount < 0 ? '-' : '';
  const abs = Math.abs(amount);

  if (abs >= 1_000_000_000) {
    const val = trimDecimal(abs / 1_000_000_000);
    return mode === 'bar' ? `${sign}${val}B` : `${sign}${val} mlrd`;
  }
  if (abs >= 1_000_000) {
    const val = trimDecimal(abs / 1_000_000);
    return mode === 'bar' ? `${sign}${val}M` : `${sign}${val} mln`;
  }
  if (abs >= 1_000) {
    const val = trimDecimal(abs / 1_000);
    return mode === 'bar' ? `${sign}${val}K` : `${sign}${val} ming`;
  }
  return `${sign}${Math.round(abs)}`;
}

export function formatChartDateUz(isoDate: string): {
  shortLabel: string;
  fullLabel: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(isoDate || '').trim());
  if (!match) {
    return {
      shortLabel: String(isoDate || '').slice(5) || '—',
      fullLabel: String(isoDate || '—'),
    };
  }
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const day = Number(match[3]);
  const monthName = UZ_MONTH_GENITIVE[monthIdx] || match[2];
  return {
    shortLabel: `${match[2]}-${match[3]}`,
    fullLabel: `${day}-${monthName}, ${year}`,
  };
}

export function computeDailyFinanceSummary(
  points: DailyChartPoint[]
): DailyFinanceSummary {
  let totalPosRevenue = 0;
  let totalOnlineRevenue = 0;
  let totalExpenses = 0;
  let activeDaysCount = 0;
  let peakDay: DailyFinanceSummary['peakDay'] = null;

  for (const point of points) {
    const pos = Math.max(0, Number(point.pos_revenue) || 0);
    const online = Math.max(0, Number(point.online_revenue) || 0);
    const exp = Math.max(0, Number(point.expenses) || 0);
    const rev = pos + online;

    totalPosRevenue += pos;
    totalOnlineRevenue += online;
    totalExpenses += exp;

    if (rev > 0 || exp > 0) {
      activeDaysCount += 1;
    }

    if (!peakDay || rev > peakDay.totalRevenue) {
      peakDay = {
        date: point.date,
        totalRevenue: rev,
        expenses: exp,
      };
    }
  }

  const totalRevenue = totalPosRevenue + totalOnlineRevenue;
  const divisor = activeDaysCount > 0 ? activeDaysCount : Math.max(1, points.length);
  const averageRevenue = points.length > 0 ? Math.round(totalRevenue / divisor) : 0;

  return {
    totalRevenue,
    totalPosRevenue,
    totalOnlineRevenue,
    totalExpenses,
    averageRevenue,
    activeDaysCount,
    peakDay: peakDay && peakDay.totalRevenue > 0 ? peakDay : null,
  };
}

export function buildAnalyticsQueryForPeriod(
  year: number,
  month: number | 'all',
  now: Date = new Date()
): {
  period: 'month' | 'year' | 'custom';
  from?: string;
  to?: string;
} {
  const currentYear = now.getFullYear();
  const currentMonth = now.getMonth() + 1;

  if (month === 'all') {
    if (year === currentYear) {
      return { period: 'year' };
    }
    return {
      period: 'custom',
      from: `${year}-01-01`,
      to: `${year}-12-31`,
    };
  }

  if (year === currentYear && month === currentMonth) {
    return { period: 'month' };
  }

  const mm = String(month).padStart(2, '0');
  const lastDay = new Date(year, month, 0).getDate();
  const dd = String(lastDay).padStart(2, '0');
  return {
    period: 'custom',
    from: `${year}-${mm}-01`,
    to: `${year}-${mm}-${dd}`,
  };
}

function extractTashkentDateKey(rawTimestamp: string | null | undefined): string | null {
  if (!rawTimestamp) return null;
  const trimmed = String(rawTimestamp).trim();
  const hasExplicitTz = /(?:Z|[+-]\d{2}:\d{2})$/i.test(trimmed);
  if (!hasExplicitTz && /^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    const fallbackMatch = /^(\d{4}-\d{2}-\d{2})/.exec(trimmed);
    return fallbackMatch ? fallbackMatch[1] : null;
  }
  // Convert to UTC+5 (Asia/Tashkent) cleanly without relying on host ICU locale
  const tashkent = new Date(parsed.getTime() + 5 * 60 * 60 * 1000);
  return tashkent.toISOString().slice(0, 10);
}

/**
 * Merges per-sale POS payment method amounts (cash, card, debt, unallocated)
 * into `analytics.daily_chart`, while staying strictly reconciled with `pos_revenue`.
 */
export function mergePosSalesIntoDailyChart(
  dailyChart: DailyChartPoint[],
  sales: PosSalesHistoryItemDto[]
): DailyChartPoint[] {
  if (!Array.isArray(dailyChart) || dailyChart.length === 0) return [];
  if (!Array.isArray(sales) || sales.length === 0) return dailyChart;

  const byDate = new Map<
    string,
    { cash: number; card: number; debt: number; unallocated: number }
  >();

  for (const sale of sales) {
    if (!sale || sale.status === 'refunded') continue;
    const dateKey = extractTashkentDateKey(sale.sold_at || sale.created_at);
    if (!dateKey) continue;

    const finalAmt = Math.max(0, Number(sale.final_amount ?? sale.total_amount ?? 0));
    const netAmt = Math.max(
      0,
      Number(sale.net_amount ?? finalAmt - Number(sale.refunded_amount ?? 0))
    );
    const ratio =
      finalAmt > 0 && sale.status === 'partially_refunded'
        ? Math.min(1, netAmt / finalAmt)
        : 1;

    const cash = Math.max(0, Number(sale.cash_amount ?? 0) * ratio);
    const card = Math.max(0, Number(sale.card_amount ?? 0) * ratio);
    const debt = Math.max(0, Number(sale.debt_amount ?? 0) * ratio);
    let unallocated = Math.max(0, Number(sale.unallocated_amount ?? 0) * ratio);

    // Handle older POS sales that only populated payment_method without split columns
    if (cash + card + debt + unallocated === 0 && netAmt > 0) {
      const pm = String(sale.payment_method || '').toLowerCase();
      if (pm === 'cash') {
        const bucket = byDate.get(dateKey) ?? { cash: 0, card: 0, debt: 0, unallocated: 0 };
        bucket.cash += netAmt;
        byDate.set(dateKey, bucket);
        continue;
      } else if (pm === 'card') {
        const bucket = byDate.get(dateKey) ?? { cash: 0, card: 0, debt: 0, unallocated: 0 };
        bucket.card += netAmt;
        byDate.set(dateKey, bucket);
        continue;
      } else if (pm === 'debt') {
        const bucket = byDate.get(dateKey) ?? { cash: 0, card: 0, debt: 0, unallocated: 0 };
        bucket.debt += netAmt;
        byDate.set(dateKey, bucket);
        continue;
      } else {
        unallocated = netAmt;
      }
    }

    const bucket = byDate.get(dateKey) ?? { cash: 0, card: 0, debt: 0, unallocated: 0 };
    bucket.cash += cash;
    bucket.card += card;
    bucket.debt += debt;
    bucket.unallocated += unallocated;
    byDate.set(dateKey, bucket);
  }

  return dailyChart.map((point) => {
    const agg = byDate.get(point.date);
    if (!agg) {
      return point;
    }

    const cash = Math.round(agg.cash);
    const card = Math.round(agg.card);
    const debt = Math.round(agg.debt);
    const splitSum = cash + card + debt + Math.round(agg.unallocated);
    const residual = Math.max(0, Math.round(point.pos_revenue) - splitSum);
    const unallocated = Math.round(agg.unallocated) + residual;

    return {
      ...point,
      pos_cash: cash,
      pos_card: card,
      pos_debt_nasiya: debt,
      pos_unallocated: unallocated,
      has_payment_breakdown: true,
    };
  });
}

const SERIES_META: Record<
  ChartSeriesKey,
  Omit<ChartLineSeries, 'total' | 'values'>
> = {
  pos_cash: {
    key: 'pos_cash',
    label: 'Naqd (POS)',
    shortLabel: 'Naqd',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    chipClass:
      'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
  },
  pos_card: {
    key: 'pos_card',
    label: 'Karta (POS)',
    shortLabel: 'Karta',
    color: '#2563eb',
    dotClass: 'bg-blue-600',
    textClass: 'text-blue-600 dark:text-blue-400',
    chipClass:
      'bg-blue-500/10 border-blue-500/30 text-blue-700 dark:text-blue-300',
  },
  pos_debt_nasiya: {
    key: 'pos_debt_nasiya',
    label: 'Nasiya (POS)',
    shortLabel: 'Nasiya',
    color: '#d97706',
    dotClass: 'bg-amber-500',
    textClass: 'text-amber-600 dark:text-amber-400',
    chipClass:
      'bg-amber-500/10 border-amber-500/30 text-amber-700 dark:text-amber-300',
  },
  online_revenue: {
    key: 'online_revenue',
    label: 'OlibKel Online',
    shortLabel: 'Online',
    color: '#6366f1',
    dotClass: 'bg-indigo-500',
    textClass: 'text-indigo-600 dark:text-indigo-400',
    chipClass:
      'bg-indigo-500/10 border-indigo-500/30 text-indigo-700 dark:text-indigo-300',
  },
  pos_unallocated: {
    key: 'pos_unallocated',
    label: 'Boshqa POS',
    shortLabel: 'Boshqa POS',
    color: '#0d9488',
    dotClass: 'bg-teal-600',
    textClass: 'text-teal-600 dark:text-teal-400',
    chipClass:
      'bg-teal-500/10 border-teal-500/30 text-teal-700 dark:text-teal-300',
  },
  pos_revenue: {
    key: 'pos_revenue',
    label: 'POS Kassa',
    shortLabel: 'POS',
    color: '#10b981',
    dotClass: 'bg-emerald-500',
    textClass: 'text-emerald-600 dark:text-emerald-400',
    chipClass:
      'bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300',
  },
  expenses: {
    key: 'expenses',
    label: 'Xarajatlar',
    shortLabel: 'Xarajat',
    color: '#e11d48',
    dotClass: 'bg-rose-600',
    textClass: 'text-rose-600 dark:text-rose-400',
    chipClass:
      'bg-rose-500/10 border-rose-500/30 text-rose-700 dark:text-rose-300',
    dashed: true,
    isExpense: true,
  },
};

export function buildActiveLineSeries(
  points: DailyChartPoint[],
  options: { includeExpenses?: boolean } = {}
): ChartLineSeries[] {
  if (!Array.isArray(points) || points.length === 0) return [];
  const includeExpenses = options.includeExpenses ?? true;

  const hasAnyBreakdown = points.some((p) => p.has_payment_breakdown);
  const candidateKeys: ChartSeriesKey[] = hasAnyBreakdown
    ? [
        'pos_cash',
        'pos_card',
        'pos_debt_nasiya',
        'online_revenue',
        'pos_unallocated',
      ]
    : ['pos_revenue', 'online_revenue'];

  if (includeExpenses) {
    candidateKeys.push('expenses');
  }

  const getValueForKey = (point: DailyChartPoint, key: ChartSeriesKey): number => {
    switch (key) {
      case 'pos_cash':
        return Math.max(0, Number(point.pos_cash ?? 0));
      case 'pos_card':
        return Math.max(0, Number(point.pos_card ?? 0));
      case 'pos_debt_nasiya':
        return Math.max(0, Number(point.pos_debt_nasiya ?? 0));
      case 'pos_unallocated':
        return Math.max(
          0,
          Number(
            point.has_payment_breakdown
              ? point.pos_unallocated ?? 0
              : point.pos_revenue ?? 0
          )
        );
      case 'pos_revenue':
        return Math.max(0, Number(point.pos_revenue ?? 0));
      case 'online_revenue':
        return Math.max(0, Number(point.online_revenue ?? 0));
      case 'expenses':
        return Math.max(0, Number(point.expenses ?? 0));
    }
  };

  const active: ChartLineSeries[] = [];
  for (const key of candidateKeys) {
    const values = points.map((p) => getValueForKey(p, key));
    const total = values.reduce((acc, v) => acc + v, 0);
    if (total > 0) {
      active.push({
        ...SERIES_META[key],
        total,
        values,
      });
    }
  }

  // Fallback when all days in period are 0 so user still sees a clean baseline series
  if (active.length === 0) {
    const fallbackKey: ChartSeriesKey = hasAnyBreakdown ? 'pos_cash' : 'pos_revenue';
    active.push({
      ...SERIES_META[fallbackKey],
      total: 0,
      values: points.map(() => 0),
    });
  }

  return active;
}

/**
 * Generates a smooth monotone cubic spline SVG path (Fritsch-Carlson)
 * so flat 0-segments stay flat and curves never overshoot below baseline.
 */
export function buildMonotoneCubicPath(
  pts: SvgPoint[],
  minY = 0,
  maxY = 220
): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) {
    return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  }

  const n = pts.length;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    d.push(dx !== 0 ? (pts[i + 1].y - pts[i].y) / dx : 0);
  }

  const m: number[] = new Array(n).fill(0);
  m[0] = d[0];
  m[n - 1] = d[n - 2];

  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] === 0 || d[i] === 0 || d[i - 1] * d[i] <= 0) {
      m[i] = 0;
    } else {
      m[i] = (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]);
    }
  }

  // Fritsch-Carlson overshoot prevention
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / d[i];
      const b = m[i + 1] / d[i];
      const sq = a * a + b * b;
      if (sq > 9) {
        const tau = 3 / Math.sqrt(sq);
        m[i] = tau * a * d[i];
        m[i + 1] = tau * b * d[i];
      }
    }
  }

  const clampY = (val: number) => Math.max(minY, Math.min(maxY, val));

  let path = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (pts[i + 1].x - pts[i].x) / 3;
    const cp1x = pts[i].x + dx;
    const cp1y = clampY(pts[i].y + m[i] * dx);
    const cp2x = pts[i + 1].x - dx;
    const cp2y = clampY(pts[i + 1].y - m[i + 1] * dx);
    path += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${pts[i + 1].x.toFixed(2)} ${pts[i + 1].y.toFixed(2)}`;
  }

  return path;
}

export function buildMonotoneAreaPath(
  pts: SvgPoint[],
  baselineY: number,
  minY = 0
): string {
  if (pts.length === 0) return '';
  const linePath = buildMonotoneCubicPath(pts, minY, baselineY);
  const first = pts[0];
  const last = pts[pts.length - 1];
  return `${linePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
}
