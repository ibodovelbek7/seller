import assert from 'node:assert/strict';
import { it } from 'node:test';
import {
  ANALYTICS_PERIOD_LABELS,
  formatPeriodRange,
  multiStorePeriodKpi,
  storePeriodKpi,
} from './analyticsPeriod';

const period = { from: '2027-01-01', to: '2027-01-01', previous_from: '2026-12-01', previous_to: '2026-12-01' };

it('names calendar periods and never promises "the last N days"', () => {
  Object.values(ANALYTICS_PERIOD_LABELS).forEach((label) => assert.doesNotMatch(label, /\d|oxirgi/i));
});

it('shows the dates of the API as they are', () => {
  assert.equal(formatPeriodRange('2026-12-28', '2026-12-31'), '28.12.2026 – 31.12.2026');
  assert.equal(formatPeriodRange('2027-01-01', '2027-01-01'), '01.01.2027');
  assert.equal(formatPeriodRange(null, '2027-01-01'), '');
});

it('takes revenue, transactions, average and period from one answer', () => {
  const store = storePeriodKpi({
    period,
    kpi: { total_revenue: 90000, total_orders_and_sales_count: 3, average_check: 30000, revenue_growth_percent: null },
  } as any);
  assert.deepEqual(
    [store.revenue, store.transactions, store.averageCheck, store.growthPercent, store.period],
    [90000, 3, 30000, null, period]
  );
  const multi = multiStorePeriodKpi({
    overall_kpi: { total_revenue: 100000, total_transactions: 4 },
    stores_comparison: [{ period }],
  } as any);
  assert.deepEqual([multi.averageCheck, multi.period], [25000, period]);
});
