import { apiDirect, apiEnvelope, downloadAuthenticatedFile } from './apiClient';

export interface LocalizedTextDto {
  uz?: string;
  ru?: string;
  en?: string;
  [key: string]: string | undefined;
}

export type SaleUnitDto = 'piece' | 'kg' | 'liter';
export type ProductTypeDto = 'normal' | 'set';
export type TemperatureRequirementDto = 'ambient' | 'hot' | 'cold';
export type SizeCategoryDto = 'small' | 'medium' | 'large' | 'bulky';
export type AvailabilityModeDto = 'ready' | 'preorder' | 'unavailable' | 'scheduled';
export type CommissionOverrideTypeDto = 'inherit' | 'percent' | 'fixed';
export type WarehouseUnit = 'dona' | 'piece' | 'kg' | 'liter';

export interface WarehouseItemSpec {
  create: boolean;
  name?: string;
  image_url?: string;
  quantity?: number;
  price?: number | null;
  unit?: WarehouseUnit;
  min_stock?: number;
  existing_item_id?: number;
}

export interface WarehouseItemDefaultsSpec {
  create: boolean;
  quantity?: number;
  price?: number | null;
  unit?: WarehouseUnit;
  min_stock?: number;
}

export interface WarehouseItemLink {
  id: number;
  status: 'created' | 'linked';
  name: string;
  unit: string;
  image_url: string | null;
  barcode: string | null;
  current_quantity: number;
  average_cost: number;
  cost_is_known: boolean | null;
  min_stock: number;
  is_active: boolean;
  quantity_added: number;
  quantity_required: number;
}

export interface AttributeTermDto {
  id: number;
  name: string;
  name_translations?: LocalizedTextDto | null;
  slug: string;
  description?: string | null;
  description_translations?: LocalizedTextDto | null;
  image_url?: string | null;
  parent_id?: number | null;
  term_order?: number;
  is_active?: boolean;
  attribute_id?: number;
}

export interface AttributeDefinitionDto {
  id: number;
  name: string;
  label: string;
  label_translations?: LocalizedTextDto | null;
  description?: string | null;
  description_translations?: LocalizedTextDto | null;
  attribute_type?: string;
  is_required?: boolean;
  is_searchable?: boolean;
  is_filterable?: boolean;
  display_order?: number;
  is_active?: boolean;
  category_ids?: number[];
  scope?: 'product' | 'variation' | 'both' | string;
  terms?: AttributeTermDto[];
}

export interface ProductVariationDto {
  id: number;
  price: number;
  discount?: number;
  sku?: string | null;
  image_url?: string | null;
  weight?: number | null;
  unit?: string | null;
  calories?: number | null;
  dimensions?: string | null;
  is_active?: boolean;
  attribute_terms?: Record<string, AttributeTermDto[]> | number[];
}

export interface SelectionOptionDto {
  id: number;
  group_id: number;
  product_id: number;
  variation_id?: number | null;
  quantity: number;
  extra_price: number;
  display_order: number;
  is_active: boolean;
  product_name?: string | LocalizedTextDto | null;
  image_url?: string | null;
}

export interface SelectionGroupDto {
  id: number;
  product_id?: number;
  name: LocalizedTextDto | string;
  description?: LocalizedTextDto | string | null;
  required: boolean;
  min_selection: number;
  max_selection: number;
  display_order: number;
  is_active: boolean;
  options?: SelectionOptionDto[];
}

export interface ProductRecommendationDto {
  id: number;
  product_id?: number;
  recommended_product_id: number;
  score?: number;
  is_manual?: boolean;
  name?: string | LocalizedTextDto;
  price?: number;
  image_url?: string | null;
}

export interface ProductModerationDetailDto {
  kind: 'product' | string;
  id: number;
  title: string;
  image_url?: string | null;
  status: string;
  rejection_reason?: string | null;
  reviewed_at?: string | null;
  submitted_at?: string | null;
  changes?: Array<{
    field: string;
    label: string;
    before: unknown;
    after: unknown;
  }>;
}

export interface SellerProductDto {
  id: number;
  store_id?: number;
  store?: { id: number; name?: string; slug?: string } | null;
  name: string | LocalizedTextDto;
  description?: string | LocalizedTextDto | null;
  price: number;
  discount?: number;
  final_price?: number;
  product_slug?: string;
  sku?: string | null;
  product_bar_code?: string | null;
  mxikCode?: string | null;
  sale_unit?: SaleUnitDto | string | null;
  quantity_step?: number | null;
  min_quantity?: number | null;
  unit?: string | null;
  weight?: number | null;
  calories?: number | null;
  proteins?: number | null;
  fats?: number | null;
  carbohydrates?: number | null;
  dimensions?: string | null;
  nutrition_info?: Record<string, unknown> | null;
  temperature_requirement?: TemperatureRequirementDto | string | null;
  size_category?: SizeCategoryDto | string | null;
  is_fragile?: boolean;
  requires_drink_holder?: boolean;
  max_delivery_time?: number | null;
  prep_average_time?: number | null;
  commission_override_type?: CommissionOverrideTypeDto | string | null;
  commission_override_value?: number | null;
  is_active: boolean;
  in_stock?: boolean;
  is_available?: boolean;
  current_quantity?: number | null;
  stock_qty?: number | null;
  min_stock?: number | null;
  available_stock?: number | null;
  moderation_status?: string;
  rejection_reason?: string | null;
  moderated_at?: string | null;
  image_url?: string | null;
  image_urls?: string[];
  images?: string[];
  video_url?: string | null;
  category_id?: number | null;
  menu_category_id?: number | null;
  master_product_id?: number | null;
  category_slug?: string | null;
  category?: { id: number; name?: string | LocalizedTextDto; slug?: string } | null;
  category_breadcrumb?: Array<{ id: number; name?: string | LocalizedTextDto; slug?: string }>;
  menu_category?: { id: number; name?: string | LocalizedTextDto } | null;
  orders_count?: number;
  sold_count?: number;
  sales_count?: number;
  rate?: number;
  review_count?: number;
  is_featured?: boolean;
  has_variations?: boolean;
  variations_count?: number;
  product_type?: ProductTypeDto | string | null;
  availability_mode?: AvailabilityModeDto | string | null;
  preorder_lead_time?: number | null;
  available_from?: string | null;
  availability_note?: string | LocalizedTextDto | null;
  ingredients?: Array<{
    id?: number;
    product_id?: number;
    warehouse_item_id?: number;
    name?: string;
    unit?: string;
    remaining?: number;
    min_stock?: number;
    required_per_product?: number;
    quantity_required?: number;
    is_low_stock?: boolean;
  }>;
  warehouse_item?: WarehouseItemLink | null;
  attributes?: Record<string, AttributeTermDto[]> | unknown[];
  variations?: ProductVariationDto[];
  selection_groups?: SelectionGroupDto[];
  [key: string]: unknown;
}

export interface SellerProductListResponseDto {
  items: SellerProductDto[];
  categories?: Array<{
    id: number;
    name: string | LocalizedTextDto;
    slug?: string;
    image_url?: string | null;
    is_has_child?: boolean;
    is_shops?: boolean;
    is_restaurant?: boolean;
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
  raw_name?: LocalizedTextDto | null;
  path_name?: string | null;
  slug?: string;
  parent_id?: number | null;
  is_has_child?: boolean;
  child_count?: number;
  product_count?: number;
  total_product_count?: number;
  is_shops?: boolean;
  is_restaurant?: boolean;
  image_url?: string | null;
  is_active?: boolean;
  [key: string]: unknown;
}

export interface CategoryTreeResponseDto {
  category: CategoryDto;
  ancestors: CategoryDto[];
  children: CategoryDto[];
}

export interface MenuCategoryDto {
  id: number;
  name: LocalizedTextDto | string;
  slug?: string;
  icon_url?: string | null;
  display_order?: number;
  is_active?: boolean;
}

export interface MasterProductDto {
  id: number;
  name: string | LocalizedTextDto;
  raw_name?: LocalizedTextDto | null;
  description?: string | LocalizedTextDto | null;
  raw_description?: LocalizedTextDto | null;
  category_id?: number | null;
  category_name?: string | null;
  menu_category_id?: number | null;
  menu_category_name?: string | null;
  is_shops?: boolean;
  is_restaurant?: boolean;
  mxikCode?: string | null;
  product_bar_code?: string | null;
  brand?: string | null;
  weight?: number | null;
  unit?: string | null;
  calories?: number | null;
  proteins?: number | null;
  fats?: number | null;
  carbohydrates?: number | null;
  dimensions?: string | null;
  temperature_requirement?: string | null;
  size_category?: string | null;
  is_fragile?: boolean;
  requires_drink_holder?: boolean;
  max_delivery_time?: number | null;
  image_url?: string | null;
  image_urls?: string[];
  video_url?: string | null;
  is_active?: boolean;
  price?: number | null;
  suggested_price?: number | null;
  [key: string]: unknown;
}

export const productsApi = {
  // --- Store products list & detail ---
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

  getStoreDetailPage(
    storeSlug: string,
    params?: {
      category_slug?: string;
      menu_category_id?: number;
      q?: string;
      sort_by?: 'most_ordered' | 'price_asc' | 'price_desc';
      skip?: number;
      limit?: number;
    }
  ): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(
      `/api/v1/commerce/seller/stores/${encodeURIComponent(storeSlug)}/detail-page`,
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

  getModerationDetail(
    storeId: number | string,
    productId: number
  ): Promise<ProductModerationDetailDto> {
    return apiEnvelope<ProductModerationDetailDto>(
      `/api/v1/stores/${storeId}/moderation/product/${productId}`
    );
  },

  // --- Create / Edit / Status / Stop-list / Delete ---
  createProduct(formData: FormData): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>('/api/v1/commerce/products', {
      method: 'POST',
      body: formData,
      timeoutMs: 45000,
    });
  },

  updateProduct(productId: number, formData: FormData): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>(`/api/v1/commerce/products/${productId}`, {
      method: 'PUT',
      body: formData,
      timeoutMs: 45000,
    });
  },

  toggleProductStatus(productId: number, isActive: boolean): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(`/api/v1/commerce/products/${productId}/status`, {
      method: 'PATCH',
      body: { is_active: isActive },
    });
  },

  toggleProductStatusAuto(productId: number): Promise<{ id: number; is_active: boolean; success: boolean }> {
    return apiDirect(`/api/v1/commerce/products/${productId}/toggle-status`, {
      method: 'POST',
    });
  },

  toggleProductStock(
    productId: number,
    inStock: boolean,
    notes?: string
  ): Promise<{ success: boolean; product_id: number; product_name?: string; in_stock: boolean; message?: string }> {
    return apiDirect(
      `/api/v1/commerce/seller/products/${productId}/toggle-stock`,
      {
        method: 'PATCH',
        body: { in_stock: inStock, ...(notes ? { notes } : {}) },
      }
    );
  },

  toggleVariationStatus(
    variationId: number,
    isActive: boolean
  ): Promise<{ id: number; is_active: boolean; success: boolean }> {
    return apiDirect(`/api/v1/commerce/seller/variations/${variationId}/status`, {
      method: 'PATCH',
      body: { is_active: isActive },
    });
  },

  deleteProduct(
    productId: number
  ): Promise<{ id?: number; success?: boolean; archived?: boolean; message?: string } | void> {
    return apiDirect(`/api/v1/commerce/seller/products/${productId}`, {
      method: 'DELETE',
    });
  },

  // --- Categories, Menu Categories & Attributes ---
  getCategories(params?: {
    all_flat?: boolean;
    category_slug?: string;
    is_root?: boolean;
    is_shops?: boolean;
    is_restaurant?: boolean;
  }): Promise<CategoryDto[]> {
    return apiDirect<CategoryDto[]>('/api/v1/commerce/categories', { query: params });
  },

  getCategoryTreeNode(categorySlug: string): Promise<CategoryTreeResponseDto> {
    return apiDirect<CategoryTreeResponseDto>('/api/v1/commerce/categories', {
      query: { category_slug: categorySlug },
    });
  },

  getCategoryById(categoryId: number): Promise<CategoryDto> {
    return apiDirect<CategoryDto>(`/api/v1/commerce/categories/${categoryId}`);
  },

  getStoreCategories(storeId: number): Promise<CategoryDto[]> {
    return apiDirect<CategoryDto[]>(`/api/v1/commerce/stores/${storeId}/categories`);
  },

  getMenuCategories(params?: { is_active?: boolean }): Promise<MenuCategoryDto[]> {
    return apiDirect<MenuCategoryDto[]>('/api/v1/commerce/menu-categories', {
      query: { is_active: params?.is_active ?? true },
    });
  },

  getStoreMenuCategories(storeId: number): Promise<MenuCategoryDto[]> {
    return apiDirect<MenuCategoryDto[]>(`/api/v1/commerce/stores/${storeId}/menu-categories`);
  },

  getAttributeDefinitions(params?: {
    name?: string;
    scope?: string;
  }): Promise<AttributeDefinitionDto[]> {
    return apiDirect<AttributeDefinitionDto[]>('/api/v1/commerce/attributes/definitions', {
      query: params,
    });
  },

  createAttributeDefinition(payload: {
    name: string;
    label: LocalizedTextDto | string;
    scope?: 'product' | 'variation' | 'both';
  }): Promise<AttributeDefinitionDto> {
    return apiDirect<AttributeDefinitionDto>('/api/v1/commerce/attributes/definitions', {
      method: 'POST',
      body: payload,
    });
  },

  createAttributeTerm(payload: {
    attribute_id: number;
    name: LocalizedTextDto | string;
  }): Promise<AttributeTermDto> {
    return apiDirect<AttributeTermDto>('/api/v1/commerce/attributes/terms', {
      method: 'POST',
      body: payload,
    });
  },

  // --- Master Catalog ---
  getMasterProducts(params?: {
    search?: string;
    category_id?: number;
    menu_category_id?: number;
    is_shops?: boolean;
    is_restaurant?: boolean;
    brand?: string;
    is_active?: boolean;
    store_id?: string;
    page?: number;
    limit?: number;
  }): Promise<unknown> {
    return apiDirect('/api/v1/commerce/master-products', { query: params });
  },

  getMasterProductByBarcode(barcode: string, storeId: string): Promise<MasterProductDto> {
    return apiDirect<MasterProductDto>(
      `/api/v1/commerce/master-products/barcode/${encodeURIComponent(barcode.trim())}`,
      { query: { store_id: storeId } }
    );
  },

  getMasterProductById(masterId: number): Promise<MasterProductDto> {
    return apiDirect<MasterProductDto>(`/api/v1/commerce/master-products/${masterId}`);
  },

  createFromMaster(payload: {
    master_product_id: number;
    store_id: number;
    price: number;
    discount?: number;
    menu_category_id?: number | null;
    prep_average_time?: number | null;
    in_stock?: boolean;
    is_featured?: boolean;
    mxikCode?: string | null;
    custom_name?: LocalizedTextDto | null;
    custom_description?: LocalizedTextDto | null;
    custom_image_url?: string | null;
    custom_bar_code?: string | null;
    warehouse_item?: WarehouseItemSpec;
  }): Promise<SellerProductDto> {
    return apiDirect<SellerProductDto>('/api/v1/commerce/products/from-master', {
      method: 'POST',
      body: payload,
    });
  },

  bulkCreateFromMaster(payload: {
    store_id: number;
    warehouse_item_defaults?: WarehouseItemDefaultsSpec;
    products: Array<{
      master_product_id: number;
      store_id: number;
      price: number;
      discount?: number;
      menu_category_id?: number | null;
      in_stock?: boolean;
      warehouse_item?: WarehouseItemSpec;
    }>;
  }): Promise<{ items: SellerProductDto[] }> {
    return apiDirect<{ items: SellerProductDto[] }>('/api/v1/commerce/products/from-master/bulk', {
      method: 'POST',
      body: payload,
    });
  },

  // --- CSV Import / Export ---
  uploadCsv(
    storeId: number,
    file: File
  ): Promise<{ success_count?: number; error_count?: number; errors?: string[]; [key: string]: unknown }> {
    const fd = new FormData();
    fd.append('store_id', String(storeId));
    fd.append('file', file);
    return apiDirect('/api/v1/commerce/products/upload-csv', {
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

  // --- Recommendations ("Birga olinadi") ---
  getRecommendations(productId: number, limit = 10): Promise<ProductRecommendationDto[]> {
    return apiDirect<ProductRecommendationDto[]>(
      `/api/v1/commerce/products/${productId}/recommendations`,
      { query: { limit } }
    );
  },

  addRecommendation(
    productId: number,
    payload: { recommended_product_id: number; is_bidirectional?: boolean }
  ): Promise<ProductRecommendationDto> {
    return apiDirect<ProductRecommendationDto>(
      `/api/v1/commerce/products/${productId}/recommendations`,
      { method: 'POST', body: payload }
    );
  },

  bulkAddRecommendations(
    productId: number,
    payload: { recommended_product_ids: number[]; is_bidirectional?: boolean }
  ): Promise<{ created: ProductRecommendationDto[]; skipped: Array<{ recommended_product_id: number; reason: string }> }> {
    return apiDirect(`/api/v1/commerce/products/${productId}/recommendations/bulk`, {
      method: 'POST',
      body: payload,
    });
  },

  deleteRecommendation(productId: number, recommendationId: number): Promise<void> {
    return apiDirect<void>(
      `/api/v1/commerce/products/${productId}/recommendations/${recommendationId}`,
      { method: 'DELETE' }
    );
  },

  // --- SET (Combo) Selection Groups & Options ---
  getSelectionGroups(productId: number): Promise<SelectionGroupDto[]> {
    return apiDirect<SelectionGroupDto[]>(
      `/api/v1/commerce/seller/products/${productId}/selection-groups`
    );
  },

  createSelectionGroup(
    productId: number,
    payload: {
      name: LocalizedTextDto;
      description?: LocalizedTextDto | null;
      required?: boolean;
      min_selection: number;
      max_selection: number;
      display_order?: number;
    }
  ): Promise<SelectionGroupDto> {
    return apiDirect<SelectionGroupDto>(
      `/api/v1/commerce/seller/products/${productId}/selection-groups`,
      {
        method: 'POST',
        body: payload,
      }
    );
  },

  updateSelectionGroup(
    groupId: number,
    payload: Partial<{
      name: LocalizedTextDto;
      description: LocalizedTextDto | null;
      required: boolean;
      min_selection: number;
      max_selection: number;
      display_order: number;
      is_active: boolean;
    }>
  ): Promise<SelectionGroupDto> {
    return apiDirect<SelectionGroupDto>(
      `/api/v1/commerce/seller/selection-groups/${groupId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  deleteSelectionGroup(groupId: number): Promise<void> {
    return apiDirect<void>(`/api/v1/commerce/seller/selection-groups/${groupId}`, {
      method: 'DELETE',
    });
  },

  addSelectionOption(
    groupId: number,
    payload: {
      product_id: number;
      variation_id?: number | null;
      quantity?: number;
      extra_price?: number;
      display_order?: number;
    }
  ): Promise<SelectionOptionDto> {
    return apiDirect<SelectionOptionDto>(
      `/api/v1/commerce/seller/selection-groups/${groupId}/options`,
      {
        method: 'POST',
        body: payload,
      }
    );
  },

  updateSelectionOption(
    optionId: number,
    payload: Partial<{
      quantity: number;
      extra_price: number;
      display_order: number;
      is_active: boolean;
    }>
  ): Promise<SelectionOptionDto> {
    return apiDirect<SelectionOptionDto>(
      `/api/v1/commerce/seller/selection-options/${optionId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  deleteSelectionOption(optionId: number): Promise<void> {
    return apiDirect<void>(`/api/v1/commerce/seller/selection-options/${optionId}`, {
      method: 'DELETE',
    });
  },
};
