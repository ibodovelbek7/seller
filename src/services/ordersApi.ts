import { apiDirect, apiEnvelope } from './apiClient';

export type OrderListStatus =
  | 'NEW'
  | 'PREPARING'
  | 'READY_FOR_PICKUP'
  | 'DELIVERING'
  | 'DELIVERED'
  | 'CANCELLED';

export type OrderDetailStatus =
  | 'new'
  | 'preparing'
  | 'ready'
  | 'delivering'
  | 'delivered'
  | 'cancelled';

export interface SellerOrderActionDto {
  type: 'ACCEPT' | 'REJECT' | 'MARK_READY' | 'HANDOVER_COURIER' | 'MARK_DELIVERED' | string;
  label: string;
  action_url: string;
  method: 'PATCH' | 'POST' | 'PUT';
  payload: Record<string, unknown>;
}

export interface SellerOrderListItemDto {
  id: number;
  order_number: string;
  status: OrderListStatus;
  status_label: string;
  created_at: string;
  time_ago: string;
  is_urgent_audio_alert: boolean;
  store: { id: number; name: string };
  customer: {
    id: number | null;
    name: string | null;
    phone_masked: string | null;
    delivery_type: 'DELIVERY' | 'PICKUP';
    delivery_label: string;
    badge_tag: string | null;
  };
  items_summary: string;
  total_items_count: number;
  customer_note: string | null;
  total_amount: number;
  currency: string;
  payment: {
    provider: string;
    status: string;
    display_text: string;
  };
  available_actions: SellerOrderActionDto[];
  preparation_timer: string | null;
  courier: {
    service: string;
    name: string | null;
    eta: string | null;
  } | null;
  cancellation_reason: string | null;
  refund_status: string | null;
}

export interface SellerOrdersListResponseDto {
  summary_badges: {
    total_count: number;
    new_count: number;
    preparing_count: number;
    ready_count: number;
    delivering_count: number;
    delivered_count: number;
    cancelled_count: number;
  };
  orders: SellerOrderListItemDto[];
  pagination: {
    current_page: number;
    per_page: number;
    total_items: number;
    total_pages: number;
    has_next_page: boolean;
  };
}

export interface CommerceOrderDetailDto {
  id: number;
  order_number: string;
  store_id: number;
  store_name?: string | null;
  store_phone?: string | null;
  status: OrderDetailStatus;
  order_type?: 'delivery' | 'pickup' | string;
  payment_method?: string;
  payment_status?: string;
  subtotal?: number;
  delivery_fee?: number;
  service_fee?: number;
  discount?: number;
  discount_amount?: number;
  total: number;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  customer_name?: string | null;
  customer_phone?: string | null;
  delivery_address?: string | null;
  order_note?: string | null;
  canceled_reason?: string | null;
  trip_id?: number | null;
  courier?: {
    name?: string | null;
    phone?: string | null;
    service?: string | null;
  } | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  created_at: string;
  delivered_at?: string | null;
  items: Array<{
    id?: number;
    product_id?: number;
    product_name?: string;
    name?: string | Record<string, string>;
    quantity: number;
    price: number;
    total?: number;
    image_url?: string | null;
    selected_options?: Array<{ name?: string; price?: number }>;
  }>;
  [key: string]: unknown;
}

export const ordersApi = {
  getOrdersList(params?: {
    store_id?: number;
    status?: OrderListStatus;
    search?: string;
    start_date?: string;
    end_date?: string;
    page?: number;
    limit?: number;
  }): Promise<SellerOrdersListResponseDto> {
    return apiEnvelope<SellerOrdersListResponseDto>('/api/v1/seller/orders/list', {
      query: params,
    });
  },

  /**
   * Envelopesiz legacy MyOrderDetailResponse qaytaradi.
   */
  getOrderDetail(orderId: number): Promise<CommerceOrderDetailDto> {
    return apiDirect<CommerceOrderDetailDto>(`/api/v1/commerce/orders/${orderId}`);
  },

  updateOrderStatus(
    orderId: number,
    status: OrderDetailStatus,
    canceledReason?: string
  ): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(`/api/v1/commerce/seller/orders/${orderId}/status`, {
      method: 'PATCH',
      body: {
        status,
        ...(canceledReason ? { canceled_reason: canceledReason } : {}),
      },
    });
  },

  retryOrderDelivery(orderId: number): Promise<Record<string, unknown>> {
    return apiDirect<Record<string, unknown>>(
      `/api/v1/commerce/seller/orders/${orderId}/retry-delivery`,
      { method: 'POST' }
    );
  },

  createManualOrder(payload: Record<string, unknown>): Promise<CommerceOrderDetailDto> {
    return apiDirect<CommerceOrderDetailDto>('/api/v1/commerce/seller/orders/manual', {
      method: 'POST',
      body: payload,
    });
  },
};
