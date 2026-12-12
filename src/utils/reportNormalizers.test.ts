import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildProfitLossDateRange,
  extractLocalizedText,
  normalizeExpenseObligations,
  normalizeMasterProducts,
  normalizeProfitLoss,
  normalizeProfitLossLines,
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

test('normalizeProfitLoss computes missing derived fields safely', () => {
  const result = normalizeProfitLoss({
    summary: {
      total_revenue: 10_000_000,
      cost_of_goods_sold: 6_000_000,
      total_expenses: 1_500_000,
      platform_fee: 500_000,
      profit_data_complete: true,
    },
    accounting_notes: ['Barcha xarajatlar kiritilgan'],
  });

  assert.equal(result.revenue, 10_000_000);
  assert.equal(result.cogs, 6_000_000);
  assert.equal(result.grossProfit, 4_000_000);
  assert.equal(result.netProfit, 2_000_000);
  assert.equal(result.marginPercent, 20);
  assert.equal(result.profitDataComplete, true);
  assert.deepEqual(result.accountingNotes, ['Barcha xarajatlar kiritilgan']);
});

test('normalizeProfitLossLines preserves costMissing when COGS is null', () => {
  const normalized = normalizeProfitLossLines({
    items: [
      {
        id: 11,
        product_name: { uz: 'Palov 1 porsiya' },
        source: 'POS',
        quantity: 3,
        revenue: 105000,
        cost: null,
        date: '2026-04-01',
      },
    ],
    pagination: { current_page: 1, total_pages: 2, total_items: 25, has_next: true },
  });

  assert.equal(normalized.items.length, 1);
  assert.equal(normalized.items[0].title, 'Palov 1 porsiya');
  assert.equal(normalized.items[0].costMissing, true);
  assert.equal(normalized.items[0].profit, null);
  assert.equal(normalized.hasNext, true);
  assert.equal(normalized.total, 25);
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

test('normalizeWarehouseInsights derives stock value and days remaining', () => {
  const res = normalizeWarehouseInsights({
    item: { id: 9, name: 'Un (Oliy nav)', unit: 'kg', current_quantity: 120, min_stock: 30, average_cost: 6500 },
    stats: { avg_daily_usage: 15 },
    linked_products: [{ product_id: 21, name: { uz: 'Patir non' }, quantity_required: 0.4, price: 8000 }],
  });

  assert.equal(res.name, 'Un (Oliy nav)');
  assert.equal(res.stockValue, 780000);
  assert.equal(res.daysOfStockLeft, 8);
  assert.equal(res.linkedProducts.length, 1);
  assert.equal(res.linkedProducts[0].name, 'Patir non');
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

  const normalized = normalizeProfitLossLines({
    items: [
      {
        id: 7,
        title: 'Sut 1L',
        category: 'POS',
        ref: 'CHK-102',
        amount: 14000,
        cogs: 10000,
        date: '2026-12-12',
      },
    ],
  });
  assert.equal(normalized.items[0].source, 'POS');
  assert.equal(normalized.items[0].reference, 'CHK-102');
  assert.equal(normalized.items[0].revenue, 14000);
  assert.equal(normalized.items[0].cost, 10000);
  assert.equal(normalized.items[0].profit, 4000);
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


