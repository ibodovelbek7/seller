import { apiDirect, downloadAuthenticatedFile } from './apiClient';

export interface LocalizedTextDto {
  uz?: string;
  ru?: string;
  en?: string;
  [key: string]: string | undefined;
}

export interface SellerProductDto {
  id: number;
  store_id?: number;
  name: string | LocalizedTextDto;
  description?: string | LocalizedTextDto | null;
  price: number;
  discount?: number;
  product_slug?: string;
  sku?: string | null;
  product_bar_code?: string | null;
  sale_unit?: string | null;
  unit?: string | null;
  weight?: number | null;
  prep_average_time?: number | null;
  is_active: boolean;
  in_stock?: boolean;
  stock_qty?: number | null;
  min_stock?: number | null;
  available_stock?: number | null;
  moderation_status?: string;
  rejection_reason?: string | null;
  image_url?: string | null;
  images?: string[];
  category_id?: number | null;
  menu_category_id?: number | null;
  category?: { id: number; name?: string | LocalizedTextDto; slug?: string } | null;
  menu_category?: { id: number; name?: string | LocalizedTextDto } | null;
  orders_count?: number;
  sold_count?: number;
  availability_mode?: string;
  ingredients?: Array<{
    id?: number;
    warehouse_item_id?: number;
    name?: string;
    unit?: string;
    remaining?: number;
    min_stock?: number;
    required_per_product?: number;
    quantity_required?: number;
    is_low_stock?: boolean;
  }>;
  attributes?: unknown[];
  variations?: unknown[];
  [key: string]: unknown;
}

export interface SellerProductListResponseDto {
  items: SellerProductDto[];
  categories?: Array<{
    id: number;
    name: string | LocalizedTextDto;
    slug?: string;
  }>;
  total: number;
  skip: number;
  limit: number;
}

export interface ProductAnalyticsIngredientDto {
  id: number;
  name: string;
  unit: string;
  remaining: number;
  min_stock: number;
  required_per_product: number;
  is_low_stock: boolean;
}

export interface ProductAnalyticsItemDto {
  product_id: number;
  store_id: number;
  store_name: string;
  name: string;
  image_url: string | null;
  quantity_sold: number;
  revenue: number;
  remaining_quantity: number | null;
  is_low_stock: boolean;
  ingredients?: ProductAnalyticsIngredientDto[];
}

export interface ProductAnalyticsWarehouseItemDto {
  id: number;
  store_id: number;
  store_name: string;
  name: string;
  unit: string;
  remaining: number;
  min_stock: number;
  is_low_stock: boolean;
}

export interface ProductAnalyticsResponseDto {
  period_start?: string;
  period_end?: string;
  stores?: Array<{ id: number; name: string }>;
  top_products?: ProductAnalyticsItemDto[];
  stock_products?: ProductAnalyticsItemDto[];
  warehouse_items?: ProductAnalyticsWarehouseItemDto[];
  tracked_product_count?: number;
  low_stock_product_count?: number;
  low_stock_warehouse_count?: number;
  [key: string]: unknown;
}

export interface CategoryDto {
  id: number;
  name: string | LocalizedTextDto;
  slug?: string;
  parent_id?: number | null;
  is_active?: boolean;
  [key: string]: unknown;
}

export const productsApi = {
  getStoreProducts(
    storeSlug: string,
    params?: {
      q?: string;
      category_slug?: string;
      skip?: number;
      limit?: number;
    }
  ): Promise<SellerProductListResponseDto> {
    return apiDirect<SellerProductListResponseDto>(
      `/api/v1/commerce/seller/stores/${encodeURIComponent(storeSlug)}/products`,
      { query: params }
    );
  },

  getProductDetail(productId: number): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>(`/api/v1/commerce/seller/products/${productId}`);
  },

  getProductAnalytics(storeId?: number): Promise<ProductAnalyticsResponseDto> {
    return apiDirect<ProductAnalyticsResponseDto>('/api/v1/commerce/seller/product-analytics', {
      query: storeId ? { store_id: storeId } : undefined,
    });
  },

  createProduct(formData: FormData): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>('/api/v1/commerce/products', {
      method: 'POST',
      body: formData,
      timeoutMs: 30000,
    });
  },

  updateProduct(productId: number, formData: FormData): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>(`/api/v1/commerce/products/${productId}`, {
      method: 'PUT',
      body: formData,
      timeoutMs: 30000,
    });
  },

  toggleProductStatus(productId: number, isActive: boolean): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(`/api/v1/commerce/products/${productId}/status`, {
      method: 'PATCH',
      body: { is_active: isActive },
    });
  },

  toggleProductStock(
    productId: number,
    inStock: boolean,
    notes?: string
  ): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(
      `/api/v1/commerce/seller/products/${productId}/toggle-stock`,
      {
        method: 'PATCH',
        body: { in_stock: inStock, ...(notes ? { notes } : {}) },
      }
    );
  },

  deleteProduct(productId: number): Promise<void> {
    return apiDirect<void>(`/api/v1/commerce/seller/products/${productId}`, {
      method: 'DELETE',
    });
  },

  getCategories(params?: { all_flat?: boolean; is_root?: boolean }): Promise<CategoryDto[]> {
    return apiDirect<CategoryDto[]>('/api/v1/commerce/categories', { query: params });
  },

  getStoreCategories(storeId: number): Promise<CategoryDto[]> {
    return apiDirect<CategoryDto[]>(`/api/v1/commerce/stores/${storeId}/categories`);
  },

  getStoreMenuCategories(storeId: number): Promise<CategoryDto[]> {
    return apiDirect<CategoryDto[]>(`/api/v1/commerce/stores/${storeId}/menu-categories`);
  },

  getMasterProducts(params?: { q?: string; skip?: number; limit?: number }): Promise<unknown> {
    return apiDirect('/api/v1/commerce/master-products', { query: params });
  },

  createFromMaster(payload: {
    master_product_id: number;
    store_id: number;
    price: number;
    discount?: number;
    menu_category_id?: number | null;
    in_stock?: boolean;
  }): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>('/api/v1/commerce/products/from-master', {
      method: 'POST',
      body: payload,
    });
  },

  uploadCsv(storeId: number, file: File): Promise<Record<string, unknown>> {
    const fd = new FormData();
    fd.append('store_id', String(storeId));
    fd.append('file', file);
    return apiDirect<Record<string, unknown>>('/api/v1/commerce/products/upload-csv', {
      method: 'POST',
      body: fd,
      timeoutMs: 45000,
    });
  },

  downloadCsv(storeId: number): Promise<void> {
    return downloadAuthenticatedFile(
      '/api/v1/commerce/products/download-csv',
      `products-store-${storeId}.csv`,
      { store_id: storeId }
    );
  },

  getAttributeDefinitions(categoryId: number): Promise<unknown[]> {
    return apiDirect<unknown[]>(`/api/v1/commerce/categories/${categoryId}/attributes`);
  },

  getSelectionGroups(productId: number): Promise<unknown[]> {
    return apiDirect<unknown[]>(`/api/v1/commerce/products/${productId}/selection-groups`);
  },

  createSelectionGroup(
    productId: number,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return apiDirect(`/api/v1/commerce/products/${productId}/selection-groups`, {
      method: 'POST',
      body: payload,
    });
  },

  updateSelectionGroup(
    productId: number,
    groupId: number,
    payload: Record<string, unknown>
  ): Promise<Record<string, unknown>> {
    return apiDirect(`/api/v1/commerce/products/${productId}/selection-groups/${groupId}`, {
      method: 'PUT',
      body: payload,
    });
  },

  deleteSelectionGroup(productId: number, groupId: number): Promise<void> {
    return apiDirect<void>(`/api/v1/commerce/products/${productId}/selection-groups/${groupId}`, {
      method: 'DELETE',
    });
  },
};
