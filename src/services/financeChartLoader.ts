import { StoreAnalyticsDto } from './financeAnalyticsApi';
import { posApi, PosSalesHistoryItemDto } from './posApi';
import { DailyChartPoint, mergePosSalesIntoDailyChart } from '../utils/chartHelpers';

export async function enrichDailyChartWithPosPayments(
  storeId: number | string,
  analytics: StoreAnalyticsDto | null
): Promise<DailyChartPoint[]> {
  const dailyChart = analytics?.daily_chart ?? [];
  if (dailyChart.length === 0) return [];

  const revSource = analytics?.revenue_by_source;
  const hasPosActivity =
    dailyChart.some((d) => d.pos_revenue > 0) ||
    Number(revSource?.pos_cash ?? 0) +
      Number(revSource?.pos_card ?? 0) +
      Number(revSource?.pos_debt_nasiya ?? 0) +
      Number(revSource?.pos_unallocated ?? 0) >
      0;

  if (!hasPosActivity) {
    return dailyChart;
  }

  // Only query POS receipts covering the chart's visible 31-day window
  const windowSlice = dailyChart.slice(-31);
  const fromDate = windowSlice[0]?.date || analytics?.period?.from;
  const toDate = windowSlice[windowSlice.length - 1]?.date || analytics?.period?.to;

  try {
    const allSales: PosSalesHistoryItemDto[] = [];
    for (let page = 1; page <= 5; page += 1) {
      const res = await posApi.getSalesHistory(storeId, {
        from: fromDate,
        to: toDate,
        limit: 200,
        page,
      });
      if (Array.isArray(res.items) && res.items.length > 0) {
        allSales.push(...res.items);
      }
      if (!res.pagination?.has_next) break;
    }

    if (allSales.length === 0) {
      return dailyChart;
    }

    return mergePosSalesIntoDailyChart(dailyChart, allSales);
  } catch {
    // Graceful fallback if staff member doesn't have pos.view permission
    return dailyChart;
  }
}
