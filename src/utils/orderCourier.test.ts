import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courierCar, courierState, dialablePhone, tripLabel } from './orderCourier';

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

test('trip status and car are readable, unknown codes stay hidden', () => {
  assert.equal(tripLabel('in_progress'), 'Kuryer mijozga yo‘lda');
  assert.equal(tripLabel('something_new'), null);
  assert.equal(courierCar({ car_color: 'Oq', car_model: 'Cobalt', car_number: '80A123BC' }), 'Oq Cobalt · 80A123BC');
  assert.equal(courierCar({ car_number: '80A123BC' }), '80A123BC');
  assert.equal(courierCar(null), '');
});
