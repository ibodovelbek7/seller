import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDateShort, formatDateTime, formatTime } from './dateFormat';

test('month names are Uzbek and time is Tashkent 24h', () => {
  assert.equal(formatDateShort('2026-12-23T10:00:00Z'), '23-dek 2026');
  assert.equal(formatDateTime('2026-12-29T09:05:00Z'), '29-dek, 14:05');
  assert.equal(formatDateTime('2026-12-31T19:30:00Z'), '01-yan, 00:30');
  assert.equal(formatTime(new Date('2026-01-01T20:00:00Z')), '01:00');
});

test('plain dates keep their day, bad values are shown as they are', () => {
  assert.equal(formatDateShort('2026-06-01'), '01-iyn 2026');
  assert.equal(formatDateShort('kecha'), 'kecha');
  assert.equal(formatDateTime(null), '—');
});
