import assert from 'node:assert/strict';
import test from 'node:test';
import { maskPhone, smsRecipientRole, smsTypeLabel } from './smsLabels';

test('phone numbers are masked in lists', () => {
  assert.equal(maskPhone('+998901234567'), '+998 90 ••• 45 67');
  assert.equal(maskPhone('90 123 45 67'), '+998 90 ••• 45 67');
  assert.equal(maskPhone(null), '—');
});

test('internal SMS names never reach the seller', () => {
  assert.equal(smsTypeLabel('debt_added', 'seller_debt'), 'Nasiya yozildi');
  assert.equal(smsTypeLabel('something_new', 'seller_debt'), 'Nasiya xabari');
  assert.equal(smsTypeLabel(null, null), 'Tizim xabari');
});

test('recipient roles follow the API values', () => {
  assert.equal(smsRecipientRole('store_staff'), 'staff');
  assert.equal(smsRecipientRole('seller'), 'owner');
  assert.equal(smsRecipientRole('customer', 'seller_debt'), 'debtor');
  assert.equal(smsRecipientRole('customer', 'seller_order'), 'customer');
});
