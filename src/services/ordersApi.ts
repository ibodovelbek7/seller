import { apiDirect, apiEnvelope } from './apiClient';
import { cancelReasonPayload } from '../utils/cancelReason';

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
  courier_not_found?: boolean;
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

export type OrderPayoutState =
  | 'not_due'
  | 'awaiting_payout'
  | 'partially_paid'
  | 'paid'
  | 'cancelled'
  | 'refunded'
  | 'nothing_due'
  | 'not_recorded';

export interface CommerceOrderDetailDto {
  id: number;
  order_number: string;
  store?: { id: number; name: string } | null;
  status: OrderDetailStatus;
  order_type?: 'delivery' | 'pickup' | string;
  payment?: { method?: string | null; status?: string | null };
  subtotal: number;
  delivering_fee: number;
  service_fee?: number;
  discount_amount?: number;
  total_amount: number;
  recipient_name?: string | null;
  recipient_phone?: string | null;
  shipping_address?: string | null;
  order_note?: string | null;
  /** Mijozning kuryer uchun ko‘rsatmasi: qavat, kirish, mo‘ljal. */
  delivery_instructions?: string | null;
  trip_id?: number | null;
  trip_status?: string | null;
  /** Do‘konga tegishli hisob: platforma to‘lovlari ham shu summadan yoziladi. */
  store_settlement?: {
    goods_amount: number;
    platform_fee: number;
    discount_amount: number;
    net_amount: number;
    /** Buyurtma paytida ushlangan haqning mahsulotlar summasidagi ulushi. */
    platform_fee_percent?: number | null;
    state?: OrderPayoutState;
    is_recorded?: boolean;
    paid_amount?: number;
    pending_amount?: number;
    settlement_id?: number | null;
  } | null;
  delivery?: {
    status?: string | null;
    driver?: {
      name?: string | null;
      phone?: string | null;
      car_model?: string | null;
      car_color?: string | null;
      car_number?: string | null;
    } | null;
  } | null;
  created_at: string;
  items: Array<{
    id?: number;
    product_id?: number | null;
    item_name?: string;
    product_name?: string;
    /** Kasr bo‘lishi mumkin: 1.1 kg. */
    quantity: number;
    sale_unit?: string;
    price_snapshot: number;
    total_item_amount: number;
    item_image_url?: string | null;
    comment?: string | null;
    /** To‘plam tarkibi: mijoz tanlagan mahsulotlar. */
    selections?: Array<{
      group_name?: string | null;
      product_name?: string | null;
      variation_name?: string | null;
      quantity?: number | null;
    }>;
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
  getOrderDetail(orderId: number, signal?: AbortSignal): Promise<CommerceOrderDetailDto> {
    return apiDirect<CommerceOrderDetailDto>(`/api/v1/commerce/orders/${orderId}`, { signal });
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
        ...(status === 'cancelled' ? cancelReasonPayload(canceledReason) : {}),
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
