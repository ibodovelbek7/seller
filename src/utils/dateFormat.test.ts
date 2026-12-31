import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  formatDateShort,
  formatDateTime,
  formatReceiptTime,
  formatTime,
  tashkentInputToIso,
  toTashkentInput,
} from './dateFormat';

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

test('the first hours of the new year stay in January whatever the zone of the browser', () => {
  for (const time of ['00:00', '02:30', '04:59']) {
    const iso = new Date(`2027-01-01T${time}:00+05:00`).toISOString();
    assert.match(iso, /^2026-12-31T/);
    assert.equal(formatDateShort(iso), '01-yan 2027');
    assert.equal(formatReceiptTime(iso), `01.01.2027 ${time}`);
    assert.equal(toTashkentInput(iso), `2027-01-01T${time}`);
    assert.equal(tashkentInputToIso(`2027-01-01T${time}`), iso);
    // Mintaqasiz vaqt ham Toshkent vaqti.
    assert.equal(formatReceiptTime(`2027-01-01 ${time}:00`), `01.01.2027 ${time}`);
  }
});
