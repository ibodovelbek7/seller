import { apiDirect, apiEnvelope } from './apiClient';

export type StoreKind = 'restaurant' | 'grocery' | 'pharmacy' | 'shop';

export interface StoreRegion {
  id: number;
  name: string;
  type: string;
  parent_id: number | null;
}

export interface VenueTypeDto {
  store_type?: StoreKind;
  store_types?: StoreKind[];
  id: number;
  name: string;
  slug: string;
  icon_url: string | null;
  count?: number;
}

export interface StoreListItemDto {
  id: number;
  slug?: string;
  name: string;
  cover_image_url: string | null;
  rating: number;
  reviews_count: number;
  is_open: boolean;
  working_hours_display: string;
  is_24_7: boolean;
  address: {
    full_address: string | null;
    district: string | null;
    latitude: number | null;
    longitude: number | null;
  };
  today_stats: {
    gross_revenue: number;
    currency: string;
    orders_count: number;
    active_products_count: number;
    low_stock_count: number;
  };
  venue_type: VenueTypeDto | null;
  venue_types: VenueTypeDto[];
}

export interface SellerStoresListResponseDto {
  summary: {
    total_stores_count: number;
    active_stores_count: number;
    notice_banner: {
      title: string;
      description: string;
    };
  };
  filter_options: {
    sort_options: Array<{ key: string; label: string }>;
    venue_types: VenueTypeDto[];
  };
  stores: StoreListItemDto[];
  pagination: {
    current_page: number;
    per_page: number;
    total_items: number;
    total_pages: number;
    has_next_page: boolean;
  };
}

export interface StoreDetailDto {
  store: {
    id: number;
    uuid: string | null;
    slug?: string | null;
    name: string;
    description?: string | null;
    store_type?: StoreKind | null;
    category: string | null;
    venue_type: VenueTypeDto | null;
    venue_types: VenueTypeDto[];
    address: string | null;
    location: { latitude: number | null; longitude: number | null } | null;
    phone: string | null;
    logo_url: string | null;
    gallery: Array<{ id: number; url: string; is_main: boolean }>;
    is_open: boolean;
    manual_is_open: boolean | null;
    working_hours_today: string;
    rating: number;
    reviews_count: number;
  };
  summary: {
    period: 'today' | 'week' | 'month';
    period_start: string;
    period_end: string;
    today_revenue: number;
    currency: string;
    new_orders_count: number;
    low_stock_count: number;
    active_debt_total: number;
    today_expenses_total: number;
  };
  badges: {
    orders_pending: number;
    warehouse_alerts: number;
    staff_count: number;
  };
}

export interface StoreReviewsResponseDto {
  summary: {
    average_rating: number;
    total_reviews: number;
    unreplied_count: number;
    distribution: Record<string, number>;
  };
  items: Array<{
    id: number;
    order_id: number | null;
    order_number: string | null;
    customer: {
      id: number;
      full_name: string;
      avatar_url: string | null;
    };
    rating: number;
    comment: string | null;
    images: string[];
    reply: {
      id: number;
      text: string;
      replied_by: string;
      replied_at: string;
    } | null;
    created_at: string;
  }>;
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface WorkingHourDto {
  id?: number;
  day_of_week: number;
  opening_time: string;
  closing_time: string;
  is_closed: boolean;
}

export interface StoreQrDto {
  store_id: number;
  store_name: string;
  store_slug: string;
  primary_link: string;
  deep_link?: string | null;
  telegram_link?: string | null;
  web_link?: string | null;
  qr_code_base64?: string | null;
}

export interface StoreMediaDto {
  id: number;
  media_type: string;
  url: string;
  is_logo: boolean;
  display_order: number;
  moderation_status: 'pending' | 'approved' | 'rejected';
  rejection_reason: string | null;
}

export interface StoreMediaGroupDto {
  /** The logo in use, or the waiting one when nothing is accepted yet. */
  logo: StoreMediaDto | null;
  /** A newer upload that is not accepted yet (pending or rejected). */
  pending_logo?: StoreMediaDto | null;
  logo_url: string | null;
  gallery: StoreMediaDto[];
}

/** Only the sent fields change; an empty text clears the field. */
export interface StoreUpdateFields {
  name?: string;
  description?: string;
  address?: string;
  phone?: string;
  venueTypeIds?: number[];
}

export const storesApi = {
  getServiceRegions() {
    return apiDirect<StoreRegion[]>('/api/v1/customer/regions', { skipAuth: true });
  },

  createStore(kind: StoreKind, body: FormData) {
    return apiDirect<{ id: number; name: string; is_verified: boolean }>(
      `/api/v1/commerce/stores/${kind}`,
      { method: 'POST', body, timeoutMs: 60000 }
    );
  },

  getStoresList(params?: {
    search?: string;
    sort_by?: 'all' | 'revenue_desc' | 'rating_desc' | 'orders_desc';
    venue_type_id?: number;
    status?: 'all' | 'OPEN' | 'CLOSED' | 'MAINTENANCE';
    has_low_stock?: boolean;
    page?: number;
    limit?: number;
  }): Promise<SellerStoresListResponseDto> {
    return apiEnvelope<SellerStoresListResponseDto>('/api/v1/seller/stores/list', {
      query: params,
    });
  },

  getLegacyStores(): Promise<Array<{ id: number; slug?: string; name?: string; [key: string]: unknown }>> {
    return apiDirect<Array<{ id: number; slug?: string; name?: string; [key: string]: unknown }>>('/api/v1/seller/stores');
  },

  getStoreDetail(storeId: number | string, period: 'today' | 'week' | 'month' = 'today'): Promise<StoreDetailDto> {
    return apiEnvelope<StoreDetailDto>(`/api/v1/stores/${storeId}/detail`, {
      query: { period },
    });
  },

  updateStore(slug: string, fields: StoreUpdateFields) {
    const { venueTypeIds, ...texts } = fields;
    const body = new FormData();
    for (const [key, value] of Object.entries(texts)) {
      if (value !== undefined) body.set(key, value);
    }
    if (venueTypeIds) body.set('venue_type_ids', venueTypeIds.join(','));
    return apiDirect<{ id: number; name: string }>(
      `/api/v1/commerce/stores/${encodeURIComponent(slug)}`,
      { method: 'PUT', body }
    );
  },

  updateStoreLocation(slug: string, latitude: number, longitude: number) {
    const body = new FormData();
    body.set('latitude', String(latitude));
    body.set('longitude', String(longitude));
    return apiDirect<{ latitude: number | null; longitude: number | null }>(
      `/api/v1/commerce/stores/${encodeURIComponent(slug)}`,
      { method: 'PUT', body }
    );
  },

  updateStoreStatus(
    storeId: number | string,
    isOpen: boolean | null
  ): Promise<{ id: number; is_open: boolean; manual_is_open: boolean | null }> {
    return apiEnvelope<{ id: number; is_open: boolean; manual_is_open: boolean | null }>(
      `/api/v1/stores/${storeId}/status`,
      {
        method: 'PATCH',
        body: { is_open: isOpen },
      }
    );
  },

  getStoreReviews(
    storeId: number | string,
    params?: {
      rating?: 'all' | '5' | '4' | '3' | '2' | '1';
      has_reply?: 'all' | 'replied' | 'unreplied';
      sort?: 'newest' | 'oldest' | 'highest_rating' | 'lowest_rating';
      page?: number;
      limit?: number;
    }
  ): Promise<StoreReviewsResponseDto> {
    return apiEnvelope<StoreReviewsResponseDto>(`/api/v1/stores/${storeId}/reviews`, {
      query: params,
    });
  },

  replyToReview(
    storeId: number | string,
    reviewId: number,
    text: string
  ): Promise<{
    id: number;
    review_id: number;
    text: string;
    replied_by: string;
    replied_at: string;
  }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/reviews/${reviewId}/reply`, {
      method: 'POST',
      body: { text: text.trim() },
    });
  },

  getMyStores(): Promise<Array<{ id: number; slug?: string; name?: string; [key: string]: unknown }>> {
    return apiDirect('/api/v1/commerce/stores/my');
  },

  getStoreDetailBySlug(slug: string): Promise<Record<string, unknown>> {
    return apiDirect(`/api/v1/commerce/stores/detail/${encodeURIComponent(slug)}`);
  },

  getWorkingHours(storeId: number | string): Promise<WorkingHourDto[]> {
    return apiDirect<WorkingHourDto[]>(`/api/v1/commerce/stores/${storeId}/working-hours`);
  },

  updateWorkingHours(
    storeId: number | string,
    hours: WorkingHourDto[]
  ): Promise<WorkingHourDto[]> {
    return apiDirect<WorkingHourDto[]>(`/api/v1/commerce/stores/${storeId}/working-hours`, {
      method: 'PUT',
      body: hours,
    });
  },

  getStoreQr(storeId: number | string, format: 'json' | 'png' = 'json'): Promise<StoreQrDto> {
    return apiDirect<StoreQrDto>(`/api/v1/commerce/stores/${storeId}/qr`, {
      query: format === 'png' ? { format: 'png' } : undefined,
    });
  },

  uploadStoreLogo(storeId: number | string, file: File): Promise<StoreMediaDto> {
    const body = new FormData();
    body.set('image', file);
    return apiDirect<StoreMediaDto>(`/api/v1/commerce/stores/${storeId}/logo`, {
      method: 'POST',
      body,
      timeoutMs: 60000,
    });
  },

  getStoreMedia(storeId: number | string): Promise<StoreMediaGroupDto> {
    return apiDirect<StoreMediaGroupDto>(`/api/v1/commerce/stores/${storeId}/media`, {
      query: { include_unapproved: true },
    });
  },

  uploadGalleryImage(storeId: number | string, file: File): Promise<StoreMediaDto> {
    const body = new FormData();
    body.set('image', file);
    body.set('media_type', 'image');
    return apiDirect<StoreMediaDto>(`/api/v1/commerce/stores/${storeId}/gallery`, {
      method: 'POST',
      body,
      timeoutMs: 60000,
    });
  },

  /** Deletes a gallery picture or a logo. */
  deleteStoreMedia(storeId: number | string, mediaId: number | string) {
    return apiDirect<{ detail: string }>(
      `/api/v1/commerce/stores/${storeId}/gallery/${mediaId}`,
      { method: 'DELETE' }
    );
  },

  reorderGallery(storeId: number | string, mediaIds: number[]) {
    return apiDirect<{ status: string }>(`/api/v1/commerce/stores/${storeId}/gallery/reorder`, {
      method: 'PUT',
      body: { media_ids: mediaIds },
    });
  },

  getVenueTypes(params?: { skip?: number; limit?: number }): Promise<VenueTypeDto[]> {
    return apiDirect<VenueTypeDto[]>('/api/v1/commerce/venue-types', {
      skipAuth: true,
      query: params,
    });
  },

  getModerationDetail(
    storeId: number | string,
    kind: string,
    itemId: number | string
  ): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/moderation/${encodeURIComponent(kind)}/${itemId}`);
  },
};
