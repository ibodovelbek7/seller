import assert from 'node:assert/strict';
import test from 'node:test';
import { formatQuantity, mapOrderLines, parseItemsSummary } from './orderItems';

test('fractional quantities are kept and float noise is removed', () => {
  assert.equal(formatQuantity(1.1), '1.1');
  assert.equal(formatQuantity(0.125), '0.125');
  assert.equal(formatQuantity(2.0), '2');
  assert.equal(formatQuantity(0.1 + 0.2), '0.3');
});

test('summary keeps commas inside product names and decimal quantities', () => {
  const lines = parseItemsSummary(
    '1× Qovurilgan tovuq oyoqchalari — 100 gramm, 1× Sochnaya Dolina banan-olma nektari, 1 l, 1.1× Qovurilgan tovuq qanotchalari— 1 kg'
  );
  assert.deepEqual(
    lines.map((line) => [line.quantityLabel, line.name]),
    [
      ['1', 'Qovurilgan tovuq oyoqchalari — 100 gramm'],
      ['1', 'Sochnaya Dolina banan-olma nektari, 1 l'],
      ['1.1', 'Qovurilgan tovuq qanotchalari— 1 kg'],
    ]
  );
});

test('order lines use the stored quantity, unit, price and total', () => {
  const [line] = mapOrderLines([
    {
      id: 5,
      item_name: 'Qanotchalar',
      quantity: 1.1,
      sale_unit: 'kg',
      price_snapshot: 75000,
      total_item_amount: 82500,
    },
  ]);
  assert.equal(line.quantityLabel, '1.1 kg');
  assert.equal(line.unitPrice, 75000);
  assert.equal(line.lineTotal, 82500);
});

test('customer comment and set choices reach the order line', () => {
  const [line] = mapOrderLines([
    {
      item_name: 'Kombo', quantity: 1.5, sale_unit: 'kg', price_snapshot: 10000, total_item_amount: 15000,
      comment: ' Piyozsiz ', selections: [{ group_name: 'Ichimlik', product_name: 'Cola', variation_name: '0.5 l', quantity: 2 }],
    },
  ]);
  assert.deepEqual([line.quantityLabel, line.comment, line.options], ['1.5 kg', 'Piyozsiz', ['2 × Cola, 0.5 l']]);
});
