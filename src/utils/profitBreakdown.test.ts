import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  bestAndWorst,
  fillProfitPoints,
  groupProfitPoints,
  profitDateLabel,
  profitRowRange,
  splitProducts,
} from './profitBreakdown';

test('days without sales keep their place and future days are left out', () => {
  const rows = [{ date: '2027-01-03', product_profit: -5 }, { date: '2027-01-01', product_profit: 7 }];
  assert.deepEqual(
    fillProfitPoints(rows, { from: '2027-01-01', to: '2027-01-31' }, 'day', '2027-01-03').map((p) => p.profit),
    [7, 0, -5]
  );
  const months = fillProfitPoints([], { from: '2026-01-01', to: '2026-12-31' }, 'month', '2027-01-03');
  assert.equal(months.length, 12);
  assert.equal(months[11].date, '2026-12-01');
});

test('a long period is grouped by month without losing a sum', () => {
  const days = fillProfitPoints([], { from: '2026-01-01', to: '2026-03-31' }, 'day', '2027-01-01').map((p) => ({ ...p, profit: 1 }));
  const grouped = groupProfitPoints(days);
  assert.equal(grouped.by, 'month');
  assert.deepEqual(grouped.points.map((p) => p.profit), [31, 28, 31]);
  assert.equal(groupProfitPoints(days.slice(0, 31)).by, 'day');
});

test('a row opens its own day or its whole month', () => {
  assert.deepEqual(profitRowRange('2027-01-02', 'day'), { from: '2027-01-02', to: '2027-01-02' });
  assert.deepEqual(profitRowRange('2028-02-01', 'month'), { from: '2028-02-01', to: '2028-02-29' });
  assert.equal(profitDateLabel('2027-01-02', 'day'), '2-yanvar');
  assert.equal(profitDateLabel('2026-12-01', 'month'), 'dekabr 2026');
});

test('products are split into profit, loss (biggest first) and unknown', () => {
  const p = (product_id: number, profit: number | null) => ({ product_id, profit }) as any;
  const split = splitProducts([p(1, 9), p(2, 0), p(3, -1), p(4, -8), p(5, null)]);
  assert.deepEqual([split.gains, split.losses, split.unknown].map((l) => l.map((x) => x.product_id)), [[1], [4, 3], [5]]);
});

test('the best day must be a profit and the worst one a loss', () => {
  const r = (product_profit: number) => ({ product_profit });
  assert.deepEqual(bestAndWorst([r(5), r(-3), r(8)]), { best: r(8), worst: r(-3) });
  assert.deepEqual(bestAndWorst([r(-5), r(-3)]), { best: null, worst: r(-5) });
  assert.deepEqual(bestAndWorst([]), { best: null, worst: null });
});
