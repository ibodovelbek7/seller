import assert from 'node:assert/strict';
import { test } from 'node:test';
import { percentShares } from './percentShares';

test('no sales means 0% for every payment type', () => {
  assert.deepEqual(percentShares([0, 0, 0, 0]), [0, 0, 0, 0]);
});

test('shares never add up to 99% or 101%', () => {
  for (const amounts of [[1, 1, 1], [1, 1, 1, 1, 1, 1, 1], [335, 335, 330], [999, 1, 0, 0], [125, 125, 125, 625]]) {
    assert.equal(percentShares(amounts).reduce((a, b) => a + b, 0), 100, amounts.join());
  }
});

test('mixed sale: cash, card, debt and unallocated money all keep a share', () => {
  assert.deepEqual(percentShares([100, 100, 140, 60]), [25, 25, 35, 15]);
  assert.deepEqual(percentShares([0, 0, 0, 500]), [0, 0, 0, 100]);
});
