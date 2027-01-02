import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCloseShiftPayload,
  buildCreateDebtorPayload,
  buildCreateDebtPayload,
  buildDebtPaymentPayload,
  buildPosCheckoutPayload,
  buildRefundPayload,
  buildUpdateDebtorPayload,
  buildUpdateDebtPayload,
  confirmedDebtor,
  debtorBalance,
  debtEntryKind,
  mapDebtDocumentStatusLabelUz,
  mapDebtPaymentMethodLabelUz,
  mapPosPaymentMethodLabelUz,
} from './posDebtsHelpers';

test('buildPosCheckoutPayload enforces cash change math and schema keys', () => {
  const payload = buildPosCheckoutPayload({
    offlineId: 'off-123',
    shiftId: 4,
    items: [
      { productId: 10, quantity: 2, unitPrice: 5000 },
      { productId: '12', quantity: 1, unitPrice: 20000, discountAmount: 2000 },
    ],
    discountTotal: 2000,
    mode: 'cash',
    cashReceived: 30000,
    soldAt: '2026-12-10T10:00:00Z',
  });

  assert.equal(payload.subtotal, 30000);
  assert.equal(payload.discount_total, 2000);
  assert.equal(payload.total_amount, 28000);
  assert.equal(payload.paid_amount, 30000);
  assert.equal(payload.change_amount, 2000);
  assert.equal(payload.cash_amount, 28000);
  assert.equal(payload.card_amount, 0);
  assert.equal(payload.debtor_id, null);
  assert.equal(payload.payment_method, 'cash');
  assert.equal(payload.items[0].discount_amount, 0);
});

test('buildPosCheckoutPayload supports mix split (cash+card without debtor OR partial paid with debtor)', () => {
  const fullMix = buildPosCheckoutPayload({
    offlineId: 'off-mix-1',
    shiftId: 7,
    items: [{ productId: 10, quantity: 2, unitPrice: 50000 }],
    mode: 'mix',
    cashAmount: 40000,
    cardAmount: 60000,
  });
  assert.equal(fullMix.payment_method, 'mix');
  assert.equal(fullMix.paid_amount, 100000);
  assert.equal(fullMix.change_amount, 0);
  assert.equal(fullMix.debtor_id, null);

  const partialMix = buildPosCheckoutPayload({
    offlineId: 'off-mix-2',
    shiftId: 7,
    items: [{ productId: 10, quantity: 1, unitPrice: 100000 }],
    mode: 'mix',
    cashAmount: 30000,
    cardAmount: 0,
    debtorId: 5,
  });
  assert.equal(partialMix.payment_method, 'mix');
  assert.equal(partialMix.paid_amount, 30000);
  assert.equal(partialMix.cash_amount, 30000);
  assert.equal(partialMix.card_amount, 0);
  assert.equal(partialMix.debtor_id, 5);

  assert.throws(
    () =>
      buildPosCheckoutPayload({
        offlineId: 'off-mix-invalid',
        shiftId: 7,
        items: [{ productId: 10, quantity: 1, unitPrice: 100000 }],
        mode: 'mix',
        cashAmount: 30000,
        cardAmount: 0,
        debtorId: null,
      }),
    /qarzdor/i
  );
});

test('buildPosCheckoutPayload takes mixed-payment change out of the cash part', () => {
  const base = {
    offlineId: 'off-mix-change',
    shiftId: 7,
    items: [{ productId: 10, quantity: 1, unitPrice: 100000 }],
    mode: 'mix' as const,
  };
  const payload = buildPosCheckoutPayload({ ...base, cashAmount: 50000, cardAmount: 60000 });
  assert.equal(payload.cash_amount, 40000);
  assert.equal(payload.card_amount, 60000);
  assert.equal(payload.paid_amount, 100000);
  assert.equal(payload.change_amount, 0);
  assert.throws(() => buildPosCheckoutPayload({ ...base, cashAmount: 0, cardAmount: 110000 }), /Karta summasi/);
});

test('buildPosCheckoutPayload requires debtor_id for debt sales and sets paid_amount=0', () => {
  assert.throws(
    () =>
      buildPosCheckoutPayload({
        offlineId: 'off-debt-err',
        shiftId: 1,
        items: [{ productId: 5, quantity: 1, unitPrice: 15000 }],
        mode: 'debt',
      }),
    /qarzdor/i
  );

  const payload = buildPosCheckoutPayload({
    offlineId: 'off-debt-ok',
    shiftId: 1,
    items: [{ productId: 5, quantity: 1, unitPrice: 15000 }],
    mode: 'debt',
    debtorId: 9,
  });
  assert.equal(payload.payment_method, 'debt');
  assert.equal(payload.paid_amount, 0);
  assert.equal(payload.cash_amount, 0);
  assert.equal(payload.card_amount, 0);
  assert.equal(payload.debtor_id, 9);
});

test('buildCreateDebtorPayload sends ONLY extra="forbid" allowed keys (full_name, phone, note, credit_limit)', () => {
  const body = buildCreateDebtorPayload({
    fullName: 'Ali Valiyev',
    phone: '+998901234567',
    note: 'Doimiy mijoz',
    address: 'Yunusobod 7',
    creditLimit: 500000,
  });

  assert.deepEqual(Object.keys(body).sort(), ['credit_limit', 'full_name', 'note', 'phone']);
  assert.equal(body.full_name, 'Ali Valiyev');
  assert.equal(body.phone, '+998901234567');
  assert.equal(body.note, 'Doimiy mijoz · Manzil: Yunusobod 7');
  assert.equal(body.credit_limit, 500000);
});

test('buildCreateDebtPayload & buildUpdateDebtPayload follow exact backend debt keys', () => {
  const createBody = buildCreateDebtPayload({
    debtorId: 5,
    amount: 250000,
    dueDate: '2026-12-25',
    note: 'Non va choy',
    sendSmsNotification: true,
  });
  assert.deepEqual(createBody, {
    debtor_id: 5,
    amount: 250000,
    due_date: '2026-12-25',
    note: 'Non va choy',
    source: 'manual',
    order_id: null,
    send_sms_notification: true,
  });

  assert.throws(() => buildUpdateDebtPayload({}), /Kamida bitta/);
  const patchBody = buildUpdateDebtPayload({ dueDate: '2026-12-30' });
  assert.deepEqual(patchBody, { due_date: '2026-12-30' });
});

test('buildUpdateDebtorPayload & buildDebtPaymentPayload build strict bodies', () => {
  const upd = buildUpdateDebtorPayload({ creditLimit: null, note: 'VIP' });
  assert.deepEqual(upd, { note: 'VIP', credit_limit: null });

  const pay = buildDebtPaymentPayload({
    debtId: 77,
    amount: 100000,
    paymentMethod: 'payme',
    note: 'Oylikdan',
    sendSmsReceipt: false,
  });
  assert.deepEqual(pay, {
    debt_id: 77,
    amount: 100000,
    payment_method: 'payme',
    note: 'Oylikdan',
    send_sms_receipt: false,
  });
});

test('buildRefundPayload validates remaining quantities and prefers sale_item_id', () => {
  const ok = buildRefundPayload({
    reason: 'Brak',
    refundMethod: 'cash',
    lines: [
      { saleItemId: 900, productId: 10, maxRefundableQty: 3, requestedQty: 2 },
      { saleItemId: 901, productId: 11, maxRefundableQty: 2, requestedQty: 0 },
    ],
  });
  assert.deepEqual(ok, {
    reason: 'Brak',
    refund_method: 'cash',
    items: [{ sale_item_id: 900, quantity: 2 }],
  });

  assert.throws(
    () =>
      buildRefundPayload({
        reason: 'Brak',
        refundMethod: 'card',
        lines: [{ saleItemId: 900, productId: 10, maxRefundableQty: 1, requestedQty: 2 }],
      }),
    /oshib ketdi/
  );
});

test('buildCloseShiftPayload uses actual_cash (never counted_cash) and maps labels', () => {
  assert.deepEqual(buildCloseShiftPayload({ actualCash: 1000000, note: ' Hammasi joyida ' }), {
    actual_cash: 1000000,
    note: 'Hammasi joyida',
  });
  assert.equal(buildCloseShiftPayload({ actualCash: 0, expectedCash: 1500.5 }).expected_cash, 1500.5);
  assert.equal(mapPosPaymentMethodLabelUz('mix'), 'Aralash');
  assert.equal(mapDebtPaymentMethodLabelUz('bank_transfer'), 'Bank o‘tkazma');
});

const nasiya = {
  offlineId: 'off-nasiya',
  shiftId: 1,
  items: [{ productId: 10, quantity: 1, unitPrice: 50000 }],
  mode: 'debt' as const,
  debtorId: 101,
  dueDate: '2027-01-15',
  debtNote: ' oyligidan ',
  sendSms: false,
};

test('a nasiya sale names the chosen customer and carries due date, note and SMS choice', () => {
  const payload = buildPosCheckoutPayload(nasiya);
  assert.equal(payload.debtor_id, 101);
  assert.equal(payload.debt_due_date, '2027-01-15');
  assert.equal(payload.debt_note, 'oyligidan');
  assert.equal(payload.send_sms, false);
});

test('a cash sale carries no leftovers of an earlier nasiya or card choice', () => {
  const payload = buildPosCheckoutPayload({
    ...nasiya,
    mode: 'cash',
    debtorId: null,
    cashReceived: 50000,
    cardChannel: 'click',
  });
  for (const key of ['debt_due_date', 'debt_note', 'send_sms', 'card_channel']) assert.ok(!(key in payload), key);
});

test('a card sale says through which channel the money came', () => {
  const payload = buildPosCheckoutPayload({ ...nasiya, mode: 'card', debtorId: null, cardChannel: 'payme' });
  assert.equal(payload.card_channel, 'payme');
  assert.equal(mapPosPaymentMethodLabelUz('card', 'payme'), 'Payme QR');
  assert.equal(mapPosPaymentMethodLabelUz('card', 'terminal'), 'Karta (terminal)');
});

test('another customer is never taken instead of the chosen one', () => {
  assert.deepEqual(confirmedDebtor('101', { id: 101 }), { id: 101 });
  assert.equal(confirmedDebtor('101', { id: 1 }), null);
  assert.equal(confirmedDebtor('101', null), null);
});

test('debt 100 000 with 30 000 paid is 70 000 and is not reduced twice', () => {
  const dto = { total_debt: 70000, total_paid: 30000, overdue_amount: 0, status: 'active' };
  assert.deepEqual(debtorBalance(dto), { remaining: 70000, status: 'active' });
  assert.equal(debtorBalance({ total_debt: 70000, overdue_amount: 5 }).status, 'overdue');
  assert.equal(debtorBalance({ total_debt: 0 }).status, 'closed');
});

test('returned goods are neither a payment nor a new debt', () => {
  assert.equal(debtEntryKind({ kind: 'return', type: 'add', amount: -13040 }), 'return');
  // Eski server `kind` yubormaydi: manfiy qo‘shish qaytarishdir.
  assert.equal(debtEntryKind({ type: 'add', amount: -13040 }), 'return');
  assert.equal(debtEntryKind({ type: 'add', amount: 13040 }), 'issue');
  assert.equal(debtEntryKind({ type: 'payment', amount: 500 }), 'payment');
});

test('a closed debt says why it was closed', () => {
  assert.equal(mapDebtDocumentStatusLabelUz('paid', 'returned'), 'Mahsulot qaytarilgan');
  assert.equal(mapDebtDocumentStatusLabelUz('paid', 'paid_and_returned'), 'To‘langan va qaytarilgan');
  assert.equal(mapDebtDocumentStatusLabelUz('paid', 'paid'), 'To‘langan');
  assert.equal(mapDebtDocumentStatusLabelUz('paid'), 'To‘langan');
  assert.equal(mapDebtDocumentStatusLabelUz('overdue', null), 'Muddati o‘tgan');
});
