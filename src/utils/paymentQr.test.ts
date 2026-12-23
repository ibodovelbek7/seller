import assert from 'node:assert/strict';
import test from 'node:test';
import type { PaymentQrDto } from '../services/posApi';
import { activePaymentQr, paymentQrLabel } from './paymentQr';

const qr = (provider: PaymentQrDto['provider']): PaymentQrDto => ({
  provider,
  image_url: `https://media.test/${provider}.webp`,
  updated_at: '2026-12-23T10:00:00+05:00',
});

test('a store without an uploaded QR has nothing to show', () => {
  assert.equal(activePaymentQr([], null), null);
  assert.equal(activePaymentQr([], 'click'), null);
});

test('the picked provider is shown, otherwise the first uploaded one', () => {
  const items = [qr('click'), qr('payme')];
  assert.equal(activePaymentQr(items, 'payme')?.provider, 'payme');
  assert.equal(activePaymentQr(items, null)?.provider, 'click');
  assert.equal(activePaymentQr(items, 'uzum')?.provider, 'click');
  assert.equal(paymentQrLabel('uzum'), 'Uzum Bank');
});
