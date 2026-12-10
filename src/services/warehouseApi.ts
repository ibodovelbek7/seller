import { apiDirect, apiEnvelope, generateIdempotencyKey } from './apiClient';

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
  name: string;
  unit?: string;
  current_quantity: number;
  min_stock?: number;
  average_cost?: number;
  [key: string]: unknown;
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
    }
  ): Promise<WarehouseOverviewDto> {
    return apiEnvelope<WarehouseOverviewDto>(`/api/v1/stores/${storeId}/warehouse/overview`, {
      query: params,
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

  getLegacyWarehouseItems(storeId: number): Promise<LegacyWarehouseItemDto[]> {
    return apiDirect<LegacyWarehouseItemDto[]>('/api/v1/commerce/seller/warehouse-items', {
      query: { store_id: storeId },
    });
  },

  getItemInsights(storeId: number | string, itemId: number | string): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/warehouse/items/${itemId}/insights`);
  },
};
