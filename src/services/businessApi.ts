import { apiEnvelope } from './apiClient';
import type { FinancePagination } from './financeAnalyticsApi';
import { businessPath, businessQuery } from '../utils/business';

export type BusinessPeriod = 'today' | 'yesterday' | 'week' | 'month' | 'year' | 'custom';
export type BusinessChannel = 'all' | 'pos' | 'online';
export type BusinessPayment = 'cash' | 'card' | 'debt' | 'online_cash' | 'online_card' | 'unknown';
export type BusinessGroup = 'day' | 'week' | 'month';
export type DocumentKind = 'all' | 'orders' | 'receipts' | 'refunds' | 'expenses' | 'uncosted' | 'loss';
export type ProductStatus = 'all' | 'sold' | 'unsold' | 'missing_cost' | 'loss' | 'slow' | 'low_stock';
export type ProductSort =
  | 'revenue' | 'quantity' | 'profit' | 'margin' | 'profit_per_unit' | 'cogs' | 'uncosted'
  | 'returned' | 'refund_percent' | 'stock' | 'stock_value' | 'stock_days' | 'turnover' | 'last_sold' | 'name';

export type CardKey =
  | 'gross_sales' | 'discounts' | 'refunds' | 'net_sales' | 'cogs' | 'commission' | 'product_profit'
  | 'product_margin_percent' | 'operating_expenses' | 'payroll' | 'net_profit' | 'net_margin_percent'
  | 'transactions' | 'average_check' | 'cost_coverage_percent';

/** Barcha bloklar va fayl uchun bitta filtr. */
export interface BusinessSelection {
  storeId: string | 'all';
  period: BusinessPeriod;
  from?: string;
  to?: string;
  channel: BusinessChannel;
  productId?: number;
  categoryId?: number;
  payment?: BusinessPayment;
  staffId?: number;
}

export interface BusinessBounds {
  from: string;
  to: string;
  previous_from: string;
  previous_to: string;
  /** Bugun hali tugamagan: kechagi savdo ham faqat shu vaqtgacha olinadi. */
  previous_until: string | null;
}

/** null — hisoblab bo‘lmaydi (masalan, tannarx yo‘q yoki filtr butun do‘konni qamramaydi). */
export interface BusinessFigures {
  gross_sales: number;
  discounts: number;
  refunds: number;
  net_sales: number;
  uncosted_sales: number;
  costed_sales: number;
  cogs: number;
  commission: number;
  uncosted_commission: number;
  product_profit: number | null;
  product_margin_percent: number | null;
  operating_expenses: number | null;
  payroll: number | null;
  net_profit: number | null;
  net_margin_percent: number | null;
  transactions: number;
  refunds_count: number;
  average_check: number | null;
  cost_coverage_percent: number | null;
  profit_complete: boolean;
}

export interface BusinessCompare {
  key: CardKey;
  kind: 'money' | 'percent' | 'count';
  value: number | null;
  previous: number | null;
  change: number | null;
  growth_percent: number | null;
  turned: 'to_loss' | 'to_profit' | null;
  trend: 'better' | 'worse' | 'same' | 'neutral' | null;
}

export interface BusinessPoint extends BusinessFigures {
  from: string;
  to: string;
}

export interface RankedProduct {
  product_id: number;
  store_id: number;
  name: string | null;
  image_url: string | null;
  sale_unit: string;
  quantity: number;
  net_sales: number;
  cogs: number;
  commission: number;
  uncosted_sales: number;
  product_profit: number | null;
  profit_complete: boolean;
  margin_percent: number | null;
  profit_per_unit: number | null;
}

export interface DayMark {
  date: string;
  net_sales: number;
  product_profit: number | null;
  net_profit: number | null;
  transactions: number;
}

export interface BusinessExpense {
  expense_id: number;
  store_id: number;
  title: string;
  category: string;
  is_payroll: boolean;
  staff: string | null;
  amount: number;
  /** Qaysi davr xarajati. */
  expense_date: string;
  /** Pul qachon berilgan. */
  paid_date: string;
  payroll_month: string | null;
  bonus_month: string | null;
}

export type AttentionTarget =
  | 'loss' | 'missing_cost' | 'product' | 'refunds' | 'low_stock' | 'slow' | 'heatmap' | 'barcode';

/** placed: buyurtma berilgan vaqt, completed: savdo yakunlangan vaqt. */
export type TimeBasis = 'placed' | 'completed';
export type AttentionSort = 'severity' | 'amount' | 'percent' | 'name';
export type ReturnSort = 'percent' | 'amount' | 'quantity' | 'sample' | 'name';

export interface HeatCell {
  weekday: number;
  hour: number;
  net_sales: number;
  product_profit: number | null;
  transactions: number;
}

/** Qaytarishlar ayirilmagan savdolar. */
export interface Heatmap {
  time_basis: TimeBasis;
  weekday_days: number[];
  totals: Pick<HeatCell, 'net_sales' | 'product_profit' | 'transactions'>;
  cells: HeatCell[];
}

export interface ReturnedProduct {
  product_id: number;
  store_id: number;
  name: string | null;
  image_url: string | null;
  barcode: string | null;
  sale_unit: string;
  /** Shu davrda sotilgan, qaytarishdan oldin. */
  sold_quantity: number;
  sales_count: number;
  /** Shu davrda sotilganlardan qaytgani, qachon qaytgan bo‘lsa ham. */
  returned_of_sold_quantity: number;
  returned_of_sold_amount: number;
  kept_quantity: number;
  refund_percent: number | null;
  /** Shu davrda qaytarilgani, qachon sotilgan bo‘lsa ham. */
  returned_quantity: number;
  returned_from_earlier_sales: number;
  refunds: number;
  refunds_count: number;
  full_returns: number;
  partial_returns: number;
  small_sample: boolean;
}

export interface BusinessReturns {
  period: BusinessBounds;
  totals: { refunds: number; refunds_count: number; products_count: number; gross_sales: number };
  items: ReturnedProduct[];
  pagination: FinancePagination;
}

/** Mahsulotning bitta kartochka, kanal va narxdagi savdosi. */
export interface ProductPart {
  product_id: number;
  name: string | null;
  channel: 'pos' | 'online';
  sale_price: number | null;
  sold_quantity: number;
  returned_quantity: number;
  quantity: number;
  sales_count: number;
  net_sales: number;
  refunds: number;
  cogs: number;
  commission: number;
  product_profit: number | null;
  profit_complete: boolean;
}

export interface ProductCard {
  product_id: number;
  name: string | null;
  barcode: string | null;
  sku: string | null;
  price: number;
  is_active: boolean;
}

export interface AttentionItem {
  code: string;
  severity: 'high' | 'medium' | 'low' | 'info';
  title: string;
  reason: string;
  amount: number | null;
  /** Qaytarish foizi. */
  percent: number | null;
  barcode: string | null;
  from: string;
  to: string;
  product_id: number | null;
  store_id: number | null;
  target: AttentionTarget;
}

export interface ChannelFigures {
  net_sales: number;
  uncosted_sales: number;
  cogs: number;
  commission: number;
  product_profit: number | null;
  transactions: number;
  average_check: number | null;
  profit_complete: boolean;
}

export interface StoreFigures extends ChannelFigures {
  store_id: number;
  store_name: string;
  operating_expenses: number | null;
  payroll: number | null;
  net_profit: number | null;
  sales_growth: BusinessCompare;
  profit_growth: BusinessCompare;
}

export interface CashFlow {
  pos_collected_at_checkout: number;
  debts_collected: number;
  payouts_received: number;
  expenses_paid: number;
  suppliers_paid: number;
  pos_credit_sales: number;
  platform_pending: number;
  debts_outstanding: number;
  money_in: number;
  money_out: number;
  net_cash: number;
}

export interface BusinessOverview {
  currency: string;
  period: BusinessBounds;
  filters: {
    store_ids: number[];
    options: {
      categories: Array<{ id: number; name: string | null }>;
      staff: Array<{ id: number; name: string | null }>;
    };
  };
  expenses_included: boolean;
  totals: BusinessFigures;
  previous_totals: BusinessFigures;
  cards: BusinessCompare[];
  group: BusinessGroup;
  series: BusinessPoint[];
  days: {
    days_count: number;
    days_with_sales: number;
    days_without_sales: number;
    /** Davrdagi oxirgi savdosiz kunlar (ko‘pi bilan 31 ta). */
    empty_days?: string[];
    average_daily_sales: number | null;
    average_daily_product_profit: number | null;
    best_by_sales: DayMark | null;
    worst_by_sales: DayMark | null;
    best_by_profit: DayMark | null;
    worst_by_profit: DayMark | null;
  };
  /** Buyurtma berilgan vaqt bo‘yicha. */
  heatmap: Heatmap;
  /** Yakunlangan savdo vaqti bo‘yicha. */
  heatmap_completed: Heatmap;
  open_orders: { count: number; amount: number } | null;
  channels: Array<ChannelFigures & { channel: 'pos' | 'online' }>;
  payments: Array<{ payment: BusinessPayment; net_sales: number }>;
  rankings: {
    quantity: Array<{ sale_unit: string; items: RankedProduct[] }>;
    revenue: RankedProduct[];
    profit: RankedProduct[];
    margin: RankedProduct[];
    loss: RankedProduct[];
  };
  cost_gaps: {
    coverage_percent: number | null;
    uncosted_sales: number;
    costed_sales: number;
    lines_count: number;
    products_count: number;
    documents_count: number;
    products: Array<RankedProduct & { lines: number }>;
  };
  expenses: Array<{ category: string; amount: number }>;
  payroll: BusinessExpense[];
  cash_flow: CashFlow | null;
  cancelled_orders: { count: number; amount: number } | null;
  stores: StoreFigures[];
  attention: AttentionItem[];
  /** Har bir turdan jami nechta bor. */
  attention_counts: Record<string, number>;
}

export interface BusinessProduct {
  product_id: number;
  store_id: number;
  name: string | null;
  image_url: string | null;
  barcode: string | null;
  sku: string | null;
  category: string | null;
  price: number;
  unit_cost: number | null;
  sale_unit: string;
  is_active: boolean;
  remaining_quantity: number | null;
  quantity: number;
  sold_quantity: number;
  returned_quantity: number;
  sales_count: number;
  discounts: number;
  refunds: number;
  net_sales: number;
  uncosted_sales: number;
  cogs: number;
  commission: number;
  product_profit: number | null;
  profit_complete: boolean;
  margin_percent: number | null;
  average_sale_cost: number | null;
  profit_per_unit: number | null;
  stock_value: number | null;
  last_sold_at: string | null;
  days_unsold: number | null;
  stock_days_left: number | null;
  turnover: number | null;
  is_slow: boolean;
  is_low_stock: boolean;
  refund_percent: number | null;
  returned_of_sold_quantity: number;
  small_sample: boolean;
  price_min: number;
  price_max: number;
  /** Shu mahsulotga bog‘langan do‘kon kartochkalari. */
  product_ids: number[];
  cards: ProductCard[];
  stock_shared: boolean;
  breakdown: ProductPart[];
}

export interface BusinessProducts {
  period: BusinessBounds;
  counts: Record<ProductStatus, number>;
  units: string[];
  totals: BusinessFigures;
  /** Har bir ombor mahsuloti bir marta sanalgan. */
  stock: { value: number; items_count: number; items_without_cost: number };
  items: BusinessProduct[];
  pagination: FinancePagination;
}

export interface CostSource {
  quantity: number;
  unit_cost: number;
  batch_id?: number;
  source?: string;
  received_at?: string | null;
  invoice_number?: string | null;
}

export interface BusinessDocument {
  key: string;
  kind: 'sale' | 'order' | 'refund';
  id: number;
  number: string;
  store_id: number;
  staff: string | null;
  at: string;
  channel: 'pos' | 'online';
  /** Onlayn buyurtma berilgan vaqt. */
  placed_at: string | null;
  /** Qaytarishda: dastlabki savdo vaqti. */
  sold_at: string;
  full_return: boolean | null;
  quantities: Array<{ sale_unit: string; quantity: number }>;
  payments: BusinessPayment[];
  gross_sales: number;
  discounts: number;
  refunds: number;
  net_sales: number;
  uncosted_sales: number;
  cogs: number;
  commission: number;
  product_profit: number | null;
  profit_complete: boolean;
  items: Array<{
    product_id: number | null;
    name: string | null;
    sale_unit: string;
    quantity: number;
    gross_sales: number;
    net_sales: number;
    cogs: number | null;
    unit_cost: number | null;
    commission: number;
    product_profit: number | null;
    cost_from: CostSource[];
  }>;
}

export interface BusinessDocuments {
  period: BusinessBounds;
  kind: DocumentKind;
  totals: BusinessFigures;
  items: Array<BusinessDocument | BusinessExpense>;
  pagination: FinancePagination;
}

export interface CostWarning {
  code: 'above_price' | 'changed_much' | 'pack_price';
  message: string;
}

export interface CostCheckItem {
  index: number;
  product_id: number | null;
  warnings: CostWarning[];
}

export interface CorrectionLine {
  line: string;
  number: string;
  sold_at: string;
  quantity: number;
  returned_quantity: number;
  price: number;
  unit_cost: number | null;
  warnings: string[];
}

export interface CorrectionInput {
  product_id: number;
  from: string;
  to: string;
  lines: string[];
  unit_cost: number;
}

export interface CorrectionPreview {
  lines_count: number;
  newly_priced_count: number;
  profit_change: number;
  token: string;
  items: Array<{
    line: string;
    number: string;
    sold_at: string;
    quantity: number;
    returned_quantity: number;
    old_unit_cost: number | null;
    new_unit_cost: number;
    profit_change: number | null;
  }>;
}

export interface CostChange {
  id: number;
  kind: 'initial' | 'stock' | 'sales' | 'undo';
  product_id: number | null;
  product_name: string | null;
  old_cost: number | null;
  new_cost: number | null;
  lines_count: number;
  reason: string | null;
  created_at: string;
  created_by: string | null;
  profit_change?: number | null;
  documents: string[];
  undone: boolean;
  can_undo: boolean;
}

const corrections = (storeId: number | string) => `/api/v1/stores/${storeId}/cost-corrections`;

export const businessApi = {
  overview(s: BusinessSelection, group?: BusinessGroup, signal?: AbortSignal): Promise<BusinessOverview> {
    return apiEnvelope(businessPath(s.storeId), { query: { ...businessQuery(s), group }, signal });
  },
  products(
    s: BusinessSelection,
    list: {
      search?: string;
      status: ProductStatus;
      sort: ProductSort;
      order: 'asc' | 'desc';
      sale_unit?: string;
      page: number;
      limit: number;
    },
    signal?: AbortSignal
  ): Promise<BusinessProducts> {
    return apiEnvelope(`${businessPath(s.storeId)}/products`, {
      query: { ...businessQuery(s), ...list },
      signal,
    });
  },
  documents(
    s: BusinessSelection,
    list: { kind: DocumentKind; page: number; limit: number; time_basis?: TimeBasis; weekday?: number; hour?: number },
    signal?: AbortSignal
  ): Promise<BusinessDocuments> {
    return apiEnvelope(`${businessPath(s.storeId)}/documents`, {
      query: { ...businessQuery(s), ...list },
      signal,
    });
  },
  returns(
    s: BusinessSelection,
    list: { sort: ReturnSort; order: 'asc' | 'desc'; search?: string; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<BusinessReturns> {
    return apiEnvelope(`${businessPath(s.storeId)}/returns`, { query: { ...businessQuery(s), ...list }, signal });
  },
  attention(
    s: BusinessSelection,
    list: { code?: string; sort: AttentionSort; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<{ counts: Record<string, number>; items: AttentionItem[]; pagination: FinancePagination }> {
    return apiEnvelope(`${businessPath(s.storeId)}/attention`, { query: { ...businessQuery(s), ...list }, signal });
  },
  /** Hech narsa saqlamaydi: faqat shubhali narxni aytadi. */
  checkCosts(
    storeId: number | string,
    items: Array<{ product_id?: number; cost_price: number; selling_price?: number }>
  ): Promise<{ has_warnings: boolean; items: CostCheckItem[] }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/warehouse/cost-check`, { method: 'POST', body: { items } });
  },
  correctionLines(
    storeId: number | string,
    query: { product_id: number; from: string; to: string },
    signal?: AbortSignal
  ): Promise<{
    product: {
      product_id: number;
      name: string | null;
      sale_unit: string;
      price: number;
      current_cost: number | null;
    };
    items: CorrectionLine[];
  }> {
    return apiEnvelope(`${corrections(storeId)}/lines`, { query, signal });
  },
  previewCorrection(storeId: number | string, body: CorrectionInput): Promise<CorrectionPreview> {
    return apiEnvelope(`${corrections(storeId)}/preview`, { method: 'POST', body });
  },
  applyCorrection(
    storeId: number | string,
    body: CorrectionInput & { token: string; reason: string },
    idempotencyKey: string
  ): Promise<CostChange> {
    return apiEnvelope(corrections(storeId), { method: 'POST', body, idempotencyKey });
  },
  costHistory(
    storeId: number | string,
    query: { product_id?: number; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<{ items: CostChange[]; pagination: FinancePagination }> {
    return apiEnvelope(corrections(storeId), { query, signal });
  },
  undoCorrection(storeId: number | string, id: number, reason: string): Promise<CostChange> {
    return apiEnvelope(`${corrections(storeId)}/${id}/undo`, { method: 'POST', body: { reason } });
  },
};
