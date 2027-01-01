import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftDifference, shiftNetTurnover, shiftOpenedByOther } from './shiftReport';

test('an open shift has no cash difference yet', () => {
  assert.equal(shiftDifference({ is_open: true, difference: null }).tone, 'open');
});

test('a closed shift tells a shortage from a surplus', () => {
  assert.deepEqual(shiftDifference({ is_open: false, difference: -30 }), {
    label: 'Kam chiqdi',
    tone: 'short',
    amount: 30,
  });
  assert.equal(shiftDifference({ is_open: false, difference: 5 }).tone, 'over');
  assert.equal(shiftDifference({ is_open: false, difference: 0 }).tone, 'exact');
});

test('the opener is named only when it was somebody else', () => {
  assert.equal(shiftOpenedByOther({ cashier_id: 2, opened_by_id: 1, opened_by_name: 'Ega' }), 'Ega');
  assert.equal(shiftOpenedByOther({ cashier_id: 2, opened_by_id: 2, opened_by_name: 'Ali' }), null);
  // Eski smenalarda ochgan odam yozilmagan.
  assert.equal(shiftOpenedByOther({ cashier_id: 2 }), null);
});

test('returned money is not counted as turnover', () => {
  const shift = { cash_revenue: 236550, card_revenue: 98850, cash_refunds: 231700, card_refunds: 0 };
  assert.equal(shiftNetTurnover(shift), 103700);
  assert.equal(shiftNetTurnover(null), 0);
});
