import assert from 'node:assert/strict';
import { test } from 'node:test';
import { periodLabel, periodQuery, shiftPeriod } from './settlementPeriod';
import { getTashkentTodayIso } from './expenseMeta';

test('stepping crosses the year and never enters the future', () => {
  const today = '2027-01-01';
  assert.deepEqual(shiftPeriod({ year: 2027, month: 1 }, -1, today), { year: 2026, month: 12 });
  assert.deepEqual(shiftPeriod({ year: 2026, month: 12 }, 1, today), { year: 2027, month: 1 });
  assert.deepEqual(shiftPeriod({ year: 2027, month: 1 }, 1, today), { year: 2027, month: 1 });
  assert.deepEqual(shiftPeriod({ year: 2027, month: 'all' }, 1, today), { year: 2027, month: 'all' });
  assert.deepEqual(shiftPeriod({ year: 2027, month: 'all' }, -1, today), { year: 2026, month: 'all' });
});

test('new year night in Tashkent is already January', () => {
  for (const time of ['00:00', '02:30', '04:59']) {
    assert.equal(getTashkentTodayIso(new Date(`2027-01-01T${time}:00+05:00`)), '2027-01-01');
  }
});

test('all periods send no year', () => {
  assert.deepEqual(periodQuery({ year: 'all', month: 3 }), { month: 'all' });
  assert.deepEqual(periodQuery({ year: 2026, month: 12 }), { year: 2026, month: 12 });
  assert.equal(periodLabel({ year: 2026, month: 12 }), 'Dekabr 2026');
});
