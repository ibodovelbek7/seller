import { apiDirect, apiEnvelope, generateIdempotencyKey } from './apiClient';
import type { LocalizedTextDto, WarehouseItemLink, WarehouseUnit } from './productsApi';
import { extractWarehouseItemsPage } from '../utils/warehouseHelpers';

export interface WarehouseSupplierRefDto {
  id: number;
  name: string;
  phone: string | null;
}

export interface WarehouseInvoiceDto {
  id: number;
  invoice_number: string;
  supplier: WarehouseSupplierRefDto | null;
  items_count: number;
  total_amount: number;
  paid_amount: number;
  remaining_debt: number;
  payment_status: 'paid' | 'partially_paid' | 'unpaid' | string;
  received_at: string;
  received_by: string | null;
  received_by_id: number | null;
  payment_method: string | null;
  note: string | null;
  reconciliation_required: boolean;
  recorded_invoice_paid_amount?: number;
}

export interface WarehouseOverviewDto {
  summary: {
    total_stock_value: number;
    total_invoices_amount: number;
    total_paid_to_suppliers: number | null;
    recorded_invoice_paid_amount?: number;
    total_supplier_debt: number;
    low_stock_items_count: number;
    reconciliation_required?: boolean;
    currency: string;
  };
  invoices: WarehouseInvoiceDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface WarehouseInvoiceDetailDto extends WarehouseInvoiceDto {
  items: Array<{
    product_id: number | null;
    name: string | null;
    selling_price: number | null;
    warehouse_item_id: number;
    product_ids: number[];
    quantity: number;
    cost_price: number;
    total: number;
  }>;
  payments: Array<{
    id: number;
    amount: number;
    payment_method: string;
    note: string | null;
    paid_at: string;
  }>;
}

export interface WarehouseProductDto {
  id: number;
  warehouse_item_id: number;
  name: string;
  barcode: string | null;
  sku: string | null;
  category_id: number | null;
  cost_price: number;
  selling_price: number;
  stock_qty: number;
  min_stock_alert: number;
  unit: string;
  is_active: boolean;
  moderation_status: string;
  /** Eski serverda yo‘q. */
  image_url?: string | null;
}

export interface SupplierDto {
  id: number;
  name: string;
  contact_person: string | null;
  phone: string;
  address: string | null;
  note: string | null;
  is_active: boolean;
  total_supplied_amount: number;
  total_paid_amount: number | null;
  recorded_invoice_paid_amount?: number;
  current_debt: number;
  invoice_debt_amount: number;
  debt_reconciliation_difference: number;
  last_delivery_at: string | null;
  reconciliation_required: boolean;
}

export interface LegacyWarehouseItemDto {
  id: number;
  store_id?: number;
  name: string | LocalizedTextDto;
  unit?: string;
  image_url?: string | null;
  barcode?: string | null;
  sku?: string | null;
  current_quantity: number;
  stock_qty?: number | null;
  min_stock?: number | null;
  min_stock_alert?: number | null;
  average_cost?: number | null;
  cost_is_known?: boolean | null;
  is_active?: boolean;
  product_id?: number | null;
  product_ids?: number[];
  linked_products?: Array<{
    id?: number;
    product_id?: number;
    name?: string | LocalizedTextDto;
    price?: number;
    is_direct?: boolean;
  }> | null;
  selling_price?: number | null;
  updated_at?: string | null;
  created_at?: string | null;
  [key: string]: unknown;
}

export interface WarehouseItemsPageDto {
  items: LegacyWarehouseItemDto[];
  max_page: number;
  current_page: number;
  next_page: number | null;
  prev_page: number | null;
  total: number;
}

export interface WarehouseItemsQueryParams {
  name?: string;
  unit?: string;
  is_active?: boolean;
  sort_quantity?: 'asc' | 'desc' | string;
  current_page?: number;
  limit?: number;
}

export interface ProductWithoutIngredientsDto {
  product_id: number;
  name: string;
  image_url: string | null;
  price: number;
  sale_unit: string;
  barcode: string | null;
  sku: string | null;
  category_id: number | null;
  is_active: boolean;
  moderation_status: string;
  suggested_item: {
    name: string;
    unit: WarehouseUnit | string;
    image_url: string | null;
    barcode: string | null;
    existing_match: {
      id: number;
      name: string;
      unit: string;
      current_quantity: number;
      image_url: string | null;
    } | null;
  };
}

export interface ProductsWithoutIngredientsResponseDto {
  items: ProductWithoutIngredientsDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface AutoWarehouseItemOverridePayload {
  product_id: number;
  name?: string;
  image_url?: string;
  quantity?: number;
  price?: number | null;
  unit?: WarehouseUnit;
  min_stock?: number;
  existing_item_id?: number | null;
}

export interface AutoCreateWarehouseItemsPayload {
  product_ids?: number[];
  all?: boolean;
  defaults?: {
    quantity?: number;
    price?: number | null;
    unit?: WarehouseUnit | null;
    min_stock?: number;
  };
  overrides?: AutoWarehouseItemOverridePayload[];
}

export interface AutoCreateWarehouseItemsResultDto {
  processed: number;
  created_count: number;
  linked_count: number;
  skipped_count: number;
  failed_count: number;
  remaining: number;
  results: Array<{
    product_id: number;
    status: 'created' | 'linked' | 'skipped' | 'failed';
    warehouse_item: WarehouseItemLink | null;
    error: { code: string; message: string } | null;
  }>;
}

export const warehouseApi = {
  getOverview(
    storeId: number | string,
    params?: {
      search?: string;
      supplier_id?: number | 'all';
      payment_status?: 'all' | 'paid' | 'partially_paid' | 'unpaid';
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    },
    signal?: AbortSignal
  ): Promise<WarehouseOverviewDto> {
    return apiEnvelope<WarehouseOverviewDto>(`/api/v1/stores/${storeId}/warehouse/overview`, {
      query: params,
      signal,
    });
  },

  createInvoice(
    storeId: number | string,
    payload: {
      supplier_id: number;
      invoice_number: string;
      received_at: string;
      paid_amount: number;
      payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
      note?: string | null;
      items: Array<{
        product_id: number;
        quantity: number;
        cost_price: number;
        selling_price?: number;
      }>;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<WarehouseInvoiceDetailDto> {
    return apiEnvelope<WarehouseInvoiceDetailDto>(`/api/v1/stores/${storeId}/warehouse/invoices`, {
      method: 'POST',
      idempotencyKey,
      body: payload,
    });
  },

  getInvoiceDetail(storeId: number | string, invoiceId: number): Promise<WarehouseInvoiceDetailDto> {
    return apiEnvelope<WarehouseInvoiceDetailDto>(
      `/api/v1/stores/${storeId}/warehouse/invoices/${invoiceId}`
    );
  },

  payInvoice(
    storeId: number | string,
    invoiceId: number,
    payload: {
      amount: number;
      payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
      note?: string | null;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<{
    payment_id: number;
    invoice_id: number;
    paid_amount: number;
    remaining_debt: number;
    payment_status: string;
    payment_method: string;
    paid_at: string;
  }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/warehouse/invoices/${invoiceId}/pay`, {
      method: 'POST',
      idempotencyKey,
      body: payload,
    });
  },

  createProduct(
    storeId: number | string,
    payload: {
      name: string;
      barcode?: string | null;
      sku?: string | null;
      category_id?: number | null;
      cost_price: number;
      selling_price: number;
      stock_qty: number;
      min_stock_alert?: number;
      unit?: 'dona' | 'piece' | 'kg' | 'liter';
    }
  ): Promise<WarehouseProductDto> {
    return apiEnvelope<WarehouseProductDto>(`/api/v1/stores/${storeId}/warehouse/products`, {
      method: 'POST',
      body: payload,
    });
  },

  updateProduct(
    storeId: number | string,
    productId: number,
    payload: Partial<{
      name: string;
      barcode: string | null;
      sku: string | null;
      category_id: number | null;
      cost_price: number;
      selling_price: number;
      stock_qty: number;
      /** Tahrirlovchi ko‘rgan qoldiq: shu orada sotuv bo‘lsa server saqlamaydi. */
      expected_stock_qty: number;
      min_stock_alert: number;
      unit: 'dona' | 'piece' | 'kg' | 'liter';
    }>
  ): Promise<WarehouseProductDto> {
    return apiEnvelope<WarehouseProductDto>(
      `/api/v1/stores/${storeId}/warehouse/products/${productId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  /** Rasm saqlanmasa server xato qaytaradi. */
  uploadProductImage(
    storeId: number | string,
    productId: number,
    file: File
  ): Promise<WarehouseProductDto> {
    const body = new FormData();
    body.append('file', file);
    return apiEnvelope<WarehouseProductDto>(
      `/api/v1/stores/${storeId}/warehouse/products/${productId}/image`,
      { method: 'PUT', body, timeoutMs: 45000 }
    );
  },

  deleteProduct(storeId: number | string, productId: number): Promise<void> {
    return apiEnvelope<void>(`/api/v1/stores/${storeId}/warehouse/products/${productId}`, {
      method: 'DELETE',
    });
  },

  getSuppliers(
    storeId: number | string,
    params?: {
      search?: string;
      has_debt?: 'all' | 'true' | 'false';
      page?: number;
      limit?: number;
    }
  ): Promise<{
    items: SupplierDto[];
    pagination: {
      current_page: number;
      total_pages: number;
      total_items: number;
      limit: number;
      has_next: boolean;
    };
  }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/warehouse/suppliers`, {
      query: params,
    });
  },

  createSupplier(
    storeId: number | string,
    payload: {
      name: string;
      contact_person?: string | null;
      phone: string;
      address?: string | null;
      note?: string | null;
    }
  ): Promise<SupplierDto> {
    return apiEnvelope<SupplierDto>(`/api/v1/stores/${storeId}/warehouse/suppliers`, {
      method: 'POST',
      body: payload,
    });
  },

  updateSupplier(
    storeId: number | string,
    supplierId: number,
    payload: Partial<{
      name: string;
      contact_person: string | null;
      phone: string;
      address: string | null;
      note: string | null;
    }>
  ): Promise<SupplierDto> {
    return apiEnvelope<SupplierDto>(
      `/api/v1/stores/${storeId}/warehouse/suppliers/${supplierId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  deleteSupplier(storeId: number | string, supplierId: number): Promise<void> {
    return apiEnvelope<void>(`/api/v1/stores/${storeId}/warehouse/suppliers/${supplierId}`, {
      method: 'DELETE',
    });
  },

  async getWarehouseItemsPage(
    storeId: number | string,
    params?: WarehouseItemsQueryParams
  ): Promise<WarehouseItemsPageDto> {
    const raw = await apiDirect<unknown>('/api/v1/commerce/seller/warehouse-items', {
      query: {
        store_id: storeId,
        ...params,
      },
    });
    return extractWarehouseItemsPage(raw);
  },

  async getLegacyWarehouseItems(
    storeId: number | string,
    params?: Omit<WarehouseItemsQueryParams, 'current_page'>
  ): Promise<LegacyWarehouseItemDto[]> {
    const limit = params?.limit ?? 200;
    const collected: LegacyWarehouseItemDto[] = [];
    let currentPage = 1;

    // `next_page` o‘sib bormasa yoki sahifa bo‘sh bo‘lsa pastda to‘xtaydi.
    while (true) {
      const page = await this.getWarehouseItemsPage(storeId, {
        ...params,
        current_page: currentPage,
        limit,
      });
      if (page.items.length > 0) {
        collected.push(...page.items);
      }
      if (!page.next_page || page.next_page <= currentPage || page.items.length === 0) {
        break;
      }
      currentPage = page.next_page;
    }

    return collected;
  },

  getItemInsights(storeId: number | string, itemId: number | string): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/warehouse/items/${itemId}/insights`);
  },

  getProductsWithoutIngredients(
    storeId: number | string,
    params?: {
      search?: string;
      include_inactive?: boolean;
      page?: number;
      limit?: number;
    }
  ): Promise<ProductsWithoutIngredientsResponseDto> {
    return apiEnvelope<ProductsWithoutIngredientsResponseDto>(
      `/api/v1/stores/${storeId}/warehouse/products-without-ingredients`,
      { query: params }
    );
  },

  autoCreateItems(
    storeId: number | string,
    payload: AutoCreateWarehouseItemsPayload,
    idempotencyKey = generateIdempotencyKey()
  ): Promise<AutoCreateWarehouseItemsResultDto> {
    return apiEnvelope<AutoCreateWarehouseItemsResultDto>(
      `/api/v1/stores/${storeId}/warehouse/auto-items`,
      {
        method: 'POST',
        idempotencyKey,
        body: payload,
      }
    );
  },
};
