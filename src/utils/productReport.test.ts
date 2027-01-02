import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { ProductFiguresDto } from '../services/financeAnalyticsApi';
import { costWhenSold, daysBetween, defaultGroup, defaultSort, periodQuery, pointLabel, profitView, SORT_CHOICES, toggleSort } from './productReport';

const figures = (over: Partial<ProductFiguresDto>) => ({ profit: null, known_profit: null, ...over }) as ProductFiguresDto;

it('sends a custom range only when it is complete and ordered', () => {
  assert.deepEqual(periodQuery('week', '', ''), { period: 'week' });
  assert.equal(periodQuery('custom', '2026-12-05', ''), null);
  assert.equal(periodQuery('custom', '2026-12-20', '2026-12-05'), null);
  assert.deepEqual(periodQuery('custom', '2026-12-05', '2026-12-20'), {
    period: 'custom',
    from: '2026-12-05',
    to: '2026-12-20',
  });
});

it('counts both ends of the range and groups long ranges', () => {
  assert.equal(daysBetween('2026-12-05', '2026-12-05'), 1);
  assert.equal(defaultGroup('2026-12-01', '2026-12-31'), 'day');
  assert.equal(defaultGroup('2026-10-01', '2026-12-31'), 'week');
  assert.equal(defaultGroup('2026-01-01', '2026-12-31'), 'month');
});

it('labels days, weeks and months', () => {
  assert.equal(pointLabel({ from: '2026-12-05', to: '2026-12-05' }, 'day'), '05-dek 2026');
  assert.equal(pointLabel({ from: '2026-12-07', to: '2026-12-13' }, 'week'), '07-dek 2026 – 13-dek 2026');
  assert.equal(pointLabel({ from: '2026-12-05', to: '2026-12-31' }, 'month'), 'Dekabr 2026');
});

it('never shows a partial profit as the full one', () => {
  assert.deepEqual(profitView(figures({ profit: 0, known_profit: null })), { kind: 'known', amount: 0 });
  assert.deepEqual(profitView(figures({ known_profit: 30 })), { kind: 'partial', amount: 30 });
  assert.deepEqual(profitView(figures({})), { kind: 'unknown' });
});

it('puts the longest unsold first', () => {
  assert.equal(defaultSort('unsold'), 'last_sold:asc');
  assert.equal(defaultSort('all'), 'revenue:desc');
});

it('flips the order on the second click and always has a name for it', () => {
  assert.equal(toggleSort('revenue:desc', 'profit'), 'profit:desc');
  assert.equal(toggleSort('profit:desc', 'profit'), 'profit:asc');
  assert.equal(toggleSort('profit:asc', 'profit'), 'profit:desc');
  assert.equal(toggleSort('profit:desc', 'name'), 'name:asc');
  const known = SORT_CHOICES.map((c) => c.id);
  for (const by of ['name', 'price', 'cost', 'quantity', 'stock', 'revenue', 'profit', 'margin'] as const) {
    const first = toggleSort('last_sold:asc', by);
    assert.ok(known.includes(first) && known.includes(toggleSort(first, by)), by);
  }
});

it('shows the cost at sale time only when it differs from the current one', () => {
  const row = { cost: 520000, sold_quantity: 4, missing_cost_quantity: 0, unit_cost: 13000 };
  assert.equal(costWhenSold(row), 130000);
  assert.equal(costWhenSold({ ...row, cost: 52000 }), null);
  assert.equal(costWhenSold({ ...row, cost: null, missing_cost_quantity: 2 }), 'unknown');
  assert.equal(costWhenSold({ ...row, sold_quantity: 0, cost: 0 }), null);
  assert.equal(costWhenSold({ ...row, unit_cost: null }), null);
});
