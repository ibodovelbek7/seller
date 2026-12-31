import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildActiveLineSeries,
  buildAnalyticsQueryForPeriod,
  buildMonotoneAreaPath,
  buildMonotoneCubicPath,
  computeDailyFinanceSummary,
  computeNiceChartScale,
  formatChartDateUz,
  formatCompactSumUz,
  withPaymentBreakdown,
} from './chartHelpers';

test('computeNiceChartScale produces evenly spaced rounded ticks covering maxValue', () => {
  const scale = computeNiceChartScale(1_380_000, 4);
  assert.equal(scale.ceiling, 1_600_000);
  assert.deepEqual(scale.ticks, [1_600_000, 1_200_000, 800_000, 400_000, 0]);

  const zeroScale = computeNiceChartScale(0, 4);
  assert.equal(zeroScale.ticks[zeroScale.ticks.length - 1], 0);
  assert.ok(zeroScale.ceiling > 0);
});

test('formatCompactSumUz formats UZS values cleanly for axis and bar modes', () => {
  assert.equal(formatCompactSumUz(0), '0');
  assert.equal(formatCompactSumUz(450_000, 'axis'), '450 ming');
  assert.equal(formatCompactSumUz(450_000, 'bar'), '450K');
  assert.equal(formatCompactSumUz(1_250_000, 'axis'), '1.25 mln');
  assert.equal(formatCompactSumUz(1_250_000, 'bar'), '1.25M');
  assert.equal(formatCompactSumUz(2_400_000_000, 'axis'), '2.4 mlrd');
});

test('formatChartDateUz parses YYYY-MM-DD without timezone drift', () => {
  const res = formatChartDateUz('2026-12-08');
  assert.equal(res.shortLabel, '12-08');
  assert.equal(res.fullLabel, '8-dekabr, 2026');
});

test('computeDailyFinanceSummary computes totals, active-day average, and peak day', () => {
  const summary = computeDailyFinanceSummary([
    { date: '2026-12-07', pos_revenue: 0, online_revenue: 0, expenses: 0, net_profit: 0, profit_data_complete: true },
    { date: '2026-12-08', pos_revenue: 1_200_000, online_revenue: 300_000, expenses: 200_000, net_profit: 900_000, profit_data_complete: true },
    { date: '2026-12-09', pos_revenue: 900_000, online_revenue: 0, expenses: 100_000, net_profit: null, profit_data_complete: false },
  ]);

  assert.equal(summary.totalRevenue, 2_400_000);
  assert.equal(summary.totalPosRevenue, 2_100_000);
  assert.equal(summary.totalOnlineRevenue, 300_000);
  assert.equal(summary.totalExpenses, 300_000);
  assert.equal(summary.activeDaysCount, 2);
  assert.equal(summary.averageRevenue, 1_200_000);
  assert.deepEqual(summary.peakDay, {
    date: '2026-12-08',
    totalRevenue: 1_500_000,
    expenses: 200_000,
  });
});

test('buildAnalyticsQueryForPeriod returns month/year for current period and custom bounds for past periods', () => {
  const now = new Date(2026, 11, 12); // Dec 12, 2026
  assert.deepEqual(buildAnalyticsQueryForPeriod(2026, 12, now), { period: 'month' });
  assert.deepEqual(buildAnalyticsQueryForPeriod(2026, 'all', now), { period: 'year' });
  assert.deepEqual(buildAnalyticsQueryForPeriod(2026, 11, now), {
    period: 'custom',
    from: '2026-11-01',
    to: '2026-11-30',
  });
  assert.deepEqual(buildAnalyticsQueryForPeriod(2025, 'all', now), {
    period: 'custom',
    from: '2025-01-01',
    to: '2025-12-31',
  });
});

test('withPaymentBreakdown keeps the amounts of the server and marks only days that have them', () => {
  const day = { date: '2026-12-08', pos_revenue: 400, online_revenue: 0, expenses: 0, net_profit: null, profit_data_complete: false };
  const split = { ...day, pos_cash: 100, pos_card: 100, pos_debt_nasiya: 140, pos_unallocated: 60 };
  assert.deepEqual(withPaymentBreakdown([day, split]), [day, { ...split, has_payment_breakdown: true }]);
});

test('buildActiveLineSeries creates only payment/flow lines that actually occurred in the period', () => {
  const series = buildActiveLineSeries([
    {
      date: '2026-12-08',
      pos_revenue: 500_000,
      online_revenue: 200_000,
      expenses: 80_000,
      net_profit: 300_000,
      profit_data_complete: true,
      has_payment_breakdown: true,
      pos_cash: 350_000,
      pos_card: 150_000,
      pos_debt_nasiya: 0,
      pos_unallocated: 0,
    },
    {
      date: '2026-12-09',
      pos_revenue: 100_000,
      online_revenue: 0,
      expenses: 0,
      net_profit: 50_000,
      profit_data_complete: true,
      has_payment_breakdown: true,
      pos_cash: 100_000,
      pos_card: 0,
      pos_debt_nasiya: 0,
      pos_unallocated: 0,
    },
  ]);

  assert.deepEqual(
    series.map((s) => s.key),
    ['pos_cash', 'pos_card', 'online_revenue', 'expenses']
  );
  assert.equal(series[0].total, 450_000);
  assert.equal(series[1].total, 150_000);
  assert.equal(series[2].total, 200_000);
  assert.equal(series[3].total, 80_000);
});

test('buildMonotoneCubicPath and buildMonotoneAreaPath stay bounded and produce valid SVG commands', () => {
  const pts = [
    { x: 0, y: 220 },
    { x: 250, y: 220 },
    { x: 500, y: 40 },
    { x: 750, y: 140 },
    { x: 1000, y: 60 },
  ];
  const line = buildMonotoneCubicPath(pts, 0, 220);
  const area = buildMonotoneAreaPath(pts, 220, 0);

  assert.ok(line.startsWith('M 0.00 220.00 C'));
  assert.ok(area.endsWith('L 1000.00 220.00 L 0.00 220.00 Z'));
  // Flat 0-to-0 segment must keep control points flat at 220.00 (no dip below baseline)
  assert.ok(line.includes('C 83.33 220.00, 166.67 220.00, 250.00 220.00'));
});
