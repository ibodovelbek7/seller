import assert from 'node:assert/strict';
import test from 'node:test';
import type { BusinessCompare, BusinessSelection } from '../services/businessApi';
import { businessQuery, cardLabel, changeText, chartScale, isReady, money, percentText, periodUnit, stepPeriod } from './business';

const c = (over: Partial<BusinessCompare>): BusinessCompare => ({
  key: 'net_profit', kind: 'money', value: 0, previous: 0, change: 0, growth_percent: null, turned: null, trend: 'same', ...over,
});
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');
const sel = (over: Partial<BusinessSelection> = {}): BusinessSelection => ({
  storeId: 'all', period: 'month', channel: 'all', ...over,
});

test('zarar o‘sganda o‘sish deb yozilmaydi', () => {
  const text = plain(changeText(c({ value: -4588817, previous: -3127915, change: -1460902, growth_percent: -46.7, trend: 'worse' })));
  assert.match(text, /^Zarar .* ga oshdi \(46\.7%\)$/);
  assert.ok(!text.includes('+'));
  assert.match(changeText(c({ value: -10, previous: -30, change: 20, growth_percent: 66.7 })), /kamaydi/);
});

test('nol asos, foydadan zarar va noma’lum qiymat', () => {
  assert.match(changeText(c({ value: 500, previous: 0, change: 500 })), /oldin 0 edi/);
  assert.match(changeText(c({ value: -5, previous: 5, change: -10, turned: 'to_loss' })), /zararga/);
  assert.match(changeText(c({ value: 5, previous: -5, change: 10, turned: 'to_profit' })), /foydaga/);
  assert.equal(changeText(c({ value: null, change: null })), 'Taqqoslab bo‘lmaydi');
  assert.match(changeText(c({ kind: 'percent', value: 10, previous: 15, change: -5 })), /^−5\.0 foiz punkti$/);
  assert.equal(money(null), 'N/A');
  assert.equal(percentText(null), 'N/A');
});

test('tannarxsiz savdo bo‘lsa foyda to‘liq deb atalmaydi', () => {
  assert.match(cardLabel('net_profit', false), /ma’lum qismi/);
  assert.equal(cardLabel('net_profit', true), 'Sof foyda');
});

test('davr yil chegarasidan to‘g‘ri o‘tadi', () => {
  const back = stepPeriod(sel(), { from: '2027-01-01', to: '2027-01-02' }, -1, '2027-01-02')!;
  assert.deepEqual([back.period, back.from, back.to], ['custom', '2026-12-01', '2026-12-31']);
  const forward = stepPeriod(back, { from: back.from!, to: back.to! }, 1, '2027-01-02')!;
  assert.deepEqual([forward.period, forward.from], ['month', undefined]);
  assert.equal(stepPeriod(sel(), { from: '2027-01-01', to: '2027-01-02' }, 1, '2027-01-02'), null);
  const week = stepPeriod(sel({ period: 'week' }), { from: '2026-12-28', to: '2027-01-02' }, -1, '2027-01-02')!;
  assert.deepEqual([week.from, week.to], ['2026-12-21', '2026-12-27']);
  const day = stepPeriod(sel({ period: 'yesterday' }), { from: '2027-01-01', to: '2027-01-01' }, 1, '2027-01-02')!;
  assert.equal(day.period, 'today');
  const range = stepPeriod(sel({ period: 'custom' }), { from: '2026-12-10', to: '2026-12-12' }, -1, '2027-01-02')!;
  assert.deepEqual([range.from, range.to], ['2026-12-07', '2026-12-09']);
  assert.equal(periodUnit('custom', '2026-01-01', '2026-12-31'), 'year');
  assert.equal(periodUnit('custom', '2024-02-01', '2024-02-29'), 'month');
});

test('so‘rovga faqat kerakli filtrlar tushadi', () => {
  assert.equal(businessQuery(sel({ from: '2026-01-01', to: '2026-01-02' })).from, undefined);
  assert.equal(isReady(sel({ period: 'custom', from: '2026-02-01', to: '2026-01-01' })), false);
  assert.equal(isReady(sel({ period: 'custom', from: '2026-01-01', to: '2026-01-01' })), true);
});

test('manfiy qiymatlar nol chizig‘idan pastda', () => {
  assert.deepEqual(chartScale([100, -300]), { top: 100, bottom: -300, span: 400, zero: 25 });
  assert.equal(chartScale([5, 10]).zero, 100);
  assert.equal(chartScale([-5]).zero, 0);
  assert.equal(chartScale([]).span, 0);
});
