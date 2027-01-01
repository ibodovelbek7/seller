import assert from 'node:assert/strict';
import { it } from 'node:test';
import type { ProductFiguresDto } from '../services/financeAnalyticsApi';
import { daysBetween, defaultGroup, defaultSort, periodQuery, pointLabel, profitView } from './productReport';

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
