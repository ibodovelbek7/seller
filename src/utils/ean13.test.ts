import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateInternalEan13, isValidEan13 } from './ean13';

test('isValidEan13 checks the control digit', () => {
  assert.equal(isValidEan13('4006381333931'), true);
  assert.equal(isValidEan13('4006381333932'), false);
  assert.equal(isValidEan13('400638133393'), false);
});

test('generated internal codes are valid EAN-13 and never a taken one', () => {
  for (let i = 0; i < 200; i += 1) {
    const code = generateInternalEan13(() => false);
    assert.equal(isValidEan13(code), true);
    assert.match(code, /^20/);
  }
  const values = [0.5, 0.5, 0.25];
  const taken = generateInternalEan13(() => false, () => 0.5);
  const next = generateInternalEan13((code) => code === taken, () => values.shift()!);
  assert.notEqual(next, taken);
  assert.throws(() => generateInternalEan13(() => true));
});
