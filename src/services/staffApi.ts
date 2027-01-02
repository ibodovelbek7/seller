import { apiDirect, apiEnvelope, generateIdempotencyKey } from './apiClient';

export interface StaffListItemDto {
  staff_id: number | null;
  invitation_id?: number | null;
  user_id?: number | null;
  full_name: string;
  phone: string;
  avatar_url?: string | null;
  role: { id: number | null; name: string } | null;
  status: 'active' | 'suspended' | 'invited' | string;
  invitation_status?: string | null;
  salary_type?: 'fixed' | 'percent' | 'fixed_plus_percent' | null;
  monthly_salary?: number | null;
  payment_day?: number | null;
  joined_at?: string | null;
  invited_at?: string | null;
  permissions?: string[];
  notifications?: {
    push: boolean;
    sms: boolean;
    telegram: boolean;
  };
  telegram_linked?: boolean;
}

export interface StaffTelegramLinkDto {
  staff_id: number;
  full_name: string;
  link: string;
  code: string;
  expires_at: string;
}

export interface StaffListResponseDto {
  summary: {
    total_staff: number;
    registered_count: number;
    active_count: number;
    pending_invitations: number;
  };
  items: StaffListItemDto[];
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface StaffInvitationDto {
  invitation_id: number;
  store_id: number;
  store_name?: string;
  user_id: number;
  phone: string;
  full_name: string;
  role_id: number;
  role_name?: string;
  note: string | null;
  status:
    | 'pending_employee_acceptance'
    | 'pending_owner_approval'
    | 'approved'
    | 'rejected'
    | 'declined'
    | 'cancelled'
    | 'expired'
    | string;
  staff_id?: number | null;
  expires_at: string;
  created_at: string;
}

export interface StaffKpiDto {
  total_sales_month: number;
  eligible_sales_amount: number;
  pos_sales_amount: number;
  online_orders_amount: number;
  orders_processed: number;
  pos_sales_count: number;
  avg_check: number;
  unattributed_pos_count: number;
  unattributed_online_orders_count: number;
  attribution_complete: boolean;
}

export interface StaffDetailDto extends StaffListItemDto {
  kpi: StaffKpiDto | null;
  salary_summary: {
    accrued_this_month: number;
    paid_this_month: number;
    remaining_balance: number;
  } | null;
}

export interface RoleDto {
  id: number;
  name: string;
  is_system: boolean;
  staff_count: number;
  permissions: string[];
}

export interface RolesListResponseDto {
  roles: RoleDto[];
  all_permissions: Array<{
    group: string;
    keys: string[];
  }>;
}

export interface SalaryConfigDto {
  salary_type: 'fixed' | 'percent' | 'fixed_plus_percent';
  fixed_amount: number;
  sales_percent: number;
  payment_day: number;
  include_online_orders: boolean;
  effective_from: string;
}

export interface PayrollDashboardDto {
  month: string;
  total_accrued: number;
  total_paid: number;
  total_remaining: number;
  currency: string;
  staff_payroll: Array<{
    staff_id: number;
    full_name: string;
    fixed_part: number;
    bonus_part: number;
    bonus_month?: string;
    accrued_amount: number;
    salary_configured: boolean;
    salary_config_id: number | null;
    paid_amount: number;
    remaining_amount: number;
    is_locked: boolean;
    kpi: StaffKpiDto;
  }>;
}

export interface StaffSalaryExpensesDto {
  items: Array<{
    id: number;
    expense_date: string;
    amount: number;
    title: string;
    staff_name: string | null;
    note: string | null;
    receipt_url?: string | null;
  }>;
  count: number;
  skip: number;
  limit: number;
}

export interface StaffActivityLogsResponseDto {
  items: Array<{
    log_id: number;
    action: string;
    title: string;
    amount: number | null;
    ip_address: string | null;
    created_at: string;
    staff_id?: number;
    staff_name?: string | null;
  }>;
  pagination: {
    page: number;
    limit: number;
    total: number;
  };
}

export type StaffActivityQuery = {
  staff_id?: number;
  action_type: 'all' | 'pos' | 'warehouse' | 'order' | 'settings';
  from_date?: string;
  to_date?: string;
};

export const staffApi = {
  getStaffList(
    storeId: number | string,
    params?: {
      status?: 'all' | 'active' | 'invited' | 'suspended';
      role_id?: number;
      search?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<StaffListResponseDto> {
    return apiEnvelope<StaffListResponseDto>(`/api/v1/stores/${storeId}/staff`, {
      query: params,
    });
  },

  getStoreInvitations(storeId: number | string): Promise<{ items: StaffInvitationDto[] }> {
    return apiEnvelope<{ items: StaffInvitationDto[] }>(
      `/api/v1/stores/${storeId}/staff/invitations`
    );
  },

  createInvitation(
    storeId: number | string,
    payload: {
      phone: string;
      full_name: string;
      role_id: number;
      note?: string | null;
    }
  ): Promise<StaffInvitationDto> {
    return apiEnvelope<StaffInvitationDto>(`/api/v1/stores/${storeId}/staff/invitations`, {
      method: 'POST',
      body: payload,
    });
  },

  getMyInvitations(): Promise<{ items: StaffInvitationDto[] }> {
    return apiEnvelope<{ items: StaffInvitationDto[] }>('/api/v1/staff/invitations');
  },

  respondToInvitation(
    invitationId: number,
    action: 'accept' | 'decline'
  ): Promise<StaffInvitationDto> {
    return apiEnvelope<StaffInvitationDto>(`/api/v1/staff/invitations/${invitationId}/respond`, {
      method: 'POST',
      body: { action },
    });
  },

  approveInvitation(
    storeId: number | string,
    invitationId: number,
    approved: boolean
  ): Promise<StaffInvitationDto> {
    return apiEnvelope<StaffInvitationDto>(
      `/api/v1/stores/${storeId}/staff/invitations/${invitationId}/approve`,
      {
        method: 'POST',
        body: { approved },
      }
    );
  },

  cancelInvitation(
    storeId: number | string,
    invitationId: number
  ): Promise<{ invitation_id: number; status: string }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/staff/invitations/${invitationId}`, {
      method: 'DELETE',
    });
  },

  getStaffDetail(storeId: number | string, staffId: number): Promise<StaffDetailDto> {
    return apiEnvelope<StaffDetailDto>(`/api/v1/stores/${storeId}/staff/${staffId}`);
  },

  updateStaffMember(
    storeId: number | string,
    staffId: number,
    payload: {
      role_id?: number;
      status?: 'active' | 'suspended';
      receive_bot_notification?: boolean;
      receive_push_notification?: boolean;
      receive_sms?: boolean;
    }
  ): Promise<StaffListItemDto> {
    return apiEnvelope<StaffListItemDto>(`/api/v1/stores/${storeId}/staff/${staffId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  generateTelegramLink(
    storeId: number | string,
    staffId: number
  ): Promise<StaffTelegramLinkDto> {
    return apiEnvelope<StaffTelegramLinkDto>(
      `/api/v1/stores/${storeId}/staff/${staffId}/telegram-link`,
      {
        method: 'POST',
      }
    );
  },

  getRoles(storeId: number | string): Promise<RolesListResponseDto> {
    return apiEnvelope<RolesListResponseDto>(`/api/v1/stores/${storeId}/roles`);
  },

  createRole(
    storeId: number | string,
    payload: { name: string; permissions: string[] }
  ): Promise<RoleDto> {
    return apiEnvelope<RoleDto>(`/api/v1/stores/${storeId}/roles`, {
      method: 'POST',
      body: payload,
    });
  },

  updateRole(
    storeId: number | string,
    roleId: number,
    payload: { name: string; permissions: string[] }
  ): Promise<RoleDto> {
    return apiEnvelope<RoleDto>(`/api/v1/stores/${storeId}/roles/${roleId}`, {
      method: 'PUT',
      body: payload,
    });
  },

  deleteRole(storeId: number | string, roleId: number): Promise<{ deleted: boolean }> {
    return apiEnvelope<{ deleted: boolean }>(`/api/v1/stores/${storeId}/roles/${roleId}`, {
      method: 'DELETE',
    });
  },

  getSalaryConfig(storeId: number | string, staffId: number): Promise<SalaryConfigDto | null> {
    return apiEnvelope<SalaryConfigDto | null>(
      `/api/v1/stores/${storeId}/staff/${staffId}/salary-config`
    );
  },

  updateSalaryConfig(
    storeId: number | string,
    staffId: number,
    payload: {
      salary_type: 'fixed' | 'percent' | 'fixed_plus_percent';
      fixed_amount: number;
      sales_percent: number;
      payment_day: number;
      include_online_orders?: boolean;
      effective_from?: string;
      /** Keyingi oylar uchun avval kiritilgan maoshlar ham shu qiymatni oladi. */
      replace_later?: boolean;
    }
  ): Promise<{ updated: boolean; effective_from: string; later_configs?: SalaryConfigDto[] }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/staff/${staffId}/salary-config`, {
      method: 'PUT',
      body: payload,
    });
  },

  getPayroll(storeId: number | string, month: string): Promise<PayrollDashboardDto> {
    return apiEnvelope<PayrollDashboardDto>(`/api/v1/stores/${storeId}/payroll`, {
      query: { month },
    });
  },

  getSalaryExpenses(
    storeId: string,
    staffId: string,
    page: number,
    signal: AbortSignal
  ): Promise<StaffSalaryExpensesDto> {
    const limit = 20;
    return apiDirect<StaffSalaryExpensesDto>('/api/v1/commerce/seller/expenses', {
      query: { store_id: storeId, staff_id: staffId, category: 'salary', skip: (page - 1) * limit, limit },
      signal,
    });
  },

  payPayroll(
    storeId: number | string,
    payload: {
      staff_id: number;
      amount: number;
      payment_method: 'cash' | 'card' | 'bank_transfer';
      period: string;
      note?: string | null;
      voucher_number?: string;
      receipt_url?: string;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<{
    payment_id: number;
    remaining_balance: number;
    paid_at: string;
    expense_id: number;
  }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/payroll/pay`, {
      method: 'POST',
      idempotencyKey,
      body: payload,
    });
  },

  /** Kvitansiya rasmi yoki PDF; qaytgan havola to‘lovning `receipt_url` maydoniga yoziladi. */
  uploadPayrollReceipt(storeId: number | string, file: File): Promise<{ url: string }> {
    const body = new FormData();
    body.append('file', file);
    return apiEnvelope<{ url: string }>(`/api/v1/stores/${storeId}/payroll/receipts`, {
      method: 'POST',
      body,
      timeoutMs: 45000,
    });
  },

  /** `staffId` berilmasa, hamma xodimning yozuvlari bitta vaqt tartibida keladi. */
  getActivityLogs(
    storeId: number | string,
    query: StaffActivityQuery & { page: number; limit: number },
    signal?: AbortSignal
  ): Promise<StaffActivityLogsResponseDto> {
    return apiEnvelope<StaffActivityLogsResponseDto>(`/api/v1/stores/${storeId}/staff-activity-logs`, {
      query,
      signal,
    });
  },
};
