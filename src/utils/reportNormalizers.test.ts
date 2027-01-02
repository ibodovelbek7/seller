import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProfitLossDateRange,
  extractLocalizedText,
  normalizeExpenseObligations,
  normalizeMasterProducts,
  normalizeWarehouseInsights,
} from './reportNormalizers';

test('extractLocalizedText resolves uz > ru > en, JSON-encoded strings, and plain strings', () => {
  assert.equal(extractLocalizedText('Non'), 'Non');
  assert.equal(extractLocalizedText({ ru: 'Хлеб', uz: 'Issiq non' }), 'Issiq non');
  assert.equal(
    extractLocalizedText('{"en": "Carbonated Soft Drinks", "ru": "Газированные напитки", "uz": "Gazlangan ichimliklar"}'),
    'Gazlangan ichimliklar'
  );
  assert.equal(extractLocalizedText({ en: 'Bread' }), 'Bread');
  assert.equal(extractLocalizedText(null, 'Noma’lum'), 'Noma’lum');
});

test('normalizeMasterProducts handles array and envelope shapes', () => {
  const res = normalizeMasterProducts({
    total: 2,
    items: [
      {
        id: 501,
        name: { uz: 'Coca-Cola 1.5L', ru: 'Кока-Кола 1.5л' },
        category: { name: { uz: 'Ichimliklar' } },
        barcode: '5449000000996',
        suggested_price: 15000,
        image_url: '/media/cola.png',
      },
    ],
  });

  assert.equal(res.total, 2);
  assert.equal(res.items[0].id, 501);
  assert.equal(res.items[0].name, 'Coca-Cola 1.5L');
  assert.equal(res.items[0].categoryName, 'Ichimliklar');
  assert.equal(res.items[0].suggestedPrice, 15000);
});

test('normalizeExpenseObligations computes overdue and pending totals', () => {
  const res = normalizeExpenseObligations({
    items: [
      { id: 1, title: 'Ijara', amount: 5_000_000, paid_amount: 0, status: 'overdue', due_date: '2026-04-01' },
      { id: 2, title: 'Elektr', amount: 1_200_000, paid_amount: 200_000, status: 'partial', due_date: '2026-04-15' },
      { id: 3, title: 'Internet', amount: 300_000, paid_amount: 300_000, status: 'paid', due_date: '2026-04-05' },
    ],
  });

  assert.equal(res.summary.overdueAmount, 5_000_000);
  assert.equal(res.summary.overdueCount, 1);
  assert.equal(res.summary.pendingAmount, 1_000_000);
  assert.equal(res.summary.pendingCount, 1);
  assert.equal(res.summary.paidAmount, 500_000);
});

test('normalizeWarehouseInsights reads the backend contract', () => {
  const res = normalizeWarehouseInsights({
    item: { id: 9, name: 'Un (Oliy nav)', unit: 'kg', stock_qty: 120, average_cost: 6500, stock_value: 780000 },
    totals: {
      received_quantity: 200, received_amount: 1300000, sold_quantity: 70, sold_amount_estimate: null,
      written_off_quantity: 10, added_manually_quantity: 0, used_in_products_count: 1,
    },
    receipts: [{ receipt_id: 3, supplier: 'Un zavodi', unit_cost: 6600, received_at: '2027-01-01T02:30:00+05:00' }],
    movements: [
      { id: 2, type: 'out', source: 'sale', quantity: 4, created_at: '2027-01-01T02:30:00+05:00', note: null },
      { id: 1, type: 'in', source: 'receipt', quantity: 200, created_at: '2026-12-31T10:00:00+05:00', note: null },
    ],
    used_in: [{ product_id: 21, name: 'Patir non', is_active: true, quantity_required: 0.4, cost_per_unit: 2600, portions_left: 300 }],
  });

  assert.equal(res.currentQuantity, 120);
  assert.equal(res.stockValue, 780000);
  assert.equal(res.lastCost, 6600);
  assert.equal(res.totals?.soldQuantity, 70);
  assert.deepEqual(res.recentMovements.map((m) => [m.label, m.quantity]), [['Sotuv', -4], ['Kirim', 200]]);
  assert.equal(res.linkedProducts[0].name, 'Patir non');
  assert.equal(res.linkedProducts[0].portionsLeft, 300);
});

test('buildProfitLossDateRange resolves exact YYYY-MM-DD bounds for month, leap year, and full year', () => {
  assert.deepEqual(buildProfitLossDateRange(2026, 12), {
    from: '2026-12-01',
    to: '2026-12-31',
  });
  assert.deepEqual(buildProfitLossDateRange(2024, 2), {
    from: '2024-02-01',
    to: '2024-02-29',
  });
  assert.deepEqual(buildProfitLossDateRange(2026, 'all'), {
    from: '2026-01-01',
    to: '2026-12-31',
  });
});

test('normalizeExpenseObligations handles §20 payroll and recurring dictionary items', () => {
  const res = normalizeExpenseObligations({
    month: '2026-12',
    today: '2026-12-12',
    items: [
      {
        key: 'payroll:7',
        kind: 'payroll',
        staff_id: 7,
        title: 'Aziz Karimov',
        amount: 3_000_000,
        paid_amount: 1_000_000,
        remaining_amount: 2_000_000,
        due_date: '2026-12-10',
        status: 'overdue',
        monthly_amount: 3_000_000,
        frequency: 'monthly',
        is_active: true,
        fixed_part: 3_000_000,
        bonus_part: 0,
      },
      {
        key: 'recurring:4',
        kind: 'recurring',
        id: 4,
        title: 'Do‘kon ijarasi',
        category: { uz: 'Ijara', ru: 'Аренда', en: 'Rent' },
        amount: 2_500_000,
        paid_amount: 0,
        remaining_amount: 0,
        due_date: '2027-01-01',
        status: 'upcoming',
        monthly_amount: 2_500_000,
        frequency: 'monthly',
        is_active: true,
        auto_create: true,
      },
      {
        key: 'recurring:9',
        kind: 'recurring',
        id: 9,
        title: 'Nofaol shablon',
        category: { uz: 'Marketing' },
        amount: 500_000,
        paid_amount: 0,
        remaining_amount: 0,
        due_date: '2026-12-20',
        status: 'inactive',
        monthly_amount: 500_000,
        frequency: 'monthly',
        is_active: false,
        auto_create: false,
      },
    ],
    summary: {
      planned_total: 5_500_000,
      payroll_planned: 3_000_000,
      payroll_paid: 1_000_000,
      payroll_remaining: 2_000_000,
      recurring_monthly_total: 2_500_000,
      recurring_paid: 2_500_000,
      paid_total: 3_500_000,
      active_count: 2,
      open_count: 2,
      open_total: 2_000_000,
      overdue_count: 1,
      overdue_total: 2_000_000,
      soon_count: 1,
      soon_total: 2_000_000,
      not_configured_count: 0,
      payroll_visible: true,
      currency: 'UZS',
    },
  });

  assert.equal(res.month, '2026-12');
  assert.equal(res.today, '2026-12-12');
  assert.equal(res.items[0].kind, 'payroll');
  assert.equal(res.items[0].recurringId, null);
  assert.equal(res.items[0].fixedPart, 3_000_000);
  assert.equal(res.items[1].kind, 'recurring');
  assert.equal(res.items[1].recurringId, 4);
  assert.equal(res.items[1].categoryName, 'Ijara');
  assert.equal(res.items[1].status, 'pending');
  assert.equal(res.items[2].status, 'inactive');
  assert.equal(res.summary.plannedTotal, 5_500_000);
  assert.equal(res.summary.openTotal, 2_000_000);
  assert.equal(res.summary.soonCount, 1);
  assert.equal(res.summary.payrollVisible, true);
});



test('grouped obligations: one payroll card, one row per plan, old debts apart', () => {
  const res = normalizeExpenseObligations({
    month: '2027-01',
    items: [],
    arrears: [
      {
        key: 'arrears:2:overdue',
        kind: 'recurring',
        id: 2,
        title: 'Internet',
        amount: 300_000,
        unit_amount: 100_000,
        remaining_amount: 300_000,
        due_date: '2026-10-28',
        due_dates: ['2026-10-28', '2026-11-28', '2026-12-28'],
        status: 'overdue',
        is_active: true,
      },
    ],
    payroll: {
      amount: 6_000_000,
      paid_amount: 1_000_000,
      remaining_amount: 5_000_000,
      staff_count: 2,
      not_configured_count: 1,
      can_pay: true,
      staff: [
        { kind: 'payroll', staff_id: 7, title: 'Aziz', amount: 6_000_000, paid_amount: 1_000_000, remaining_amount: 5_000_000, status: 'partial' },
      ],
    },
    summary: { planned_total: 6_000_000, overdue_count: 0, arrears_count: 3, arrears_total: 300_000 },
  });
  assert.equal(res.items.length, 0);
  assert.equal(res.summary.overdueCount, 0);
  assert.equal(res.summary.arrearsTotal, 300_000);
  assert.deepEqual(res.arrears[0].dueDates, ['2026-10-28', '2026-11-28', '2026-12-28']);
  assert.equal(res.arrears[0].unitAmount, 100_000);
  assert.equal(res.payroll?.remaining, 5_000_000);
  assert.equal(res.payroll?.staff[0].staffId, 7);
  assert.equal(res.payroll?.canPay, true);
  assert.equal(normalizeExpenseObligations({ items: [] }).payroll, null);
});
