import { apiDirect, apiEnvelope } from './apiClient';

export interface VenueTypeDto {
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
    slug?: string;
    name: string;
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

export const storesApi = {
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
};
