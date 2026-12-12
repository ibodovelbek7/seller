import assert from 'node:assert/strict';
import test from 'node:test';
import { ExpenseCategoryItem, ExpenseFilterState, ExpenseItem, RecurringExpense } from '../types';
import {
  buildExpensesCsv,
  buildRecurringIcs,
  computeDaysRemainingTashkent,
  computeMonthlyEquivalent,
  countActiveExpenseFilters,
  filterAndSortExpenses,
  formatAuditEntrySummary,
  formatMonthLabelUz,
  getMonthRange,
  getPaymentMethodLabel,
  getTashkentMonthKey,
  getTashkentTodayIso,
  hexToCategoryTone,
  isSalaryCategory,
  isValidHexColor,
  isValidHttpUrl,
  isValidMaterialIcon,
  shiftMonthKey,
} from './expenseMeta';

test('Tashkent timezone date and month helpers work deterministically', () => {
  // 2026-12-12T20:30:00Z is 2026-12-13T01:30:00+05:00 in Tashkent
  const utcEvening = new Date('2026-12-12T20:30:00Z');
  assert.equal(getTashkentTodayIso(utcEvening), '2026-12-13');
  assert.equal(getTashkentMonthKey(utcEvening), '2026-12');
  assert.equal(shiftMonthKey('2026-01', -1), '2025-12');
  assert.equal(shiftMonthKey('2026-12', 1), '2027-01');
  assert.deepEqual(getMonthRange('2024-02'), { from: '2024-02-01', to: '2024-02-29' });
  assert.equal(formatMonthLabelUz(2026, 12), 'Dekabr 2026');
  assert.equal(formatMonthLabelUz('2026-03'), 'Mart 2026');
});

test('computeDaysRemainingTashkent and computeMonthlyEquivalent match spec', () => {
  assert.equal(computeDaysRemainingTashkent('2026-12-15', '2026-12-12'), 3);
  assert.equal(computeDaysRemainingTashkent('2026-12-10', '2026-12-12'), -2);
  assert.equal(computeMonthlyEquivalent(2_500_000, 'monthly'), 2_500_000);
  assert.equal(computeMonthlyEquivalent(12_000_000, 'yearly'), 1_000_000);
  assert.equal(computeMonthlyEquivalent(300_000, 'weekly'), 1_300_000);
});

test('payment methods, color hex, icon, and strict HTTP URL validation', () => {
  assert.equal(getPaymentMethodLabel('bank_transfer'), 'Hisob raqam');
  assert.equal(getPaymentMethodLabel('payme'), 'Payme');
  assert.equal(getPaymentMethodLabel(null), 'Ko‘rsatilmagan');

  assert.equal(hexToCategoryTone('#059669'), 'emerald');
  assert.equal(hexToCategoryTone('#8B5CF6'), 'purple');
  assert.equal(isValidHexColor('#0EA5E9'), true);
  assert.equal(isValidHexColor('emerald'), false);
  assert.equal(isValidMaterialIcon('home_work'), true);
  assert.equal(isValidMaterialIcon('bad icon!'), false);

  assert.equal(isValidHttpUrl('https://cdn.example.com/receipt.pdf'), true);
  assert.equal(isValidHttpUrl('http://files.local/img.png'), true);
  assert.equal(isValidHttpUrl('kassa_chiqim_123.jpg'), false);
  assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
});

test('isSalaryCategory identifies system salary category in uz/ru/en', () => {
  const salaryCat: ExpenseCategoryItem = {
    id: '13',
    key: 'salary',
    name: 'Ish haqi',
    description: '',
    icon: 'badge',
    colorHex: '#8B5CF6',
    tone: 'purple',
    isSystem: true,
    isArchived: false,
  };
  const rentCat: ExpenseCategoryItem = {
    ...salaryCat,
    id: '11',
    key: 'rent',
    name: 'Ijara',
    icon: 'home_work',
  };
  assert.equal(isSalaryCategory(salaryCat), true);
  assert.equal(isSalaryCategory(rentCat), false);
});

test('filterAndSortExpenses filters by ISO date, categoryId, paymentMethod (including null), and sort', () => {
  const items: ExpenseItem[] = [
    {
      id: '1',
      storeId: '5',
      title: 'Dekabr ijarasi',
      category: 'rent',
      categoryId: '11',
      categoryLabel: 'Ijara',
      amount: 2_500_000,
      dateLabel: '01 Dek',
      expenseDateIso: '2026-12-01',
      monthKey: '2026-12',
      paymentMethod: 'bank_transfer',
      isRecurring: true,
      createdByName: 'Elbek Ibodov',
    },
    {
      id: '2',
      storeId: '5',
      title: 'Elektr to‘lovi',
      category: 'utilities',
      categoryId: '12',
      categoryLabel: 'Kommunal',
      amount: 450_000,
      dateLabel: '12 Dek',
      expenseDateIso: '2026-12-12',
      monthKey: '2026-12',
      paymentMethod: 'click',
      isRecurring: false,
      createdByName: 'Ali Valiyev',
    },
    {
      id: '3',
      storeId: '5',
      title: 'Eski kassa yozuvi',
      category: 'other',
      categoryId: '18',
      categoryLabel: 'Boshqa',
      amount: 120_000,
      dateLabel: '12 Dek',
      expenseDateIso: '2026-12-12',
      monthKey: '2026-12',
      paymentMethod: null,
      isRecurring: false,
      createdByName: 'Ali Valiyev',
    },
  ];

  const baseFilters: ExpenseFilterState = {
    categoryIds: [],
    datePreset: 'all',
    startDate: '',
    endDate: '',
    minAmount: '',
    maxAmount: '',
    paymentMethods: [],
    recurringFilter: 'all',
    createdBy: 'all',
    sortBy: 'newest',
  };

  assert.equal(countActiveExpenseFilters(baseFilters), 0);

  const todayOnly = filterAndSortExpenses(
    items,
    { ...baseFilters, datePreset: 'today' },
    '2026-12',
    '',
    '2026-12-12'
  );
  assert.deepEqual(
    todayOnly.map((i) => i.id),
    ['3', '2']
  );

  const byMethod = filterAndSortExpenses(
    items,
    { ...baseFilters, paymentMethods: ['click'], sortBy: 'amount_asc' },
    '2026-12',
    '',
    '2026-12-12'
  );
  assert.deepEqual(
    byMethod.map((i) => i.id),
    ['2']
  );
});

test('audit formatter, CSV builder, and ICS builder format cleanly', () => {
  const summary = formatAuditEntrySummary({
    id: 55,
    action: 'update',
    changes: {
      amount: { old: '450000.00', new: '480000.00' },
      payment_method: { old: 'cash', new: 'payme' },
    },
    reason: 'Tarif oshdi',
    effective_date: '2026-12-12',
    changed_by: 'Elbek Ibodov',
    changed_by_id: 17,
    created_at: '2026-12-12T18:02:41+05:00',
  });
  assert.match(summary, /Summa: 450000\.00 → 480000\.00/);
  assert.match(summary, /To‘lov usuli: Naqd pul → Payme/);
  assert.match(summary, /Sabab: Tarif oshdi/);

  const csv = buildExpensesCsv([
    {
      id: '128',
      storeId: '5',
      title: 'Dekabr, ijarasi',
      category: 'rent',
      categoryLabel: 'Ijara',
      amount: 2500000,
      dateLabel: '01 Dek',
      expenseDateIso: '2026-12-01',
      paymentMethod: 'bank_transfer',
      isRecurring: true,
      createdByName: 'Elbek',
    },
  ]);
  assert.ok(csv.includes('"Dekabr, ijarasi"'));
  assert.ok(csv.includes('Hisob raqam'));

  const rec: RecurringExpense = {
    id: '4',
    storeId: '5',
    title: 'Do‘kon ijarasi',
    category: 'rent',
    categoryId: '11',
    categoryLabel: 'Ijara',
    amount: 2500000,
    monthlyEquivalent: 2500000,
    cycle: 'monthly',
    cycleLabel: 'Oylik',
    nextDueDateIso: '2027-01-01',
    nextDueDateLabel: '01 Yan',
    endDateIso: null,
    daysRemaining: 20,
    autoCreate: true,
    isActive: true,
    paymentMethod: 'bank_transfer',
  };
  const ics = buildRecurringIcs([rec], 'Olibkel Market');
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('RRULE:FREQ=MONTHLY'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270101'));
});
