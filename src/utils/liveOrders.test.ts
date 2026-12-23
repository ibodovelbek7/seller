import test from 'node:test';
import assert from 'node:assert/strict';
import { credentialRenewDelayMs, nextReconnectDelayMs, parseStoreOrderEvent } from './liveOrders';

test('parseStoreOrderEvent reads new and changed orders', () => {
  assert.deepEqual(
    parseStoreOrderEvent('{"event":"order.created","order_id":5,"store_id":7,"order_number":"O5"}'),
    { kind: 'created', orderId: 5, storeId: 7, orderNumber: 'O5' }
  );
  // Kuryer safari eski ko‘rinishdagi xabar yuboradi: event o‘rniga type.
  assert.equal(
    parseStoreOrderEvent('{"type":"order_status_updated","order_id":5,"store_id":7}')?.kind,
    'updated'
  );
});

test('parseStoreOrderEvent ignores foreign or broken messages', () => {
  for (const raw of ['', 'null', '[]', '{"event":"print"}', '{"order_id":"x","store_id":7}']) {
    assert.equal(parseStoreOrderEvent(raw), null);
  }
});

test('the credential is renewed before it expires', () => {
  assert.equal(credentialRenewDelayMs(3600), 2_880_000);
  assert.equal(credentialRenewDelayMs(undefined), 2_880_000);
  assert.equal(credentialRenewDelayMs(5), 30_000);
});

test('reconnect delay grows up to one minute', () => {
  assert.deepEqual([0, 1, 2, 10].map(nextReconnectDelayMs), [2_000, 4_000, 8_000, 60_000]);
});
