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
}

export interface NormalizedMasterProducts {
  items: MasterProductItem[];
  total: number;
}

export type ObligationStatus = 'pending' | 'overdue' | 'paid' | 'partial';

export interface ExpenseObligationItem {
  id: string;
  title: string;
  categoryName: string;
  amount: number;
  paidAmount: number;
  remainingAmount: number;
  dueDate: string;
  status: ObligationStatus;
  statusLabel: string;
  frequency: string | null;
  paymentMethod: string | null;
  note: string | null;
  recurringId: number | null;
}

export interface NormalizedExpenseObligations {
  summary: {
    totalAmount: number;
    pendingAmount: number;
    overdueAmount: number;
    paidAmount: number;
    pendingCount: number;
    overdueCount: number;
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
  if (typeof value === 'string') return value.trim() || fallback;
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
      pickString(rec, ['source', 'channel', 'type', 'origin', 'line_type']) ?? 'Savdo';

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
      reference: pickString(rec, ['reference', 'order_number', 'receipt_number', 'document_number']),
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
      const imagesArr = Array.isArray(rec.images) ? rec.images : [];
      const firstImg = imagesArr.find((i) => typeof i === 'string' && i.trim()) as string | undefined;

      return {
        id,
        name: extractLocalizedText(rec.name ?? rec.title, `Mahsulot #${id}`),
        description: extractLocalizedText(rec.description, ''),
        categoryName:
          extractLocalizedText(categoryObj?.name ?? rec.category_name, '') || 'Umumiy kategoriya',
        barcode: pickString(rec, ['barcode', 'product_bar_code', 'ean']),
        sku: pickString(rec, ['sku', 'code']),
        unit: pickString(rec, ['sale_unit', 'unit']) ?? 'dona',
        suggestedPrice: pickNumber(rec, ['price', 'suggested_price', 'recommended_price', 'default_price']),
        imageUrl: pickString(rec, ['image_url', 'thumbnail_url', 'image']) ?? firstImg ?? null,
        brand: extractLocalizedText(rec.brand_name ?? rec.brand, '') || null,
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

    return {
      id: String(rec.id ?? rec.obligation_id ?? `obl-${idx}`),
      title:
        extractLocalizedText(rec.title ?? rec.name ?? rec.description, '') ||
        `Majburiyat #${idx + 1}`,
      categoryName:
        extractLocalizedText(categoryObj?.name ?? rec.category_name, '') || 'Operatsion',
      amount,
      paidAmount,
      remainingAmount,
      dueDate: pickString(rec, ['due_date', 'next_due_date', 'expected_date', 'period_date']) ?? '—',
      status,
      statusLabel: label,
      frequency: pickString(rec, ['frequency', 'cycle']),
      paymentMethod: pickString(rec, ['payment_method']),
      note: pickString(rec, ['note', 'comment']),
      recurringId: pickNumber(rec, ['recurring_id', 'recurring_expense_id']),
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

  return {
    summary: {
      totalAmount:
        pickNumber(summaryRaw, ['total_amount', 'total_obligations_amount']) ?? computedTotal,
      pendingAmount:
        pickNumber(summaryRaw, ['pending_amount', 'total_pending_amount', 'unpaid_amount']) ??
        computedPending,
      overdueAmount:
        pickNumber(summaryRaw, ['overdue_amount', 'total_overdue_amount']) ?? computedOverdue,
      paidAmount:
        pickNumber(summaryRaw, ['paid_amount', 'total_paid_amount']) ?? computedPaid,
      pendingCount:
        pickNumber(summaryRaw, ['pending_count', 'unpaid_count']) ??
        items.filter((i) => i.status === 'pending' || i.status === 'partial').length,
      overdueCount:
        pickNumber(summaryRaw, ['overdue_count']) ??
        items.filter((i) => i.status === 'overdue').length,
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
