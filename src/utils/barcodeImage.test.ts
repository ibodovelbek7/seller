import assert from 'node:assert/strict';
import test from 'node:test';
import { encodeBarcode } from './barcodeImage';

test('EAN-13 matches the published pattern', () => {
  assert.deepEqual(encodeBarcode(' 5901234123457 '), {
    format: 'EAN-13',
    bits:
      '101' + '000101101001110110011001001101111010011101' + '01010' +
      '110011011011001000010101110010011101000100' + '101',
  });
});

test('UPC-A is drawn as EAN-13 with a leading zero', () => {
  assert.deepEqual(encodeBarcode('036000291452'), encodeBarcode('0036000291452'));
});

test('EAN-8 has 67 modules', () => {
  const result = encodeBarcode('96385074');
  assert.equal(result?.format, 'EAN-8');
  assert.equal(result?.bits.length, 67);
});

test('wrong check digits and other codes fall back to Code 128', () => {
  assert.equal(encodeBarcode('5901234123450')?.format, 'CODE-128');
  assert.equal(encodeBarcode('47800001')?.format, 'CODE-128');
  assert.equal(encodeBarcode('ABC-12')?.format, 'CODE-128');
});

test('codes that cannot be drawn return null', () => {
  assert.equal(encodeBarcode(''), null);
  assert.equal(encodeBarcode('шк-1'), null);
});
