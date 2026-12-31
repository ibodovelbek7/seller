import type { SmsRecipientRole } from '../types';
import { apiDirect, apiEnvelope } from './apiClient';

export interface DashboardSummaryDto {
  merchant: {
    id: number;
    full_name: string | null;
    avatar_url: string | null;
    unread_notifications_count: number;
  };
  active_store: {
    id: number;
    name: string;
    status: 'OPEN' | 'CLOSED' | 'PAUSED';
    is_online_accepting: boolean;
  };
  financial_metrics: {
    period: 'TODAY' | string;
    gross_revenue: number;
    orders_count: number;
    average_ticket: number;
    revenue_growth_pct: number | null;
    is_growth_positive: boolean;
  };
  active_orders_summary: {
    new_orders_count: number;
    preparing_count: number;
    ready_for_pickup: number;
    on_delivery_count: number;
  };
  critical_alerts: Array<{
    id: string;
    type: 'LOW_STOCK' | 'PENDING_ORDERS' | string;
    title: string;
    message: string;
    action_url: string;
    severity: 'WARNING' | 'URGENT' | string;
  }>;
  pos_shift_status: {
    is_shift_open: boolean;
    shift_id: number | null;
    cashier_name: string | null;
    cash_in_drawer: number | null;
    opened_at: string | null;
  };
  recent_orders: Array<{
    id: number;
    order_number: string;
    customer_name: string | null;
    items_count: number;
    total_amount: number;
    payment_type: string;
    status: string;
    created_at: string;
  }>;
}

export interface SellerProfileDataDto {
  user: {
    id: number;
    first_name: string | null;
    last_name: string | null;
    full_name: string;
    phone: string;
    email: string | null;
    avatar_url: string | null;
    role: string;
    role_label: string;
    registered_at: string | null;
    last_login_at: string | null;
    is_phone_verified: boolean;
    is_email_verified: boolean;
  };
  business_summary: {
    legal_entity_name: string | null;
    inn_tin: string | null;
    total_stores_count: number;
    active_stores_count: number;
    total_employees_count: number;
    primary_store_id: number | null;
  };
  security: {
    has_pin_code: boolean;
    biometric_enabled: boolean;
    two_factor_auth: boolean;
    password_last_changed: string | null;
  };
  preferences: {
    language: 'uz' | 'ru' | 'en';
    theme: 'LIGHT' | 'DARK' | 'SYSTEM';
    currency: 'UZS' | string;
    sound_alerts_enabled: boolean;
  };
  app_meta: {
    current_app_version: string | null;
    latest_version: string | null;
    is_update_required: boolean;
  };
}

export interface SellerNotificationItemDto {
  id: number;
  store_id: number | null;
  type: string;
  category: 'NEW_ORDERS' | 'INVENTORY' | 'REVIEWS' | 'FINANCE' | 'STAFF' | 'SYSTEM' | string;
  title: string;
  description: string;
  rating: number | null;
  is_read: boolean;
  created_at: string;
  time_ago: string;
  badge_color: string | null;
  tag_label: string | null;
  extra_info: string | null;
  banner_badge: string | null;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  sound_enabled?: boolean;
  primary_action: {
    label: string;
    action_type: 'NAVIGATE' | 'OPEN_URL' | 'OPEN_MODAL' | string;
    route: string | null;
    url: string | null;
  } | null;
}

export interface SellerNotificationsResponseDto {
  summary: {
    unread_count: number;
    categories_count: Record<string, number>;
  };
  notifications_grouped: Array<{
    group_title: string;
    group_subtitle: string;
    items: SellerNotificationItemDto[];
  }>;
  pagination: {
    current_page: number;
    per_page: number;
    total_items: number;
    total_pages: number;
    has_next_page: boolean;
  };
}

export interface NotificationPreferencesDto {
  store_id: number | null;
  preferences: {
    push_enabled: boolean;
    sound_enabled: boolean;
    telegram_enabled: boolean;
    category_channels: Record<
      string,
      {
        push_enabled: boolean;
        sound_enabled: boolean;
        telegram_enabled: boolean;
      }
    >;
    muted_types: string[];
  };
}

export interface SellerSmsLogsResponseDto {
  period_start: string;
  period_end: string;
  summary: {
    total: number;
    sent: number;
    failed: number;
    seller_new_order: number;
    worker_new_order: number;
    debt: number;
    other: number;
  };
  stores: Array<{ id: number; name: string }>;
  items: Array<{
    id: number;
    store_id: number;
    store_name: string | null;
    phone_number: string;
    recipient_role: string | null;
    sms_category: string;
    sms_type: string;
    message_text: string | null;
    send_status: string;
    send_fail_reason: string | null;
    order_id: number | null;
    created_at: string;
  }>;
  total: number;
  skip: number;
  limit: number;
}

export interface SmsRecipientsResponseDto {
  items: Array<{
    phone_number: string;
    role: SmsRecipientRole;
    total: number;
    sent: number;
    last_at: string;
    kinds: Array<{ sms_category: string; sms_type: string; count: number }>;
  }>;
  summary: { recipients: number; messages: number };
  pagination: { current_page: number; total_pages: number; total_items: number; has_next: boolean };
}

export interface TelegramStatusDto {
  connected?: boolean;
  is_linked?: boolean;
  linked?: boolean;
  telegram_username?: string | null;
  username?: string | null;
  telegram_chat_id?: string | number | null;
  linked_at?: string | null;
  connected_at?: string | null;
  bot_username?: string | null;
  bot_url?: string | null;
  [key: string]: unknown;
}

export interface TelegramLinkCodeDto {
  code?: string;
  link_code?: string;
  verification_code?: string;
  deep_link?: string | null;
  bot_url?: string | null;
  bot_username?: string | null;
  expires_in?: number | null;
  expires_in_seconds?: number | null;
  [key: string]: unknown;
}

export interface SellerStatisticsDto {
  total_revenue?: number;
  today_revenue?: number;
  total_orders?: number;
  today_orders?: number;
  active_products?: number;
  total_products?: number;
  average_rating?: number;
  [key: string]: unknown;
}

export const profileNotificationsApi = {
  getDashboardSummary(storeId: number): Promise<DashboardSummaryDto> {
    return apiEnvelope<DashboardSummaryDto>('/api/v1/seller/dashboard/summary', {
      query: { store_id: storeId },
    });
  },

  getProfile(): Promise<SellerProfileDataDto> {
    return apiEnvelope<SellerProfileDataDto>('/api/v1/seller/profile');
  },

  updateProfile(payload: Record<string, unknown>): Promise<SellerProfileDataDto> {
    return apiEnvelope<SellerProfileDataDto>('/api/v1/seller/profile', {
      method: 'PATCH',
      body: payload,
    });
  },

  async uploadAvatar(file: File): Promise<SellerProfileDataDto> {
    const fd = new FormData();
    fd.append('avatar_file', file);
    await apiDirect('/api/v1/seller/update/profile', {
      method: 'PUT',
      body: fd,
      timeoutMs: 30000,
    });
    return this.getProfile();
  },

  setPin(pin: string, currentPassword: string): Promise<{ has_pin_code: boolean }> {
    return apiEnvelope<{ has_pin_code: boolean }>('/api/v1/seller/profile/pin', {
      method: 'PUT',
      body: { pin, current_password: currentPassword },
    });
  },

  verifyPin(pin: string): Promise<{ verified: boolean }> {
    return apiEnvelope<{ verified: boolean }>('/api/v1/seller/profile/pin/verify', {
      method: 'POST',
      body: { pin },
    });
  },

  deletePin(currentPassword: string): Promise<{ has_pin_code: boolean }> {
    return apiEnvelope<{ has_pin_code: boolean }>('/api/v1/seller/profile/pin', {
      method: 'DELETE',
      body: { current_password: currentPassword },
    });
  },

  getNotifications(params?: {
    category?: 'ALL' | 'NEW_ORDERS' | 'INVENTORY' | 'REVIEWS' | 'FINANCE' | 'STAFF' | 'SYSTEM';
    is_read?: boolean;
    store_id?: number;
    page?: number;
    limit?: number;
  }): Promise<SellerNotificationsResponseDto> {
    return apiEnvelope<SellerNotificationsResponseDto>('/api/v1/seller/notifications', {
      query: params,
    });
  },

  markNotificationRead(notificationId: number): Promise<{
    id: number;
    is_read: boolean;
    marked_count: number;
    unread_count: number;
  }> {
    return apiEnvelope(`/api/v1/seller/notifications/${notificationId}/read`, {
      method: 'PATCH',
    });
  },

  markAllNotificationsRead(storeId?: number): Promise<{
    id: null;
    is_read: boolean;
    marked_count: number;
    unread_count: number;
  }> {
    return apiEnvelope('/api/v1/seller/notifications/mark-all-read', {
      method: 'POST',
      query: storeId ? { store_id: storeId } : undefined,
    });
  },

  getNotificationPreferences(storeId?: number): Promise<NotificationPreferencesDto> {
    return apiEnvelope<NotificationPreferencesDto>('/api/v1/seller/notification-preferences', {
      query: storeId ? { store_id: storeId } : undefined,
    });
  },

  updateNotificationPreferences(
    payload: NotificationPreferencesDto['preferences'],
    storeId?: number
  ): Promise<NotificationPreferencesDto> {
    return apiEnvelope<NotificationPreferencesDto>('/api/v1/seller/notification-preferences', {
      method: 'PUT',
      query: storeId ? { store_id: storeId } : undefined,
      body: payload,
    });
  },

  getSmsLogs(
    params?: {
      store_id?: number;
      skip?: number;
      limit?: number;
      send_status?: 'sent' | 'failed' | 'pending';
      role?: SmsRecipientRole;
      search?: string;
      sms_id?: number;
    },
    signal?: AbortSignal
  ): Promise<SellerSmsLogsResponseDto> {
    return apiDirect<SellerSmsLogsResponseDto>('/api/v1/commerce/seller/sms-logs', {
      query: params,
      signal,
    });
  },

  getSmsRecipients(
    params: { store_id: number; role?: SmsRecipientRole; search?: string; page: number; limit: number },
    signal?: AbortSignal
  ): Promise<SmsRecipientsResponseDto> {
    return apiDirect<SmsRecipientsResponseDto>('/api/v1/commerce/seller/sms-logs/recipients', {
      query: params,
      signal,
    });
  },

  getPrintcheckDevices(storeId: number): Promise<unknown> {
    return apiDirect(`/api/v1/seller/stores/${storeId}/printcheck-devices`);
  },

  getTelegramStatus(): Promise<TelegramStatusDto> {
    return apiEnvelope<TelegramStatusDto>('/api/v1/seller/telegram/status');
  },

  createTelegramLinkCode(): Promise<TelegramLinkCodeDto> {
    return apiEnvelope<TelegramLinkCodeDto>('/api/v1/seller/telegram/link-code', {
      method: 'POST',
    });
  },

  disconnectTelegram(): Promise<Record<string, unknown>> {
    return apiEnvelope<Record<string, unknown>>('/api/v1/seller/telegram', {
      method: 'DELETE',
    });
  },

  getSellerStatistics(storeId?: number): Promise<SellerStatisticsDto> {
    return apiDirect<SellerStatisticsDto>('/api/v1/commerce/seller/statistics', {
      query: storeId ? { store_id: storeId } : undefined,
    });
  },
};
