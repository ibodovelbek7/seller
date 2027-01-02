import assert from 'node:assert/strict';
import test from 'node:test';
import { ExpenseCategoryItem, ExpenseFilterState, RecurringExpense } from '../types';
import {
  buildRecurringIcs,
  computeDaysRemainingTashkent,
  computeMonthlyEquivalent,
  countActiveExpenseFilters,
  expenseDateRange,
  expenseFilterProblem,
  expenseFilterQuery,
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

const NO_FILTERS: ExpenseFilterState = {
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

test('every expense filter is sent to the server', () => {
  assert.equal(countActiveExpenseFilters(NO_FILTERS), 0);
  assert.deepEqual(
    Object.values(expenseFilterQuery(NO_FILTERS)).filter((v) => v !== undefined),
    []
  );
  assert.deepEqual(
    expenseFilterQuery(
      {
        ...NO_FILTERS,
        categoryIds: ['11', '12'],
        paymentMethods: ['click', 'unspecified'],
        minAmount: '500 000',
        maxAmount: '0',
        recurringFilter: 'one_time',
        createdBy: '7',
      },
      '  svet '
    ),
    {
      search: 'svet',
      category_id: '11,12',
      payment_method: 'click,unspecified',
      min_amount: 500000,
      max_amount: 0,
      recurring: 'one_time',
      created_by: 7,
    }
  );
});

test('expense dates follow Tashkent on New Year night', () => {
  const today = getTashkentTodayIso(new Date('2026-12-31T21:30:00Z'));
  assert.equal(today, '2027-01-01');
  const range = (datePreset: ExpenseFilterState['datePreset']) =>
    expenseDateRange({ ...NO_FILTERS, datePreset }, '2026-11', today);
  assert.deepEqual(range('today'), { from: '2027-01-01', to: '2027-01-01' });
  assert.deepEqual(range('month'), { from: '2027-01-01', to: '2027-01-31' });
  assert.deepEqual(range('prev_month'), { from: '2026-12-01', to: '2026-12-31' });
  assert.deepEqual(range('week'), { from: '2026-12-26', to: '2027-01-01' });
  assert.deepEqual(range('all'), { from: '2026-11-01', to: '2026-11-30' });
});

test('impossible filters are refused before the request', () => {
  assert.equal(expenseFilterProblem(NO_FILTERS), null);
  assert.ok(expenseFilterProblem({ ...NO_FILTERS, datePreset: 'custom', startDate: '2026-12-01' }));
  assert.ok(
    expenseFilterProblem({ ...NO_FILTERS, datePreset: 'custom', startDate: '2026-12-02', endDate: '2026-12-01' })
  );
  assert.ok(expenseFilterProblem({ ...NO_FILTERS, minAmount: '10', maxAmount: '5' }));
});

test('audit formatter and ICS builder format cleanly', () => {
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
    status: 'active',
    overdueDates: [],
    paymentMethod: 'bank_transfer',
  };
  const ics = buildRecurringIcs([rec], 'Olibkel Market');
  assert.ok(ics.includes('BEGIN:VCALENDAR'));
  assert.ok(ics.includes('RRULE:FREQ=MONTHLY'));
  assert.ok(ics.includes('DTSTART;VALUE=DATE:20270101'));
});
