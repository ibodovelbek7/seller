import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courierState, dialablePhone } from './orderCourier';

test('courier text follows the order status', () => {
  assert.equal(courierState({ status: 'delivered' }).text, 'Buyurtma mijozga yetkazilgan');
  assert.equal(courierState({ status: 'preparing', courierNotFound: true }).notFound, true);
  assert.equal(courierState({ status: 'delivered', courierNotFound: true }).notFound, false);
  assert.equal(courierState({ status: 'preparing', courierName: 'Ali' }).title, 'Ali');
  assert.equal(courierState({ status: 'ready' }).title, 'Kuryer qidirilmoqda');
});

test('masked phones cannot be dialled', () => {
  assert.equal(dialablePhone('+998 90 *** ** 12', null), null);
  assert.equal(dialablePhone('+998 90 *** 12', '90 123 45 67'), '+998901234567');
  assert.equal(dialablePhone('+998 90 123-45-67'), '+998901234567');
});
