import assert from 'node:assert/strict';
import test from 'node:test';
import { comparisonText } from './expenseMeta';
import { emptyDaysText, rangeProblem } from './business';
import { forgetRange, monthOrYear, recallRange, rememberRange } from './screenRange';

const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

test('tanlangan davr bog‘langan sahifaga o‘tadi va yangidan ochilganda unutiladi', () => {
  const december = { from: '2026-12-01', to: '2026-12-31' };
  rememberRange('expenses', december);
  assert.deepEqual(recallRange('expenses'), december);
  assert.equal(recallRange('profit-loss'), null);
  forgetRange('expenses');
  assert.equal(recallRange('expenses'), null);
});

test('to‘liq oy va yil taniladi, oddiy oraliq esa oraliqligicha qoladi', () => {
  const today = '2027-01-02';
  assert.deepEqual(monthOrYear({ from: '2026-12-01', to: '2026-12-31' }, today), { year: 2026, month: 12 });
  assert.deepEqual(monthOrYear({ from: '2026-01-01', to: '2026-12-31' }, today), { year: 2026, month: 'all' });
  assert.deepEqual(monthOrYear({ from: '2027-01-01', to: '2027-01-02' }, today), { year: 2027, month: 1 });
  assert.deepEqual(monthOrYear({ from: '2027-01-01', to: '2027-03-05' }, '2027-03-05'), { year: 2027, month: 'all' });
  assert.equal(monthOrYear({ from: '2026-12-01', to: '2026-12-10' }, today), null);
  assert.equal(monthOrYear({ from: '2027-01-02', to: '2027-01-02' }, today), null);
  assert.equal(monthOrYear(null, today), null);
});

test('noto‘g‘ri oraliq sababi aytiladi', () => {
  assert.match(rangeProblem({ period: 'custom', from: '2027-01-03', to: '2027-01-02' }) ?? '', /keyin turibdi/);
  assert.match(rangeProblem({ period: 'custom', from: '', to: '2027-01-02' }) ?? '', /to‘liq tanlang/);
  assert.match(rangeProblem({ period: 'custom', from: '2020-01-01', to: '2027-01-02' }) ?? '', /3 yildan/);
  assert.equal(rangeProblem({ period: 'custom', from: '2027-01-01', to: '2027-01-31' }), null);
  assert.equal(rangeProblem({ period: 'month' }), null);
});

test('xarajat faqat teng kunlar bilan solishtiriladi', () => {
  const january = { from: '2027-01-01', to: '2027-01-31', previous_from: '2026-12-01', previous_to: '2026-12-02' };
  const none = plain(comparisonText({ ...january, previous_total_amount: 0, compared_to: '2027-01-02', compared_amount: 7515615 }));
  assert.match(none, /7 515 615 so‘m/);
  assert.match(none, /xarajat bo‘lmagan, foiz hisoblanmaydi$/);
  const full = comparisonText({ from: '2026-12-01', to: '2026-12-31', previous_from: '2026-11-01', previous_to: '2026-11-30', previous_total_amount: 500, compared_to: '2026-12-31' });
  assert.match(full, /^oldingi davr: .*\(500 so‘m\)$/);
});

test('savdosiz kunlar nomma-nom aytiladi', () => {
  assert.equal(emptyDaysText({ days_without_sales: 2, empty_days: ['2026-12-30', '2026-12-31'] }), '30-dekabr, 31-dekabr');
  assert.equal(emptyDaysText({ days_without_sales: 0, empty_days: [] }), '');
  assert.equal(emptyDaysText({ days_without_sales: 3 }), '');
  const many = Array.from({ length: 9 }, (_, i) => `2026-12-0${i + 1}`);
  assert.match(emptyDaysText({ days_without_sales: 9, empty_days: many }), /va yana 2 kun$/);
});
