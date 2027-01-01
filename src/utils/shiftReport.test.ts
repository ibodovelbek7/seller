import assert from 'node:assert/strict';
import test from 'node:test';
import { shiftDifference, shiftOpenedByOther } from './shiftReport';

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
