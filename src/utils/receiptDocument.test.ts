import test from 'node:test';
import assert from 'node:assert/strict';
import type { PosSaleDetailDto } from '../services/posApi';
import type { DebtRepaymentReceipt } from '../types';
import {
  buildRepaymentReceipt,
  buildSaleReceipt,
  receiptFileName,
  receiptToHtml,
  receiptToText,
} from './receiptDocument';

const store = { name: 'Olibkel <Market>', address: 'Chilonzor 5' };

const sale = {
  id: 5,
  receipt_number: '#POS-2026-000005',
  total_amount: 180000,
  final_amount: 180000,
  subtotal_amount: 200000,
  discount_amount: 20000,
  payment_method: 'cash',
  cashier: { id: 7, name: 'Ali' },
  customer: null,
  sold_at: '2026-12-23T10:05:00',
  cash_amount: 180000,
  card_amount: 0,
  debt_amount: 0,
  paid_amount: 200000,
  change_amount: 20000,
  refunded_amount: 0,
  items: [{ id: 1, sale_item_id: 1, product_id: 1, name: 'Cola', quantity: 2, unit_price: 100000 }],
} as unknown as PosSaleDetailDto;

test('sale receipt carries discount, total and change', () => {
  const text = receiptToText(buildSaleReceipt(store, sale)!);
  assert.match(text, /Chek #POS-2026-000005/);
  assert.match(text, /Sana: 23\.12\.2026 10:05/);
  assert.match(text, /2 x 100 000 so‘m = 200 000 so‘m/);
  assert.match(text, /Chegirma: -20 000 so‘m/);
  assert.match(text, /JAMI: 180 000 so‘m/);
  assert.match(text, /Qabul qilindi: 200 000 so‘m\nQaytim: 20 000 so‘m/);
  assert.doesNotMatch(text, /Naqd:/);
  assert.doesNotMatch(text, /YAKUNIY/);
});

test('mixed sale lists each part, refund is shown', () => {
  const mixed = { ...sale, payment_method: 'mixed', cash_amount: 80000, card_amount: 50000, debt_amount: 50000, change_amount: 0, refunded_amount: 10000 };
  const text = receiptToText(buildSaleReceipt(store, mixed)!);
  assert.match(text, /Naqd: 80 000 so‘m\nKarta: 50 000 so‘m\nNasiyaga: 50 000 so‘m/);
  assert.match(text, /JAMI: 180 000 so‘m/);
  assert.match(text, /vozvrat\): -10 000 so‘m\nYAKUNIY SUMMA: 170 000 so‘m/);
});

test('no sale means no receipt to print or share', () => {
  assert.equal(buildSaleReceipt(store, null), null);
});

test('html is escaped and the file name is safe', () => {
  const doc = buildSaleReceipt(store, sale)!;
  assert.doesNotMatch(receiptToHtml(doc), /<Market>/);
  assert.equal(receiptFileName(doc), 'chek-POS-2026-000005.png');
});

test('debt repayment receipt', () => {
  const text = receiptToText(
    buildRepaymentReceipt(store, {
      receiptNumber: '#TR-9', amountPaid: 30000, previousDebt: 100000, remainingDebt: 70000,
      dateLabel: '23-dek', cashierName: 'Ali', customerName: 'Vali', method: 'Naqd',
    } as DebtRepaymentReceipt)
  );
  assert.match(text, /TO‘LANDI: 30 000 so‘m/);
  assert.match(text, /Qolgan qarz: 70 000 so‘m/);
});

test('receipt shows the due date and note of the debt and the QR channel', () => {
  const debt = {
    ...sale,
    payment_method: 'mixed',
    cash_amount: 0,
    card_amount: 80000,
    debt_amount: 100000,
    card_channel: 'click',
    debt_due_date: '2027-01-15',
    debt_note: 'oyligidan',
  };
  const text = receiptToText(buildSaleReceipt(store, debt as PosSaleDetailDto)!);
  assert.match(text, /To‘lash muddati: 15-yan 2027/);
  assert.match(text, /Qarz izohi: oyligidan/);
  assert.match(text, /Click QR: 80 000 so‘m/);
});
