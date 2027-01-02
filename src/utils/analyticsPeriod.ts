import type { MultiStoreAnalyticsDto, StoreAnalyticsDto } from '../services/financeAnalyticsApi';

export type AnalyticsPeriodKey = 'today' | 'week' | 'month' | 'year';

/** API kalendar davrini qaytaradi (dushanbadan, oyning 1-kunidan), "oxirgi N kun" emas. */
export const ANALYTICS_PERIOD_LABELS: Record<AnalyticsPeriodKey, string> = {
  today: 'Bugun',
  week: 'Shu hafta',
  month: 'Shu oy',
  year: 'Shu yil',
};

export interface AnalyticsBounds {
  from: string;
  to: string;
  previous_from: string;
  previous_to: string;
}

const uzDate = (iso: string) => iso.slice(0, 10).split('-').reverse().join('.');

/** Sana qatori API qaytargan kunlardan yasaladi, brauzer vaqt mintaqasi aralashmaydi. */
export function formatPeriodRange(from?: string | null, to?: string | null): string {
  if (!from || !to) return '';
  return from.slice(0, 10) === to.slice(0, 10) ? uzDate(from) : `${uzDate(from)} – ${uzDate(to)}`;
}

export interface PeriodKpi {
  revenue: number;
  transactions: number;
  averageCheck: number | null;
  growthPercent: number | null;
  previousRevenue: number | null;
  productProfit: number;
  netProfit: number;
  expenses: number;
  uncostedRevenue: number;
  period: AnalyticsBounds | null;
}

function averageOf(revenue: number, count: number): number | null {
  if (count > 0) return revenue / count;
  return revenue === 0 ? 0 : null;
}

/** Tushum, savdolar soni va o‘rtacha chek bitta javobdan olinadi. */
export function storePeriodKpi(dto: StoreAnalyticsDto): PeriodKpi {
  const { kpi } = dto;
  return {
    revenue: kpi.total_revenue,
    transactions: kpi.total_orders_and_sales_count,
    averageCheck: kpi.average_check,
    growthPercent: kpi.revenue_growth_percent,
    previousRevenue: kpi.previous_total_revenue ?? null,
    productProfit: kpi.product_profit,
    netProfit: kpi.net_profit,
    expenses: kpi.total_expenses,
    uncostedRevenue: kpi.uncosted_revenue,
    period: dto.period ?? null,
  };
}

export function multiStorePeriodKpi(dto: MultiStoreAnalyticsDto): PeriodKpi {
  const kpi = dto.overall_kpi;
  return {
    revenue: kpi.total_revenue,
    transactions: kpi.total_transactions,
    averageCheck:
      kpi.average_check !== undefined
        ? kpi.average_check
        : averageOf(kpi.total_revenue, kpi.total_transactions),
    growthPercent: kpi.revenue_growth_percent ?? null,
    previousRevenue: kpi.previous_total_revenue ?? null,
    productProfit: kpi.total_product_profit,
    netProfit: kpi.total_net_profit,
    expenses: kpi.total_expenses,
    uncostedRevenue: kpi.uncosted_revenue,
    period: dto.period ?? dto.stores_comparison[0]?.period ?? null,
  };
}
