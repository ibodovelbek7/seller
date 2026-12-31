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
  monthly_breakdown: Array<{
    year: number;
    month: number;
    month_name: string;
    paid_amount: number;
    pending_amount: number;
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
  net_paid_amount: number;
  status: string;
  paid_at: string;
  payment_method: string;
  reference_number: string | null;
  bank_card_masked: string | null;
}

export interface SettlementsHistoryDto {
  items: SettlementPayoutItemDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
  period_basis: string;
}

export interface SettlementDetailDto {
  settlement: SettlementPayoutItemDto;
  orders: Array<{
    order_id: number;
    order_number: string;
    order_amount: number;
    platform_fee: number;
    net_amount: number;
    paid_amount: number;
    net_payable_amount: number;
    completed_at: string;
    settlement_id: number | null;
    status: string;
    accounting_difference: number;
  }>;
  reconciliation: {
    linked_order_paid_amount: number;
    payout_difference: number;
  };
}

export interface UnsettledOrdersDto {
  summary: {
    unsettled_orders_count: number;
    total_pending_amount: number;
    next_payout_date: string | null;
  };
  items: Array<{
    order_id: number;
    order_number: string;
    order_amount: number;
    platform_fee: number;
    net_amount: number;
    paid_amount: number;
    net_payable_amount: number;
    completed_at: string;
    settlement_id: number | null;
    status: string;
    accounting_difference: number;
  }>;
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
  period_basis: string;
  unreconciled_completed_order_ids: number[];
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
  expenses_amount: number;
  revenue_before_cost: number;
  operating_surplus_before_cogs: number;
  cost_of_goods_sold: number | null;
  net_profit: number | null;
  profit_data_complete: boolean;
  unreconciled_completed_order_ids: number[];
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
    gross_profit: number | null;
    cost_of_goods_sold: number | null;
    platform_fee: number;
    total_expenses: number;
    net_profit: number | null;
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
    online_revenue: number;
    expenses: number;
    net_profit: number | null;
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

export interface MultiStoreAnalyticsDto {
  overall_kpi: {
    total_stores: number;
    total_revenue: number;
    total_net_profit: number | null;
    total_expenses: number;
    total_transactions: number;
    currency: string;
    profit_data_complete: boolean;
  };
  stores_comparison: Array<{
    store_id: number;
    store_name: string;
    revenue: number;
    net_profit: number | null;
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

export const financeAnalyticsApi = {
  getSettlements(
    storeId: number | string,
    year: number,
    month: number | 'all' = 'all'
  ): Promise<SettlementsDashboardDto> {
    return apiEnvelope<SettlementsDashboardDto>(`/api/v1/stores/${storeId}/finance/settlements`, {
      query: { year, month },
    });
  },

  getSettlementsHistory(
    storeId: number | string,
    params: { year: number; month?: number | 'all'; page?: number; limit?: number }
  ): Promise<SettlementsHistoryDto> {
    return apiEnvelope<SettlementsHistoryDto>(
      `/api/v1/stores/${storeId}/finance/settlements/history`,
      { query: params }
    );
  },

  getSettlementDetail(
    storeId: number | string,
    settlementId: number
  ): Promise<SettlementDetailDto> {
    return apiEnvelope<SettlementDetailDto>(
      `/api/v1/stores/${storeId}/finance/settlements/${settlementId}`
    );
  },

  getUnsettledOrders(
    storeId: number | string,
    params: { year: number; month?: number | 'all'; page?: number; limit?: number }
  ): Promise<UnsettledOrdersDto> {
    return apiEnvelope<UnsettledOrdersDto>(
      `/api/v1/stores/${storeId}/finance/unsettled-orders`,
      { query: params }
    );
  },

  getFinanceOverview(
    storeId: number | string,
    year: number,
    month: number | 'all' = 'all'
  ): Promise<FinanceOverviewDto> {
    return apiEnvelope<FinanceOverviewDto>(`/api/v1/stores/${storeId}/finance/overview`, {
      query: { year, month },
    });
  },

  getStoreAnalytics(
    storeId: number | string,
    params: {
      period?: 'today' | 'week' | 'month' | 'year' | 'custom';
      from?: string;
      to?: string;
    }
  ): Promise<StoreAnalyticsDto> {
    return apiEnvelope<StoreAnalyticsDto>(`/api/v1/stores/${storeId}/analytics`, {
      query: params,
    });
  },

  getMultiStoreAnalytics(params: {
    period?: 'today' | 'week' | 'month' | 'year' | 'custom';
    from?: string;
    to?: string;
  }): Promise<MultiStoreAnalyticsDto> {
    return apiEnvelope<MultiStoreAnalyticsDto>('/api/v1/analytics/multi-store', {
      query: params,
    });
  },

  getProfitLoss(
    storeId: number | string,
    params: { from: string; to: string }
  ): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/finance/profit-loss`, {
      query: {
        from: params.from,
        to: params.to,
      },
    });
  },

  getProfitLossLines(
    storeId: number | string,
    params: { from: string; to: string; kind?: string; page?: number; limit?: number }
  ): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/finance/profit-loss/lines`, {
      query: {
        from: params.from,
        to: params.to,
        kind: params.kind,
        page: params.page,
        limit: params.limit,
      },
    });
  },
};
