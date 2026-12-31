import assert from 'node:assert/strict';
import { test } from 'node:test';
import { payoutMethodLabel, payoutStatusLabel, toCsv } from './settlementLabels';

test('raw payout codes become Uzbek labels', () => {
  assert.equal(payoutMethodLabel('BANK_TRANSFER'), 'Bank o‘tkazmasi');
  assert.equal(payoutMethodLabel('bank transfer'), 'Bank o‘tkazmasi');
  assert.equal(payoutMethodLabel('Uzum'), 'Uzum');
  assert.equal(payoutMethodLabel(null), '—');
  assert.equal(payoutStatusLabel('paid'), 'To‘langan');
  assert.equal(payoutStatusLabel('xyz'), 'Noma’lum');
});

test('csv escapes quotes and formulas', () => {
  assert.equal(toCsv([['=A1', 'a "b"', 5]]), '\uFEFF"\'=A1","a ""b""",5');
});
