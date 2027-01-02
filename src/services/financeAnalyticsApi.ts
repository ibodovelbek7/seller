import { apiEnvelope } from './apiClient';

export interface SettlementsDashboardDto {
  year: number;
  month: string;
  summary: {
    total_orders_amount: number;
    total_paid_amount: number;
    total_pending_amount: number;
    paid_orders_count: number;
    unsettled_orders_count: number;
    currency: string;
  };
  /** Shu davrda haqiqatda o‘tkazilgan pul, buyurtmalari qaysi oyniki bo‘lsa ham. Eski serverda yo‘q. */
  transferred?: { amount: number; payouts_count: number; orders_count: number };
  /** Hamma davr bo‘yicha qoldiq: o‘tgan yilgi qarz yanvarda ko‘rinmay qolmasin. */
  all_periods_pending?: { orders_count: number; total_pending_amount: number };
  monthly_breakdown: Array<{
    year: number;
    month: number;
    month_name: string;
    paid_amount: number;
    pending_amount: number;
    transferred_amount?: number;
    paid_orders_count: number;
    unsettled_orders_count: number;
    status: 'fully_paid' | 'partially_paid' | 'pending' | 'no_orders';
  }>;
  period_basis: string;
  unreconciled_completed_order_ids: number[];
}

export interface SettlementPayoutItemDto {
  id: number;
  payout_number: string;
  period_label: string;
  orders_count: number;
  linked_orders_count: number;
  gross_amount: number;
  platform_fee: number;
  /** To‘lov paytida ushlangan haqning ulushi, bugungi tarif emas. */
  platform_fee_percent?: number | null;
  net_paid_amount: number;
  status: string;
  paid_at: string;
  payment_method: string;
  reference_number: string | null;
  bank_card_masked: string | null;
  destination?: { bank_name?: string | null; mfo?: string | null } | null;
  note?: string | null;
}

export interface SettlementOrderDto {
  order_id: number;
  order_number: string;
  order_amount: number;
  platform_fee: number;
  platform_fee_percent?: number | null;
  discount_amount?: number;
  /** Yetkazib berish puli mijoz va platforma o‘rtasida, do‘kon hisobiga kirmaydi. */
  delivery_fee?: number;
  delivery_subsidy?: number;
  net_amount: number;
  paid_amount: number;
  net_payable_amount: number;
  completed_at: string | null;
  settlement_id: number | null;
  status: string;
  payout_state?: 'paid' | 'partially_paid' | 'unpaid';
  accounting_difference: number;
}

export interface FinancePagination {
  current_page: number;
  total_pages: number;
  total_items: number;
  limit: number;
  has_next: boolean;
}

export type UnsettledStatus = 'all' | 'unpaid' | 'partially_paid';
export type UnsettledSort = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export interface SettlementsHistoryDto {
  items: SettlementPayoutItemDto[];
  pagination: FinancePagination;
  period_basis: string;
}

export interface SettlementDetailDto {
  settlement: SettlementPayoutItemDto;
  orders: SettlementOrderDto[];
  /** Eski serverda bo‘lmasligi mumkin: unda hamma buyurtma birdan keladi. */
  pagination?: FinancePagination;
  orders_summary?: {
    orders_count: number;
    gross_amount: number;
    platform_fee: number;
    discount_amount: number;
    net_amount: number;
    paid_amount: number;
  };
  delivery?: { charged_to_store: number; customers_paid: number; platform_subsidy: number };
  reconciliation: {
    linked_order_paid_amount: number;
    payout_difference: number;
  };
}

export interface UnsettledOrdersDto {
  summary: {
    unsettled_orders_count: number;
    total_pending_amount: number;
    gross_amount?: number;
    platform_fee?: number;
    discount_amount?: number;
    paid_amount?: number;
    next_payout_date: string | null;
  };
  items: SettlementOrderDto[];
  pagination: FinancePagination;
  period_basis: string;
  unreconciled_completed_order_ids: number[];
}

/** Sotilgan paytda tannarxi bo‘lmagan mahsulot: savdoga kiradi, foydaga kirmaydi. */
export interface UncostedProductDto {
  product_id: number | null;
  name: string | null;
  sale_unit: string;
  quantity: number;
  pos_quantity: number;
  online_quantity: number;
  revenue: number;
  /** Tannarx keyinroq kiritilgan: faqat yangi savdolar foydaga qo‘shiladi. */
  has_cost_now: boolean;
}

export interface UncostedSalesDto {
  revenue: number;
  commission: number;
  lines_count: number;
  products: UncostedProductDto[];
}

export interface ChannelProfitDto {
  sales: number;
  uncosted_sales: number;
  costed_sales: number;
  commission: number;
  cogs: number;
  profit: number;
}

export interface FinanceOverviewDto {
  year: number;
  month: string;
  currency: string;
  pos: {
    sales_amount: number;
    refund_amount: number;
    net_sales_amount: number;
    collected_at_checkout: number;
    sales_count: number;
  };
  platform: {
    total_orders_amount: number;
    total_paid_amount: number;
    total_pending_amount: number;
    paid_orders_count: number;
    unsettled_orders_count: number;
    currency: string;
    payouts_received_amount: number;
  };
  /** Hamma xarajat, ish haqi ham ichida. */
  expenses_amount: number;
  operating_expenses_amount?: number;
  payroll_amount?: number;
  revenue_before_cost: number;
  operating_surplus_before_cogs: number;
  cost_of_goods_sold: number;
  net_profit: number;
  profit_data_complete: boolean;
  profit: {
    total_sales: number;
    online_sales: number;
    pos_sales: number;
    costed_sales: number;
    commission: number;
    gross_profit: number;
    by_channel: { pos: ChannelProfitDto; online: ChannelProfitDto };
    uncosted: UncostedSalesDto;
  };
  unreconciled_completed_order_ids: number[];
  unreconciled_orders: Array<{ order_id: number; order_number: string; amount: number }>;
  accounting_notes: string[];
}

export interface StoreAnalyticsDto {
  period: {
    from: string;
    to: string;
    previous_from: string;
    previous_to: string;
  };
  kpi: {
    total_revenue: number;
    revenue_growth_percent: number | null;
    previous_total_revenue?: number;
    gross_profit: number | null;
    cost_of_goods_sold: number | null;
    platform_fee: number;
    total_expenses: number;
    /** Mahsulotlardan qolgan foyda: ijara, ish haqi va boshqa xarajatlar ayirilmagan. */
    product_profit: number;
    /** Tannarxi yo‘q savdo: foydaga kirmaydi. */
    uncosted_revenue: number;
    net_profit: number;
    net_profit_growth_percent: number | null;
    total_orders_and_sales_count: number;
    average_check: number | null;
    currency: string;
    profit_data_complete: boolean;
    missing_cost_lines_count: number;
    missing_cost_products?: { product_id: number | null; name: string; lines: number }[];
  };
  revenue_by_source: {
    pos_cash: number;
    pos_card: number;
    pos_debt_nasiya: number;
    online_orders: number;
    pos_unallocated: number;
  };
  daily_chart: Array<{
    date: string;
    pos_revenue: number;
    pos_cash?: number;
    pos_card?: number;
    pos_debt_nasiya?: number;
    pos_unallocated?: number;
    online_revenue: number;
    expenses: number;
    product_profit: number;
    net_profit: number;
    profit_data_complete: boolean;
  }>;
  top_products: Array<{
    product_id: number;
    name: string | null;
    sold_quantity: number;
    sale_unit?: string;
    total_revenue: number;
    profit: number | null;
  }>;
  hourly_peak_hours: Array<{
    hour: string;
    orders_count: number;
    revenue: number;
  }>;
}

export type ProductReportPeriod = 'today' | 'week' | 'month' | 'year' | 'custom';
export type ProductReportStatus = 'all' | 'sold' | 'unsold' | 'missing_cost' | 'loss';
export type ProductReportSort =
  | 'revenue'
  | 'quantity'
  | 'profit'
  | 'margin'
  | 'stock'
  | 'price'
  | 'cost'
  | 'name'
  | 'last_sold';

/** `profit` tannarxi yo‘q sotuv bo‘lsa null; `known_profit` faqat tannarxi ma’lum qismi. */
export interface ProductFiguresDto {
  sold_quantity: number;
  sales_count: number;
  revenue: number;
  cost: number | null;
  platform_fee: number;
  profit: number | null;
  margin_percent: number | null;
  known_profit: number | null;
  missing_cost_quantity: number;
  profit_data_complete: boolean;
}

interface ProductReportInfoDto {
  product_id: number;
  name: string | null;
  image_url: string | null;
  price: number;
  /** Bir birlikning hozirgi o‘rtacha kelish narxi; noma’lum bo‘lsa null. */
  unit_cost: number | null;
  sale_unit: string;
  is_active: boolean;
  has_warehouse_item: boolean;
  remaining_quantity: number | null;
  sold_in_sets_quantity: number;
  last_sold_at: string | null;
  /** Bitta mahsulotning hamma kartalari; bir nechta bo‘lsa narxi ham har xil bo‘lishi mumkin. */
  product_ids?: number[];
  price_min?: number;
  price_max?: number;
}

/** Mahsulotning bitta kartasi (masalan kassa va onlayn) shu davrda nima sotgani. */
export interface ProductReportCardDto extends ProductFiguresDto {
  product_id: number;
  name: string | null;
  barcode: string | null;
  sku: string | null;
  price: number;
  is_active: boolean;
}

export interface ProductReportRowDto extends ProductReportInfoDto, ProductFiguresDto {
  status: { sold: boolean; unsold: boolean; missing_cost: boolean; loss: boolean };
}

export interface ProductReportDto {
  period: { from: string; to: string };
  summary: {
    products_count: number;
    sold_count: number;
    unsold_count: number;
    missing_cost_count: number;
    loss_count: number;
    revenue: number;
    cost: number;
    known_profit: number;
    profit_data_complete: boolean;
    currency: string;
  };
  /** Filtrga mos hamma mahsulot jami, faqat shu sahifa emas. */
  totals: {
    products_count: number;
    revenue: number;
    cost: number;
    platform_fee: number;
    known_profit: number;
    missing_cost_count: number;
  };
  items: ProductReportRowDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export type ProductReportGroup = 'day' | 'week' | 'month';

/** Shu davrda bitta kelish narxidan sotilganlari. */
export interface ProductCostBatchDto {
  unit_cost: number | null;
  sold_quantity: number;
  revenue: number;
  profit: number | null;
  profit_per_unit: number | null;
}

/** Omborda qolgan partiya; eng eskisi birinchi sotiladi. */
export interface ProductStockBatchDto {
  received_at: string | null;
  invoice_number: string | null;
  remaining: number;
  unit_cost: number | null;
  expected_profit_per_unit: number | null;
}

export interface ProductReportDetailDto {
  period: { from: string; to: string };
  group: ProductReportGroup;
  product: ProductReportInfoDto;
  totals: ProductFiguresDto;
  points: Array<ProductFiguresDto & { from: string; to: string }>;
  cards?: ProductReportCardDto[];
  cost_batches?: ProductCostBatchDto[];
  stock_batches?: ProductStockBatchDto[];
}

export interface MultiStoreAnalyticsDto {
  period?: { from: string; to: string; previous_from: string; previous_to: string };
  overall_kpi: {
    total_stores: number;
    total_revenue: number;
    total_net_profit: number;
    total_product_profit: number;
    uncosted_revenue: number;
    total_expenses: number;
    total_transactions: number;
    average_check?: number | null;
    previous_total_revenue?: number;
    revenue_growth_percent?: number | null;
    currency: string;
    profit_data_complete: boolean;
  };
  stores_comparison: Array<{
    store_id: number;
    store_name: string;
    revenue: number;
    net_profit: number;
    product_profit: number;
    expenses: number;
    transactions_count: number;
    revenue_share_percent: number | null;
    growth_percent: number | null;
    profit_data_complete: boolean;
    period: {
      from: string;
      to: string;
      previous_from: string;
      previous_to: string;
    };
  }>;
}

export interface ProfitLossDto {
  currency: string;
  from: string;
  to: string;
  revenue: {
    total: number;
    online: { orders_count: number; gross: number; discounts: number; net: number };
    pos: {
      sales_count: number;
      gross: number;
      discounts: number;
      refunds: number;
      refunds_count: number;
      net: number;
    };
    cancelled_orders: { count: number; amount: number; included_in_revenue: false };
  };
  platform_commission: number;
  cogs: { total: number; missing_items: number; coverage_percent: number | null; is_complete: boolean };
  costed: { revenue: number; commission: number };
  uncosted: UncostedSalesDto;
  profit_by_channel: { pos: ChannelProfitDto; online: ChannelProfitDto };
  gross_profit: number;
  gross_margin_percent: number | null;
  operating_expenses: {
    total: number;
    by_category: Array<{ category: string; amount: number; percent: number | null }>;
  };
  payroll: { total: number; payments_count: number };
  net_profit: number;
  net_margin_percent: number | null;
  /** Ayrim savdolarda tannarx yo‘q: ularning foydasi hisobga kirmagan. */
  is_estimated: boolean;
  revenue_change_percent: number | null;
  net_profit_change_percent: number | null;
}

/** `date` kun yoki (by=month) oyning birinchi kuni. Foyda faqat tannarxi ma’lum savdodan. */
export interface ProfitRowDto {
  date: string;
  sales_count: number;
  sales: number;
  uncosted_sales: number;
  commission: number;
  cogs: number;
  product_profit: number;
  operating_expenses: number;
  payroll: number;
  net_profit: number;
}

export interface ProfitProductDto {
  product_id: number | null;
  name: string | null;
  sale_unit: string;
  quantity: number;
  sales: number;
  uncosted_sales: number;
  commission: number;
  cogs: number;
  /** Tannarxi umuman noma’lum bo‘lsa null. */
  profit: number | null;
}

export interface ProfitBreakdownDto {
  currency: string;
  from: string;
  to: string;
  by: 'day' | 'month';
  rows: ProfitRowDto[];
  products: ProfitProductDto[];
  expenses: Array<{ date: string; title: string; category: string; staff: string | null; amount: number }>;
}

export type ProfitLossLineKind = 'online' | 'pos' | 'expenses' | 'payroll';

/** Savdo qatorlarida gross/discount/cogs, xarajat qatorlarida title/amount keladi. */
export interface ProfitLossLineDto {
  date: string;
  ref?: string;
  gross?: number;
  discount?: number;
  commission?: number;
  net?: number;
  debt?: number;
  cogs?: number;
  missing_cost_items?: number;
  /** Faqat kassa cheki: shu davrda qaytarilgani va undan keyin qolgani. */
  refunded?: number;
  net_sales?: number;
  cogs_returned?: number;
  cogs_net?: number;
  /** Chek oldingi davrda sotilgan, shu davrda faqat qaytarilgan. */
  sold_earlier?: boolean;
  title?: string;
  category?: string;
  amount?: number;
  staff?: string | null;
}

export const financeAnalyticsApi = {
  getSettlements(
    storeId: number | string,
    year: number,
    month: number | 'all' = 'all',
    signal?: AbortSignal
  ): Promise<SettlementsDashboardDto> {
    return apiEnvelope<SettlementsDashboardDto>(`/api/v1/stores/${storeId}/finance/settlements`, {
      query: { year, month },
      signal,
    });
  },

  getSettlementsHistory(
    storeId: number | string,
    params: { year?: number; month?: number | 'all'; page?: number; limit?: number },
    signal?: AbortSignal
  ): Promise<SettlementsHistoryDto> {
    return apiEnvelope<SettlementsHistoryDto>(
      `/api/v1/stores/${storeId}/finance/settlements/history`,
      { query: params, signal }
    );
  },

  getSettlementDetail(
    storeId: number | string,
    settlementId: number,
    params: { page: number; limit: number },
    signal?: AbortSignal
  ): Promise<SettlementDetailDto> {
    return apiEnvelope<SettlementDetailDto>(
      `/api/v1/stores/${storeId}/finance/settlements/${settlementId}`,
      { query: params, signal }
    );
  },

  getUnsettledOrders(
    storeId: number | string,
    params: {
      year?: number;
      month?: number | 'all';
      search?: string;
      status?: UnsettledStatus;
      sort?: UnsettledSort;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<UnsettledOrdersDto> {
    return apiEnvelope<UnsettledOrdersDto>(
      `/api/v1/stores/${storeId}/finance/unsettled-orders`,
      { query: params, signal }
    );
  },

  getFinanceOverview(
    storeId: number | string,
    year: number,
    month: number | 'all' = 'all',
    signal?: AbortSignal
  ): Promise<FinanceOverviewDto> {
    return apiEnvelope<FinanceOverviewDto>(`/api/v1/stores/${storeId}/finance/overview`, {
      query: { year, month },
      signal,
    });
  },

  getStoreAnalytics(
    storeId: number | string,
    params: {
      period?: 'today' | 'week' | 'month' | 'year' | 'custom';
      from?: string;
      to?: string;
    },
    signal?: AbortSignal
  ): Promise<StoreAnalyticsDto> {
    return apiEnvelope<StoreAnalyticsDto>(`/api/v1/stores/${storeId}/analytics`, {
      query: params,
      signal,
    });
  },

  getProductReport(
    storeId: number | string,
    params: {
      period: ProductReportPeriod;
      from?: string;
      to?: string;
      search?: string;
      status?: ProductReportStatus;
      sort?: ProductReportSort;
      order?: 'asc' | 'desc';
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<ProductReportDto> {
    return apiEnvelope<ProductReportDto>(`/api/v1/stores/${storeId}/analytics/products`, {
      query: params,
      signal,
    });
  },

  getProductReportDetail(
    storeId: number | string,
    productId: number,
    params: { period: ProductReportPeriod; from?: string; to?: string; group: ProductReportGroup },
    signal?: AbortSignal
  ): Promise<ProductReportDetailDto> {
    return apiEnvelope<ProductReportDetailDto>(
      `/api/v1/stores/${storeId}/analytics/products/${productId}`,
      { query: params, signal }
    );
  },

  getMultiStoreAnalytics(
    params: {
      period?: 'today' | 'week' | 'month' | 'year' | 'custom';
      from?: string;
      to?: string;
    },
    signal?: AbortSignal
  ): Promise<MultiStoreAnalyticsDto> {
    return apiEnvelope<MultiStoreAnalyticsDto>('/api/v1/analytics/multi-store', {
      query: params,
      signal,
    });
  },

  getProfitLoss(
    storeId: number | string,
    range: { from: string; to: string },
    signal?: AbortSignal
  ): Promise<ProfitLossDto> {
    return apiEnvelope(`/api/v1/stores/${storeId}/finance/profit-loss`, { query: range, signal });
  },

  getProfitBreakdown(
    storeId: number | string,
    query: { from: string; to: string; by: 'day' | 'month' },
    signal?: AbortSignal
  ): Promise<ProfitBreakdownDto> {
    return apiEnvelope(`/api/v1/stores/${storeId}/finance/profit-loss/breakdown`, { query, signal });
  },

  getProfitLossLines(
    storeId: number | string,
    query: { from: string; to: string; kind: ProfitLossLineKind; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<{ items: ProfitLossLineDto[]; pagination: FinancePagination; totals?: ProfitLossLineDto | null }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/finance/profit-loss/lines`, { query, signal });
  },
};
