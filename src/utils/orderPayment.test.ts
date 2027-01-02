import assert from 'node:assert/strict';
import { test } from 'node:test';
import { customerPayment, formatRate, payoutState } from './orderPayment';

test('only a confirmed payment is shown as paid', () => {
  assert.equal(customerPayment('CLICK', 'paid').isPaid, true);
  for (const status of ['pending', 'failed', 'refunded', 'canceled', null]) {
    assert.equal(customerPayment('CLICK', status).isPaid, false);
  }
  assert.equal(customerPayment('CLICK', 'pending').label, 'To‘lanmagan');
  assert.equal(customerPayment('cash', 'pending').label, 'To‘lanmagan');
  assert.equal(customerPayment('CLICK', 'refunded').label, 'Mijozga qaytarilgan');
});

test('money still owed to the store never looks paid', () => {
  assert.equal(payoutState('paid')?.tone, 'paid');
  for (const state of ['partially_paid', 'awaiting_payout', 'not_due', 'cancelled', 'refunded', 'not_recorded']) {
    assert.notEqual(payoutState(state)?.tone, 'paid');
  }
  assert.equal(payoutState(undefined), null);
});

test('rate keeps two digits and never invents a value', () => {
  assert.equal(formatRate(7.5), '7.5%');
  assert.equal(formatRate(0), '0%');
  assert.equal(formatRate(null), '');
});
