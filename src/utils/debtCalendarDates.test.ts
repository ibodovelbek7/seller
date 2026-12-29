import assert from 'node:assert/strict';
import test from 'node:test';
import { getTashkentTodayIso, shiftMonthKey, getMonthRange, addDaysIso } from './expenseMeta';
import { selectCalendarMonth } from './debtCalendarDates';
import { buildAnalyticsQueryForPeriod } from './chartHelpers';
import { formatMonthKey, mapActivityLogsToAuditEvents } from './staffHelpers';

for (const [input, expected] of [
  ['2026-12-31T23:59:00+05:00', '2026-12-31'],
  ['2027-01-01T00:00:00+05:00', '2027-01-01'],
  ['2027-01-01T02:30:00+05:00', '2027-01-01'],
  ['2027-01-01T04:59:00+05:00', '2027-01-01'],
]) {
  test(`Tashkent calendar date at ${input}`, () => {
    const now = new Date(input);
    const date = getTashkentTodayIso(now);
    assert.equal(date, expected);
    assert.equal(formatMonthKey(now), expected.slice(0, 7));
    assert.equal(selectCalendarMonth(date, date.slice(0, 7)), expected);
    const [year, month] = expected.split('-').map(Number);
    assert.deepEqual(buildAnalyticsQueryForPeriod(year, month, now), { period: 'month' });
  });
}

test('month navigation across years, short months and leap years', () => {
  const next = selectCalendarMonth('2026-12-31', shiftMonthKey('2026-12', 1));
  assert.equal(next, '2027-01-31');
  assert.equal(selectCalendarMonth(next, shiftMonthKey('2027-01', -1)), '2026-12-31');
  assert.equal(selectCalendarMonth(next, '2027-02'), '2027-02-01');
  assert.equal(selectCalendarMonth('2028-01-29', '2028-02'), '2028-02-29');
  assert.equal(getMonthRange('2027-02')?.to, '2027-02-28');
  assert.equal(addDaysIso('2026-12-31', 1), '2027-01-01');
});

test('staff audit records at Tashkent midnight match the local date filter', () => {
  const events = mapActivityLogsToAuditEvents({
    pagination: { total: 2, page: 1, limit: 20 },
    items: [
      { log_id: 1, action: 'pos.sale', created_at: '2026-12-31T19:00:00Z', title: 'Sale', amount: 100, ip_address: null },
      { log_id: 2, action: 'pos.sale', created_at: '2026-12-31T18:59:00Z', title: 'Sale', amount: 100, ip_address: null },
    ],
  }, '1', '2', Date.parse('2027-01-01T02:30:00+05:00'));
  assert.deepEqual(events.map(event => event.datePeriod), ['today', 'yesterday']);
  assert.deepEqual(events.map(event => event.timeLabel), ['00:00', '23:59']);
});
