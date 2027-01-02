import { ApiClientError, apiEnvelope, generateIdempotencyKey } from './apiClient';

export interface PosSyncProductDto {
  id: number;
  name: string;
  barcode: string | null;
  sku: string | null;
  category_id: number | null;
  price: number;
  cost_price: number | null;
  stock_qty: number | null;
  unit: string;
  /** Absent in answers of an older server. */
  quantity_step?: number;
  min_quantity?: number;
  is_active: boolean;
  in_stock: boolean;
  image_url: string | null;
  updated_at: string;
}

export interface PosSyncStatusDto {
  local_products_count: number;
  online_products_count: number;
  is_synced: boolean;
  local_checksum: string | null;
  differences: {
    new_online: number;
    updated_online: number;
    deleted_online: number;
    total_diff: number;
    count_difference: number;
  };
  server_time: string;
  full_sync_required: boolean;
}

export interface PosSyncProductsPageDto {
  synced_at: string;
  snapshot_id: number;
  checksum: string;
  items: PosSyncProductDto[];
  deleted_ids: number[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    has_next: boolean;
  };
}

export interface PosShiftDto {
  id: number;
  is_open: boolean;
  opening_cash: number;
  opened_at: string;
  cashier_id: number;
  cashier_name: string | null;
  sales_count: number;
  cash_revenue: number;
  card_revenue: number;
  cash_refunds: number;
  card_refunds: number;
  expected_cash: number;
  card_terminal_amount?: number;
  card_qr_amount?: number;
  card_unspecified_amount?: number;
  actual_cash?: number | null;
  difference?: number | null;
  note?: string | null;
  closed_at?: string | null;
  opened_by_id?: number | null;
  opened_by_name?: string | null;
  closed_by_id?: number | null;
  closed_by_name?: string | null;
  /** Shu foydalanuvchining o‘z smenasimi va uni yopa oladimi (joriy smena va ro‘yxatda keladi). */
  is_mine?: boolean;
  can_close?: boolean;
}

/** Smenalar tarixidagi yozuv: Z-hisobot hamda nasiya va qaytarishlar. */
export interface PosShiftReportDto extends PosShiftDto {
  debt_revenue: number;
  unallocated_revenue: number;
  debt_cancelled: number;
  refunds_count: number;
  total_revenue: number;
  total_refunds: number;
  net_revenue: number;
}

export interface PosShiftDetailDto extends PosShiftReportDto {
  sellers: Array<{
    id: number | null;
    name: string | null;
    sales_count: number;
    total_amount: number;
    refunded_amount: number;
    net_amount: number;
  }>;
}

export interface PosShiftsResponseDto {
  summary: {
    shifts_count: number;
    open_count: number;
    sales_count: number;
    total_revenue: number;
    total_refunds: number;
    net_revenue: number;
    shortage: number;
    surplus: number;
  };
  cashiers: Array<{ id: number; name: string | null }>;
  items: PosShiftReportDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    has_next: boolean;
  };
}

export interface PosShiftCashierDto {
  user_id: number;
  full_name: string | null;
  role: string | null;
  is_me: boolean;
  /** Har bir kassirda bittadan ochiq smena bo‘ladi. */
  has_open_shift?: boolean;
}

/** `original` — sotuvda qanday to‘langan bo‘lsa, shunday qaytariladi (avval naqd, keyin karta). */
export type PosRefundMethod = 'original' | 'cash' | 'card';

/** How the card money came in, as recorded by the server. */
export type PosCardChannel = 'terminal' | PaymentQrProvider;

export interface PosSaleRequestDto {
  offline_id: string;
  shift_id: number;
  items: Array<{
    product_id: number;
    quantity: number;
    unit_price: number;
    discount_amount?: number;
  }>;
  subtotal: number;
  discount_total: number;
  total_amount: number;
  payment_method: 'cash' | 'card' | 'debt' | 'mix';
  paid_amount: number;
  change_amount: number;
  cash_amount?: number;
  card_amount?: number;
  debtor_id?: number | null;
  sold_at: string;
  debt_due_date?: string;
  debt_note?: string;
  send_sms?: boolean;
  card_channel?: PosCardChannel;
}

export interface PosSaleCreatedDto {
  id: number;
  receipt_number: string;
  total_amount: number;
  change_amount: number;
  sold_at: string;
}

export interface PosSalesHistoryItemDto {
  id: number;
  receipt_number: string;
  total_amount: number;
  subtotal_amount: number | null;
  discount_amount: number | null;
  final_amount: number;
  totals_reconciliation_required: boolean;
  payment_method: string;
  legacy_payment_method: string | null;
  status: 'completed' | 'refunded' | 'partially_refunded' | string;
  items_count: number;
  cashier: { id: number; name: string } | null;
  customer: { id: number; name: string; phone?: string | null } | null;
  created_at: string;
  sold_at: string | null;
  offline_id: string | null;
  shift_id: number | null;
  paid_amount: number | null;
  change_amount: number | null;
  cash_amount: number;
  card_amount: number;
  debt_amount: number;
  refunded_amount: number;
  net_amount: number;
  unallocated_amount: number;
  payment_data_complete: boolean;
  debt_id?: number | null;
  debt_due_date?: string | null;
  debt_note?: string | null;
  card_channel?: PosCardChannel | null;
  card_confirmation?: 'manual' | null;
  refunded_quantities: Record<string, number>;
}

export interface PosSaleDetailDto extends PosSalesHistoryItemDto {
  /** To‘langan usulida hali qaytarilmagan pul. */
  refundable_cash?: number;
  refundable_card?: number;
  items: Array<{
    id: number;
    sale_item_id: number;
    product_id: number | null;
    name: string;
    quantity: number;
    unit_price: number;
    total_price: number;
    final_price: number;
    discount_amount: number | null;
    refunded_qty: number;
  }>;
}

export interface PosSalesHistoryResponseDto {
  summary: {
    total_sales_count: number;
    total_amount: number;
    cash_amount: number;
    card_amount: number;
    debt_amount: number;
    refunded_amount: number;
    net_amount: number;
    unallocated_amount: number;
    payment_data_complete: boolean;
    card_terminal_amount?: number;
    card_qr_amount?: number;
    card_unspecified_amount?: number;
    currency: string;
    /** Butun foizlar, yig‘indisi 100 (savdo bo‘lmasa hammasi 0). */
    payment_shares?: Record<'cash_amount' | 'card_amount' | 'debt_amount' | 'unallocated_amount', number>;
  };
  items: PosSalesHistoryItemDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface PosRefundResponseDto {
  refund_id: number;
  sale_id: number;
  shift_id: number;
  status: string;
  refunded_amount: number;
  amount: number;
  total_refund: number;
  debt_cancelled: number;
  refund_method: 'cash' | 'card' | 'mix';
  cash_amount?: number;
  card_amount?: number;
  reason: string;
  items: Array<{ product_id: number | null; sale_item_id: number | null; quantity: number }>;
  refunded_at: string;
}

export interface PosPrintJobDto {
  job_id: string;
  sale_id: number;
  status: 'pending' | 'printing' | 'printed' | 'failed' | 'expired' | 'unconfirmed';
  device: string | null;
  error: string | null;
  created_at: string;
  expires_at: string;
}

export type PaymentQrProvider = 'click' | 'payme' | 'uzum' | 'other';

export interface PaymentQrDto {
  provider: PaymentQrProvider;
  image_url: string;
  updated_at: string;
}

export interface PaymentQrListDto {
  items: PaymentQrDto[];
  can_edit: boolean;
}

export interface PosCatalogCache {
  syncedAt: string | null;
  checksum: string | null;
  items: PosSyncProductDto[];
}

const POS_CATALOG_KEY = (storeId: number | string) => `olibkel_pos_catalog_${storeId}`;

export function loadPosCatalogCache(storeId: number | string): PosCatalogCache {
  try {
    const raw = window.localStorage.getItem(POS_CATALOG_KEY(storeId));
    if (!raw) return { syncedAt: null, checksum: null, items: [] };
    return JSON.parse(raw) as PosCatalogCache;
  } catch {
    return { syncedAt: null, checksum: null, items: [] };
  }
}

export function savePosCatalogCache(storeId: number | string, cache: PosCatalogCache): void {
  try {
    window.localStorage.setItem(POS_CATALOG_KEY(storeId), JSON.stringify(cache));
  } catch {
    // ignore
  }
}

export const posApi = {
  checkSyncStatus(
    storeId: number | string,
    payload: {
      local_products_count: number;
      last_synced_at: string | null;
      local_checksum: string | null;
    }
  ): Promise<PosSyncStatusDto> {
    return apiEnvelope<PosSyncStatusDto>(`/api/v1/stores/${storeId}/pos/sync/status`, {
      method: 'POST',
      body: payload,
    });
  },

  syncProductsPage(
    storeId: number | string,
    params: { since?: string | null; page?: number; limit?: number; snapshot_id?: number }
  ): Promise<PosSyncProductsPageDto> {
    return apiEnvelope<PosSyncProductsPageDto>(`/api/v1/stores/${storeId}/pos/sync/products`, {
      query: {
        since: params.since ?? undefined,
        page: params.page ?? 1,
        limit: params.limit ?? 500,
        snapshot_id: params.snapshot_id,
      },
    });
  },

  /**
   * Barcha sahifalarni snapshot_id bilan atomic yuklab, checkpoint/checksum ni oxirida yangilaydi.
   */
  async syncAllProducts(
    storeId: number | string,
    forceFull = false
  ): Promise<PosCatalogCache> {
    const existing = loadPosCatalogCache(storeId);
    const useSince = !forceFull && existing.syncedAt ? existing.syncedAt : null;

    let page = 1;
    let snapshotId: number | undefined;
    let lastSyncedAt = existing.syncedAt;
    let lastChecksum = existing.checksum;
    let deletedIds: number[] = [];
    const fetchedItems: PosSyncProductDto[] = [];

    while (true) {
      const res = await this.syncProductsPage(storeId, {
        since: useSince,
        page,
        limit: 500,
        snapshot_id: snapshotId,
      });
      snapshotId = res.snapshot_id;
      lastSyncedAt = res.synced_at;
      lastChecksum = res.checksum;
      deletedIds = res.deleted_ids || [];
      fetchedItems.push(...res.items);

      if (!res.pagination.has_next) break;
      page += 1;
    }

    let mergedMap = new Map<number, PosSyncProductDto>();
    if (useSince) {
      existing.items.forEach((item) => mergedMap.set(item.id, item));
      deletedIds.forEach((id) => mergedMap.delete(id));
    }
    fetchedItems.forEach((item) => {
      mergedMap.set(item.id, item);
    });

    const nextCache: PosCatalogCache = {
      syncedAt: lastSyncedAt,
      checksum: lastChecksum,
      items: Array.from(mergedMap.values()),
    };
    savePosCatalogCache(storeId, nextCache);
    return nextCache;
  },

  searchProducts(
    storeId: number | string,
    params: {
      q?: string;
      category_id?: number | 'all';
      in_stock_only?: boolean;
      limit?: number;
    }
  ): Promise<{ items: PosSyncProductDto[] }> {
    return apiEnvelope<{ items: PosSyncProductDto[] }>(
      `/api/v1/stores/${storeId}/pos/products/search`,
      { query: params }
    );
  },

  lookupBarcode(
    storeId: number | string,
    barcode: string
  ): Promise<{ item: PosSyncProductDto }> {
    return apiEnvelope<{ item: PosSyncProductDto }>(
      `/api/v1/stores/${storeId}/pos/products/barcode/${encodeURIComponent(barcode.trim())}`
    );
  },

  async getCurrentShift(storeId: number | string): Promise<PosShiftDto | null> {
    try {
      return await apiEnvelope<PosShiftDto | null>(`/api/v1/stores/${storeId}/pos/shifts/current`);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 404) {
        return null;
      }
      throw err;
    }
  },

  getShifts(
    storeId: number | string,
    params: {
      from?: string;
      to?: string;
      cashier_id?: number;
      status?: 'open' | 'closed';
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<PosShiftsResponseDto> {
    return apiEnvelope<PosShiftsResponseDto>(`/api/v1/stores/${storeId}/pos/shifts`, {
      query: params,
      signal,
    });
  },

  getShift(storeId: number | string, shiftId: number, signal?: AbortSignal): Promise<PosShiftDetailDto> {
    return apiEnvelope<PosShiftDetailDto>(`/api/v1/stores/${storeId}/pos/shifts/${shiftId}`, { signal });
  },

  /** Yangi smenani kimga yozish mumkin. */
  getShiftCashiers(
    storeId: number | string,
    signal?: AbortSignal
  ): Promise<{ items: PosShiftCashierDto[] }> {
    return apiEnvelope<{ items: PosShiftCashierDto[] }>(`/api/v1/stores/${storeId}/pos/shifts/cashiers`, {
      signal,
    });
  },

  openShift(
    storeId: number | string,
    openingCash: number,
    cashierId?: number | null
  ): Promise<PosShiftDto> {
    return apiEnvelope<PosShiftDto>(`/api/v1/stores/${storeId}/pos/shifts/open`, {
      method: 'POST',
      body: { opening_cash: openingCash, ...(cashierId ? { cashier_id: cashierId } : {}) },
    });
  },

  closeShift(
    storeId: number | string,
    shiftId: number,
    payload: { actual_cash: number; expected_cash?: number; note?: string | null }
  ): Promise<PosShiftDto> {
    return apiEnvelope<PosShiftDto>(`/api/v1/stores/${storeId}/pos/shifts/${shiftId}/close`, {
      method: 'POST',
      body: payload,
    });
  },

  createSale(storeId: number | string, payload: PosSaleRequestDto): Promise<PosSaleCreatedDto> {
    return apiEnvelope<PosSaleCreatedDto>(`/api/v1/stores/${storeId}/pos/sales`, {
      method: 'POST',
      body: payload,
    });
  },

  batchSyncSales(
    storeId: number | string,
    sales: PosSaleRequestDto[]
  ): Promise<{
    results: Array<{
      offline_id: string;
      success: boolean;
      data?: PosSaleCreatedDto;
      error?: { code?: string; message?: string };
    }>;
  }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/pos/sales/batch-sync`, {
      method: 'POST',
      body: { sales },
    });
  },

  getSalesHistory(
    storeId: number | string,
    params?: {
      search?: string;
      payment_method?: 'all' | 'cash' | 'card' | 'debt' | 'mixed' | 'mix' | 'online';
      status?: 'all' | 'completed' | 'refunded' | 'partially_refunded';
      cashier_id?: number | 'all';
      shift_id?: number;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<PosSalesHistoryResponseDto> {
    return apiEnvelope<PosSalesHistoryResponseDto>(`/api/v1/stores/${storeId}/pos/sales`, {
      query: params,
      signal,
    });
  },

  getSaleDetail(storeId: number | string, saleId: number): Promise<PosSaleDetailDto> {
    return apiEnvelope<PosSaleDetailDto>(`/api/v1/stores/${storeId}/pos/sales/${saleId}`);
  },

  /** Asks the seller's Windows app at the till to print this receipt. */
  printSale(storeId: number | string, saleId: number): Promise<PosPrintJobDto> {
    return apiEnvelope<PosPrintJobDto>(`/api/v1/stores/${storeId}/pos/sales/${saleId}/print`, {
      method: 'POST',
    });
  },

  getPrintJob(storeId: number | string, jobId: string): Promise<PosPrintJobDto> {
    return apiEnvelope<PosPrintJobDto>(
      `/api/v1/stores/${storeId}/pos/print-jobs/${encodeURIComponent(jobId)}`
    );
  },

  /** The seller's own payment QR images shown to customers at the till. */
  getPaymentQrs(storeId: number | string): Promise<PaymentQrListDto> {
    return apiEnvelope<PaymentQrListDto>(`/api/v1/stores/${storeId}/pos/payment-qrs`);
  },

  uploadPaymentQr(
    storeId: number | string,
    provider: PaymentQrProvider,
    file: File
  ): Promise<PaymentQrDto> {
    const body = new FormData();
    body.append('file', file);
    return apiEnvelope<PaymentQrDto>(`/api/v1/stores/${storeId}/pos/payment-qrs/${provider}`, {
      method: 'PUT',
      body,
      timeoutMs: 45000,
    });
  },

  deletePaymentQr(storeId: number | string, provider: PaymentQrProvider): Promise<{ provider: string }> {
    return apiEnvelope<{ provider: string }>(`/api/v1/stores/${storeId}/pos/payment-qrs/${provider}`, {
      method: 'DELETE',
    });
  },

  refundSale(
    storeId: number | string,
    saleId: number,
    payload: {
      reason: string;
      refund_method: PosRefundMethod;
      items: Array<{ sale_item_id: number; quantity: number } | { product_id: number; quantity: number }>;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<PosRefundResponseDto> {
    return apiEnvelope<PosRefundResponseDto>(`/api/v1/stores/${storeId}/pos/sales/${saleId}/refund`, {
      method: 'POST',
      idempotencyKey,
      body: payload,
    });
  },
};
