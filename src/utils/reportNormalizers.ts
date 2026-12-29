import { getTashkentTodayIso } from './expenseMeta';
export interface ProfitLossSummary {
  revenue: number;
  posRevenue: number | null;
  onlineRevenue: number | null;
  cogs: number | null;
  grossProfit: number | null;
  expenses: number;
  platformFee: number;
  netProfit: number | null;
  marginPercent: number | null;
  profitDataComplete: boolean;
  missingCostLinesCount: number;
  currency: string;
  accountingNotes: string[];
  sections: Array<{ label: string; amount: number | null; tone?: 'positive' | 'negative' | 'neutral' }>;
}

export interface ProfitLossLineItem {
  id: string;
  date: string;
  source: string;
  title: string;
  quantity: number | null;
  revenue: number;
  cost: number | null;
  profit: number | null;
  costMissing: boolean;
  reference: string | null;
}

export interface NormalizedProfitLossLines {
  items: ProfitLossLineItem[];
  total: number;
  page: number;
  totalPages: number;
  hasNext: boolean;
}

export interface MasterProductItem {
  id: number;
  name: string;
  description: string;
  categoryName: string;
  barcode: string | null;
  sku: string | null;
  unit: string;
  suggestedPrice: number | null;
  imageUrl: string | null;
  brand: string | null;
  alreadyAdded: boolean;
}

export interface NormalizedMasterProducts {
  items: MasterProductItem[];
  total: number;
}

export type ObligationStatus =
  | 'pending'
  | 'overdue'
  | 'paid'
  | 'partial'
  | 'not_configured'
  | 'inactive';

export interface ExpenseObligationItem {
  id: string;
  key: string;
  kind: 'payroll' | 'recurring';
  staffId: number | null;
  recurringId: number | null;
  title: string;
  categoryName: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  monthlyAmount: number;
  fixedPart: number | null;
  bonusPart: number | null;
  dueDate: string;
  status: ObligationStatus;
  statusLabel: string;
  frequency: string | null;
  paymentMethod: string | null;
  note: string | null;
  isActive: boolean;
  autoCreate: boolean;
}

export interface NormalizedExpenseObligations {
  month: string | null;
  today: string | null;
  summary: {
    totalAmount: number;
    plannedTotal: number;
    pendingAmount: number;
    overdueAmount: number;
    paidAmount: number;
    openTotal: number;
    openCount: number;
    soonTotal: number;
    soonCount: number;
    pendingCount: number;
    overdueCount: number;
    activeCount: number;
    notConfiguredCount: number;
    payrollPlanned: number;
    payrollPaid: number;
    payrollRemaining: number;
    recurringMonthlyTotal: number;
    recurringPaid: number;
    payrollVisible: boolean;
    currency: string;
  };
  items: ExpenseObligationItem[];
  total: number;
}

export interface WarehouseItemInsights {
  itemId: string;
  name: string;
  unit: string;
  currentQuantity: number | null;
  minStock: number | null;
  averageCost: number | null;
  lastCost: number | null;
  stockValue: number | null;
  avgDailyUsage: number | null;
  daysOfStockLeft: number | null;
  totalPurchasedQty: number | null;
  totalConsumedQty: number | null;
  linkedProducts: Array<{
    id: string;
    name: string;
    requiredQty: number | null;
    unit: string;
    price: number | null;
  }>;
  recentMovements: Array<{
    id: string;
    type: string;
    label: string;
    quantity: number;
    unitCost: number | null;
    date: string;
    note: string | null;
  }>;
  extraMetrics: Array<{ label: string; value: string }>;
}

function asRecord(val: unknown): Record<string, unknown> | null {
  return val && typeof val === 'object' && !Array.isArray(val)
    ? (val as Record<string, unknown>)
    : null;
}

function pickNumber(obj: Record<string, unknown> | null, keys: string[]): number | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val)) return val;
    if (typeof val === 'string' && val.trim() !== '') {
      const parsed = Number(val);
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function pickString(obj: Record<string, unknown> | null, keys: string[]): string | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'string' && val.trim()) return val.trim();
  }
  return null;
}

function pickBool(obj: Record<string, unknown> | null, keys: string[]): boolean | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === 'boolean') return val;
  }
  return null;
}

export function extractLocalizedText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return fallback;
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return extractLocalizedText(parsed, fallback);
        }
      } catch {
        // Not valid JSON, return raw string below
      }
    }
    return trimmed;
  }
  const rec = asRecord(value);
  if (!rec) return fallback;
  const preferred = [rec.uz, rec.ru, rec.en, ...Object.values(rec)];
  for (const candidate of preferred) {
    if (typeof candidate === 'string' && candidate.trim()) {
      return candidate.trim();
    }
  }
  return fallback;
}

export function buildProfitLossDateRange(
  year: number,
  month: number | 'all'
): { from: string; to: string } {
  const safeYear = Number.isFinite(year) ? Math.trunc(year) : Number(getTashkentTodayIso().slice(0, 4));
  if (month === 'all') {
    return {
      from: `${safeYear}-01-01`,
      to: `${safeYear}-12-31`,
    };
  }
  const safeMonth = Math.min(12, Math.max(1, Math.trunc(Number(month) || 1)));
  const mm = String(safeMonth).padStart(2, '0');
  const lastDay = new Date(Date.UTC(safeYear, safeMonth, 0)).getUTCDate();
  const dd = String(lastDay).padStart(2, '0');
  return {
    from: `${safeYear}-${mm}-01`,
    to: `${safeYear}-${mm}-${dd}`,
  };
}

export function normalizeProfitLoss(raw: unknown): ProfitLossSummary {
  const root = asRecord(raw) ?? {};
  const summary = asRecord(root.summary) ?? asRecord(root.totals) ?? asRecord(root.kpi) ?? root;
  const revenueBlock = asRecord(root.revenue) ?? asRecord(root.income) ?? null;

  const posRevenue =
    pickNumber(summary, ['pos_revenue', 'pos_sales', 'pos_net_sales']) ??
    pickNumber(revenueBlock, ['pos', 'pos_revenue', 'pos_sales']);
  const onlineRevenue =
    pickNumber(summary, ['online_revenue', 'platform_revenue', 'online_sales']) ??
    pickNumber(revenueBlock, ['online', 'online_revenue', 'platform']);

  const revenue =
    pickNumber(summary, ['total_revenue', 'revenue', 'gross_revenue', 'revenue_before_cost']) ??
    pickNumber(revenueBlock, ['total', 'total_revenue']) ??
    ((posRevenue ?? 0) + (onlineRevenue ?? 0));

  const cogs = pickNumber(summary, [
    'cost_of_goods_sold',
    'cogs',
    'total_cost',
    'cost_amount',
  ]);
  const grossProfit =
    pickNumber(summary, ['gross_profit', 'gross_margin_amount']) ??
    (cogs !== null ? revenue - cogs : null);
  const expenses =
    pickNumber(summary, ['total_expenses', 'expenses', 'expenses_amount', 'operating_expenses']) ?? 0;
  const platformFee =
    pickNumber(summary, ['platform_fee', 'commission_amount', 'platform_commission']) ?? 0;
  const netProfit =
    pickNumber(summary, ['net_profit', 'operating_profit', 'profit']) ??
    (grossProfit !== null ? grossProfit - expenses - platformFee : null);

  const marginPercent =
    pickNumber(summary, ['net_margin_percent', 'profit_margin_percent', 'margin_percent']) ??
    (netProfit !== null && revenue > 0 ? Number(((netProfit / revenue) * 100).toFixed(1)) : null);

  const profitDataComplete =
    pickBool(summary, ['profit_data_complete', 'is_complete']) ??
    pickBool(root, ['profit_data_complete']) ??
    netProfit !== null;

  const missingCostLinesCount =
    pickNumber(summary, ['missing_cost_lines_count', 'missing_cost_count']) ??
    pickNumber(root, ['missing_cost_lines_count']) ??
    0;

  const currency = pickString(summary, ['currency']) ?? pickString(root, ['currency']) ?? 'UZS';

  const rawNotes = Array.isArray(root.accounting_notes)
    ? root.accounting_notes
    : Array.isArray(summary.accounting_notes)
    ? summary.accounting_notes
    : [];
  const accountingNotes = rawNotes
    .map((n) => (typeof n === 'string' ? n.trim() : ''))
    .filter(Boolean);

  const sections: ProfitLossSummary['sections'] = [];
  if (posRevenue !== null) {
    sections.push({ label: 'POS kassa tushumi', amount: posRevenue, tone: 'positive' });
  }
  if (onlineRevenue !== null) {
    sections.push({ label: 'Online buyurtmalar tushumi', amount: onlineRevenue, tone: 'positive' });
  }
  sections.push({ label: 'Jami daromad', amount: revenue, tone: 'positive' });
  sections.push({ label: 'Tannarx (COGS)', amount: cogs, tone: 'negative' });
  sections.push({ label: 'Yalpi foyda', amount: grossProfit, tone: 'neutral' });
  if (platformFee > 0) {
    sections.push({ label: 'Platforma komissiyasi', amount: platformFee, tone: 'negative' });
  }
  sections.push({ label: 'Operatsion xarajatlar', amount: expenses, tone: 'negative' });
  sections.push({
    label: 'Sof foyda (Net P&L)',
    amount: netProfit,
    tone: netProfit !== null && netProfit < 0 ? 'negative' : 'positive',
  });

  return {
    revenue,
    posRevenue,
    onlineRevenue,
    cogs,
    grossProfit,
    expenses,
    platformFee,
    netProfit,
    marginPercent,
    profitDataComplete,
    missingCostLinesCount,
    currency,
    accountingNotes,
    sections,
  };
}

export function normalizeProfitLossLines(raw: unknown): NormalizedProfitLossLines {
  const root = asRecord(raw);
  const rawList = Array.isArray(raw)
    ? raw
    : Array.isArray(root?.items)
    ? root.items
    : Array.isArray(root?.lines)
    ? root.lines
    : Array.isArray(root?.rows)
    ? root.rows
    : [];

  const items: ProfitLossLineItem[] = rawList.map((entry, idx) => {
    const rec = asRecord(entry) ?? {};
    const revenue =
      pickNumber(rec, ['revenue', 'amount', 'total_revenue', 'sale_amount', 'subtotal']) ?? 0;
    const cost = pickNumber(rec, ['cost', 'cogs', 'cost_amount', 'cost_of_goods_sold', 'unit_cost_total']);
    const profit =
      pickNumber(rec, ['profit', 'net_profit', 'gross_profit']) ??
      (cost !== null ? revenue - cost : null);
    const costMissing =
      pickBool(rec, ['cost_missing', 'is_cost_missing', 'missing_cost']) ?? cost === null;

    const rawSource =
      pickString(rec, ['source', 'channel', 'category', 'type', 'origin', 'line_type']) ?? 'Savdo';

    return {
      id: String(rec.id ?? rec.line_id ?? `pl-line-${idx}`),
      date: pickString(rec, ['date', 'created_at', 'occurred_at', 'sold_at', 'period']) ?? '—',
      source: rawSource,
      title:
        extractLocalizedText(rec.product_name ?? rec.name ?? rec.title ?? rec.description, '') ||
        `Qator #${idx + 1}`,
      quantity: pickNumber(rec, ['quantity', 'qty', 'sold_quantity']),
      revenue,
      cost,
      profit,
      costMissing,
      reference: pickString(rec, ['ref', 'reference', 'order_number', 'receipt_number', 'document_number']),
    };
  });

  const pagination = asRecord(root?.pagination);
  const total =
    pickNumber(pagination, ['total_items', 'total']) ??
    pickNumber(root, ['total', 'total_items']) ??
    items.length;
  const page = pickNumber(pagination, ['current_page', 'page']) ?? 1;
  const totalPages = pickNumber(pagination, ['total_pages']) ?? 1;
  const hasNext = pickBool(pagination, ['has_next', 'has_next_page']) ?? page < totalPages;

  return { items, total, page, totalPages, hasNext };
}

export function normalizeMasterProducts(raw: unknown): NormalizedMasterProducts {
  const root = asRecord(raw);
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(root?.items)
    ? root.items
    : Array.isArray(root?.products)
    ? root.products
    : Array.isArray(root?.results)
    ? root.results
    : [];

  const items: MasterProductItem[] = list
    .map((entry) => {
      const rec = asRecord(entry);
      if (!rec) return null;
      const id = pickNumber(rec, ['id', 'master_product_id']);
      if (id === null) return null;

      const categoryObj = asRecord(rec.category);
      const imagesArr = Array.isArray(rec.image_urls)
        ? rec.image_urls
        : Array.isArray(rec.images)
        ? rec.images
        : [];
      const firstImg = imagesArr.find((i) => typeof i === 'string' && i.trim()) as string | undefined;

      return {
        id,
        name: extractLocalizedText(rec.name ?? rec.title, `Mahsulot #${id}`),
        description: extractLocalizedText(rec.description, ''),
        categoryName:
          extractLocalizedText(
            categoryObj?.name ?? rec.category_name ?? rec.menu_category_name,
            ''
          ) || 'Umumiy kategoriya',
        barcode: pickString(rec, ['barcode', 'product_bar_code', 'ean']),
        sku: pickString(rec, ['sku', 'code']),
        unit: pickString(rec, ['sale_unit', 'unit']) ?? 'dona',
        suggestedPrice: pickNumber(rec, ['price', 'suggested_price', 'recommended_price', 'default_price']),
        imageUrl: pickString(rec, ['image_url', 'thumbnail_url', 'image']) ?? firstImg ?? null,
        brand: extractLocalizedText(rec.brand_name ?? rec.brand, '') || null,
        alreadyAdded: rec.already_added === true,
      };
    })
    .filter((item): item is MasterProductItem => item !== null);

  const total = pickNumber(root, ['total', 'total_items', 'count']) ?? items.length;
  return { items, total };
}

function mapObligationStatus(rawStatus: string | null, remaining: number): {
  status: ObligationStatus;
  label: string;
} {
  const normalized = (rawStatus || '').toLowerCase();
  if (normalized === 'inactive') {
    return { status: 'inactive', label: 'Nofaol' };
  }
  if (normalized === 'not_configured') {
    return { status: 'not_configured', label: 'Sozlanmagan' };
  }
  if (normalized === 'paid' || normalized === 'completed' || (normalized === '' && remaining <= 0)) {
    return { status: 'paid', label: 'To‘langan' };
  }
  if (normalized === 'overdue' || normalized === 'late' || normalized === 'expired') {
    return { status: 'overdue', label: 'Muddati o‘tgan' };
  }
  if (normalized === 'partial' || normalized === 'partially_paid') {
    return { status: 'partial', label: 'Qisman to‘langan' };
  }
  return { status: 'pending', label: 'Kutilmoqda' };
}

export function normalizeExpenseObligations(raw: unknown): NormalizedExpenseObligations {
  const root = asRecord(raw) ?? {};
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(root.items)
    ? root.items
    : Array.isArray(root.obligations)
    ? root.obligations
    : [];

  const items: ExpenseObligationItem[] = list.map((entry, idx) => {
    const rec = asRecord(entry) ?? {};
    const kind: 'payroll' | 'recurring' =
      rec.kind === 'payroll' || (rec.staff_id !== undefined && rec.staff_id !== null && rec.id === undefined)
        ? 'payroll'
        : 'recurring';
    const categoryObj = asRecord(rec.category);
    const amount = pickNumber(rec, ['amount', 'total_amount', 'expected_amount']) ?? 0;
    const paidAmount = pickNumber(rec, ['paid_amount', 'settled_amount']) ?? 0;
    const remainingAmount =
      pickNumber(rec, ['remaining_amount', 'unpaid_amount', 'due_amount']) ??
      Math.max(0, amount - paidAmount);
    const { status, label } = mapObligationStatus(
      pickString(rec, ['status', 'payment_status']),
      remainingAmount
    );
    const staffId = pickNumber(rec, ['staff_id']);
    const recurringId =
      pickNumber(rec, ['recurring_id', 'recurring_expense_id']) ??
      (kind === 'recurring' ? pickNumber(rec, ['id']) : null);
    const rawKey = pickString(rec, ['key']);
    const id = rawKey ?? String(rec.id ?? rec.obligation_id ?? (staffId !== null ? `payroll:${staffId}` : `obl-${idx}`));

    const resolvedCategoryName =
      kind === 'payroll'
        ? 'Xodim oyligi (Payroll)'
        : extractLocalizedText(categoryObj?.name ?? rec.category ?? rec.category_name, '') || 'Doimiy xarajat';

    return {
      id,
      key: rawKey ?? id,
      kind,
      staffId,
      recurringId,
      title:
        extractLocalizedText(rec.title ?? rec.name ?? rec.description, '') ||
        `Majburiyat #${idx + 1}`,
      categoryName: resolvedCategoryName,
      amount,
      paidAmount,
      remainingAmount,
      monthlyAmount: pickNumber(rec, ['monthly_amount']) ?? amount,
      fixedPart: pickNumber(rec, ['fixed_part']),
      bonusPart: pickNumber(rec, ['bonus_part']),
      dueDate: pickString(rec, ['due_date', 'next_due_date', 'expected_date', 'period_date']) ?? '—',
      status,
      statusLabel: label,
      frequency: pickString(rec, ['frequency', 'cycle']),
      paymentMethod: pickString(rec, ['payment_method']),
      note: pickString(rec, ['note', 'comment']),
      isActive: typeof rec.is_active === 'boolean' ? rec.is_active : status !== 'inactive',
      autoCreate: Boolean(rec.auto_create),
    };
  });

  const summaryRaw = asRecord(root.summary);
  const computedTotal = items.reduce((acc, i) => acc + i.amount, 0);
  const computedPending = items
    .filter((i) => i.status === 'pending' || i.status === 'partial')
    .reduce((acc, i) => acc + i.remainingAmount, 0);
  const computedOverdue = items
    .filter((i) => i.status === 'overdue')
    .reduce((acc, i) => acc + i.remainingAmount, 0);
  const computedPaid = items.reduce((acc, i) => acc + i.paidAmount, 0);
  const computedOpenTotal = items
    .filter((i) => i.status === 'pending' || i.status === 'partial' || i.status === 'overdue')
    .reduce((acc, i) => acc + i.remainingAmount, 0);
  const computedOpenCount = items.filter(
    (i) => i.status === 'pending' || i.status === 'partial' || i.status === 'overdue'
  ).length;

  const plannedTotal =
    pickNumber(summaryRaw, ['planned_total', 'total_amount', 'total_obligations_amount']) ??
    computedTotal;
  const paidTotal =
    pickNumber(summaryRaw, ['paid_total', 'paid_amount', 'total_paid_amount']) ?? computedPaid;
  const openTotal =
    pickNumber(summaryRaw, ['open_total', 'pending_amount', 'total_pending_amount', 'unpaid_amount']) ??
    computedOpenTotal;
  const overdueTotal =
    pickNumber(summaryRaw, ['overdue_total', 'overdue_amount', 'total_overdue_amount']) ??
    computedOverdue;
  const pendingCount =
    pickNumber(summaryRaw, ['pending_count', 'unpaid_count']) ??
    items.filter((i) => i.status === 'pending' || i.status === 'partial').length;
  const overdueCount =
    pickNumber(summaryRaw, ['overdue_count']) ??
    items.filter((i) => i.status === 'overdue').length;

  return {
    month: pickString(root, ['month']),
    today: pickString(root, ['today']),
    summary: {
      totalAmount: plannedTotal,
      plannedTotal,
      pendingAmount:
        pickNumber(summaryRaw, ['pending_amount', 'total_pending_amount', 'unpaid_amount']) ??
        computedPending,
      overdueAmount: overdueTotal,
      paidAmount: paidTotal,
      openTotal,
      openCount: pickNumber(summaryRaw, ['open_count']) ?? computedOpenCount,
      soonTotal: pickNumber(summaryRaw, ['soon_total']) ?? 0,
      soonCount: pickNumber(summaryRaw, ['soon_count']) ?? 0,
      pendingCount,
      overdueCount,
      activeCount:
        pickNumber(summaryRaw, ['active_count']) ?? items.filter((i) => i.isActive).length,
      notConfiguredCount:
        pickNumber(summaryRaw, ['not_configured_count']) ??
        items.filter((i) => i.status === 'not_configured').length,
      payrollPlanned: pickNumber(summaryRaw, ['payroll_planned']) ?? 0,
      payrollPaid: pickNumber(summaryRaw, ['payroll_paid']) ?? 0,
      payrollRemaining: pickNumber(summaryRaw, ['payroll_remaining']) ?? 0,
      recurringMonthlyTotal: pickNumber(summaryRaw, ['recurring_monthly_total']) ?? 0,
      recurringPaid: pickNumber(summaryRaw, ['recurring_paid']) ?? 0,
      payrollVisible:
        typeof summaryRaw?.payroll_visible === 'boolean'
          ? summaryRaw.payroll_visible
          : items.some((i) => i.kind === 'payroll'),
      currency: pickString(summaryRaw, ['currency']) ?? pickString(root, ['currency']) ?? 'UZS',
    },
    items,
    total: pickNumber(root, ['total', 'total_items']) ?? items.length,
  };
}

export function normalizeWarehouseInsights(
  raw: unknown,
  fallback?: { id?: string; name?: string; unit?: string }
): WarehouseItemInsights {
  const root = asRecord(raw) ?? {};
  const itemBlock = asRecord(root.item) ?? asRecord(root.warehouse_item) ?? root;
  const stats = asRecord(root.stats) ?? asRecord(root.summary) ?? asRecord(root.insights) ?? root;

  const currentQuantity =
    pickNumber(itemBlock, ['current_quantity', 'stock_qty', 'quantity', 'remaining']) ??
    pickNumber(stats, ['current_quantity', 'stock_qty']);
  const minStock =
    pickNumber(itemBlock, ['min_stock', 'min_quantity', 'min_stock_alert']) ??
    pickNumber(stats, ['min_stock']);
  const averageCost =
    pickNumber(itemBlock, ['average_cost', 'avg_cost', 'cost_price']) ??
    pickNumber(stats, ['average_cost', 'avg_cost', 'cost_price']);
  const lastCost =
    pickNumber(stats, ['last_cost_price', 'last_cost', 'latest_cost_price']) ??
    pickNumber(itemBlock, ['last_cost_price', 'last_unit_price']);
  const stockValue =
    pickNumber(stats, ['stock_value', 'total_stock_value', 'inventory_value']) ??
    (currentQuantity !== null && averageCost !== null ? currentQuantity * averageCost : null);
  const avgDailyUsage = pickNumber(stats, [
    'avg_daily_usage',
    'daily_consumption',
    'daily_usage',
    'consumption_per_day',
  ]);
  const daysOfStockLeft =
    pickNumber(stats, ['days_of_stock_left', 'days_remaining', 'estimated_days_left']) ??
    (currentQuantity !== null && avgDailyUsage !== null && avgDailyUsage > 0
      ? Math.floor(currentQuantity / avgDailyUsage)
      : null);

  const totalPurchasedQty = pickNumber(stats, ['total_purchased_qty', 'total_in_qty', 'purchased_qty']);
  const totalConsumedQty = pickNumber(stats, ['total_consumed_qty', 'total_out_qty', 'consumed_qty']);

  const rawLinked = Array.isArray(root.linked_products)
    ? root.linked_products
    : Array.isArray(root.products)
    ? root.products
    : [];
  const linkedProducts = rawLinked.map((p, idx) => {
    const rec = asRecord(p) ?? {};
    return {
      id: String(rec.id ?? rec.product_id ?? `lp-${idx}`),
      name: extractLocalizedText(rec.name ?? rec.product_name, `Mahsulot #${idx + 1}`),
      requiredQty: pickNumber(rec, ['quantity_required', 'required_per_product', 'quantity', 'qty']),
      unit: pickString(rec, ['unit']) ?? fallback?.unit ?? 'dona',
      price: pickNumber(rec, ['selling_price', 'price']),
    };
  });

  const rawMovements = Array.isArray(root.recent_movements)
    ? root.recent_movements
    : Array.isArray(root.movements)
    ? root.movements
    : Array.isArray(root.history)
    ? root.history
    : [];
  const recentMovements = rawMovements.map((m, idx) => {
    const rec = asRecord(m) ?? {};
    const type = pickString(rec, ['type', 'movement_type', 'action']) ?? 'movement';
    return {
      id: String(rec.id ?? `mv-${idx}`),
      type,
      label: pickString(rec, ['label', 'title', 'reason', 'description']) ?? type,
      quantity: pickNumber(rec, ['quantity', 'qty', 'delta', 'change']) ?? 0,
      unitCost: pickNumber(rec, ['unit_cost', 'cost_price', 'price']),
      date: pickString(rec, ['created_at', 'date', 'occurred_at']) ?? '—',
      note: pickString(rec, ['note', 'reference', 'invoice_number']),
    };
  });

  const extraMetrics: Array<{ label: string; value: string }> = [];
  const supplierName =
    pickString(stats, ['primary_supplier_name', 'last_supplier_name']) ??
    pickString(asRecord(root.last_supplier), ['name']);
  if (supplierName) {
    extraMetrics.push({ label: 'So‘nggi ta‘minotchi', value: supplierName });
  }
  const lastPurchaseDate = pickString(stats, ['last_purchase_at', 'last_intake_at', 'last_received_at']);
  if (lastPurchaseDate) {
    extraMetrics.push({ label: 'Oxirgi kirim sanasi', value: lastPurchaseDate });
  }

  return {
    itemId: String(itemBlock.id ?? fallback?.id ?? ''),
    name: extractLocalizedText(itemBlock.name, fallback?.name || 'Ombor mahsuloti'),
    unit: pickString(itemBlock, ['unit']) ?? fallback?.unit ?? 'dona',
    currentQuantity,
    minStock,
    averageCost,
    lastCost,
    stockValue,
    avgDailyUsage,
    daysOfStockLeft,
    totalPurchasedQty,
    totalConsumedQty,
    linkedProducts,
    recentMovements,
    extraMetrics,
  };
}
