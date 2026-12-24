import assert from 'node:assert/strict';
import test from 'node:test';
import { findAddedIds, isAlreadyAddedError, markAddedByBarcode } from './masterCatalog';
import { normalizeMasterProducts } from './reportNormalizers';

const page = (flag?: boolean) =>
  normalizeMasterProducts({
    total: 2,
    items: [
      { id: 1, name: 'Cola', product_bar_code: '47800001', already_added: flag },
      { id: 2, name: 'Fanta', product_bar_code: '47800002' },
    ],
  });

test('already_added is read from the list and is false on older servers', () => {
  assert.deepEqual(page(true).items.map((item) => item.alreadyAdded), [true, false]);
  assert.deepEqual(page().items.map((item) => item.alreadyAdded), [false, false]);
});

test('typed barcode marks the product even without the list flag', async () => {
  const result = await markAddedByBarcode(page(), ' 47800001 ', async () => true);
  assert.equal(result.barcodeAdded, true);
  assert.deepEqual(result.page.items.map((item) => item.alreadyAdded), [true, false]);
});

test('names, short codes and already flagged items need no barcode request', async () => {
  const fail = async (): Promise<boolean> => assert.fail('unexpected request');
  assert.equal((await markAddedByBarcode(page(), 'cola', fail)).barcodeAdded, false);
  assert.equal((await markAddedByBarcode(page(), '478', fail)).barcodeAdded, false);
  assert.equal((await markAddedByBarcode(page(true), '47800001', fail)).barcodeAdded, true);
});

test('bulk conflict finds the products the store has', async () => {
  assert.deepEqual(await findAddedIds(page().items, async (code) => code === '47800002'), [2]);
  assert.equal(isAlreadyAddedError({ code: 'store_product_already_added' }), true);
  assert.equal(isAlreadyAddedError(new Error('x')), false);
  assert.equal(isAlreadyAddedError(null), false);
});
