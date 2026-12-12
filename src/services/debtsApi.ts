import {
  apiEnvelope,
  downloadAuthenticatedFile,
  generateIdempotencyKey,
} from './apiClient';

export interface DebtorDto {
  id: number;
  full_name: string;
  phone: string | null;
  note: string | null;
  credit_limit: number | null;
  total_debt: number;
  total_paid: number;
  overdue_amount: number;
  nearest_due_date: string | null;
  status: 'overdue' | 'active' | 'paid';
  last_transaction_at: string | null;
}

export interface DebtorsListResponseDto {
  summary: {
    total_debt_amount: number;
    overdue_amount: number;
    total_debtors_count: number;
    overdue_debtors_count: number;
    collected_today: number;
    currency: string;
  };
  items: DebtorDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface DebtDocumentDto {
  id: number;
  receipt_number: string;
  source: 'manual' | 'pos' | 'order' | string;
  order_id: number | null;
  sale_id: number | null;
  original_amount: number;
  paid_amount: number;
  remaining_amount: number;
  due_date: string | null;
  status: 'active' | 'overdue' | 'partially_paid' | 'paid';
  note: string | null;
  dispute_status: string;
  created_at: string;
}

export interface DebtorDetailResponseDto {
  debtor: DebtorDto;
  debts: DebtDocumentDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface DebtDetailResponseDto {
  debt: DebtDocumentDto;
  debtor_id: number;
  items: Array<{
    sale_id: number | null;
    order_id: number | null;
    product_id: number | null;
    name: string;
    quantity: number;
    unit_price: number;
    total: number;
  }>;
  transactions: Array<{
    id: number;
    payment_id: number | null;
    type: 'add' | 'payment' | string;
    amount: number;
    note: string | null;
    created_at: string;
    payment_method: string | null;
  }>;
}

export interface DebtPaymentResultDto {
  payment_id: number;
  receipt_number: string;
  paid_amount: number;
  remaining_total_debt: number;
  payment_method: string;
  paid_at: string;
  allocations: Array<{
    debt_id: number;
    transaction_id: number;
    amount: number;
  }>;
}

export interface DebtCalendarResponseDto {
  month: string;
  currency: string;
  days: Array<{
    date: string;
    expected_amount: number;
    debtors_count: number;
    debts_count: number;
  }>;
}

export interface DebtReportResponseDto {
  store_id: number;
  store_name: string;
  period: string;
  currency: string;
  opening_balance: number;
  total_issued: number;
  total_collected: number;
  outstanding_balance: number;
  file_url: string | null;
}

export const debtsApi = {
  getDebtors(
    storeId: number | string,
    params?: {
      search?: string;
      status?: 'all' | 'overdue' | 'active' | 'paid';
      sort?: 'highest_debt' | 'newest' | 'nearest_due_date' | 'name_asc';
      page?: number;
      limit?: number;
    }
  ): Promise<DebtorsListResponseDto> {
    return apiEnvelope<DebtorsListResponseDto>(`/api/v1/stores/${storeId}/debtors`, {
      query: params,
    });
  },

  createDebtor(
    storeId: number | string,
    payload: {
      full_name: string;
      phone: string;
      note?: string | null;
      credit_limit?: number | null;
    }
  ): Promise<DebtorDto> {
    return apiEnvelope<DebtorDto>(`/api/v1/stores/${storeId}/debtors`, {
      method: 'POST',
      body: payload,
    });
  },

  updateDebtor(
    storeId: number | string,
    debtorId: number,
    payload: {
      full_name?: string;
      phone?: string;
      credit_limit?: number | null;
      note?: string | null;
    }
  ): Promise<DebtorDto> {
    return apiEnvelope<DebtorDto>(`/api/v1/stores/${storeId}/debtors/${debtorId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  getDebtorDetail(
    storeId: number | string,
    debtorId: number,
    params?: {
      status?: 'all' | 'active' | 'overdue' | 'partially_paid' | 'paid';
      page?: number;
      limit?: number;
    }
  ): Promise<DebtorDetailResponseDto> {
    return apiEnvelope<DebtorDetailResponseDto>(`/api/v1/stores/${storeId}/debtors/${debtorId}`, {
      query: params,
    });
  },

  createDebt(
    storeId: number | string,
    payload: {
      debtor_id: number;
      amount: number;
      due_date?: string | null;
      note?: string | null;
      source?: 'manual' | 'pos';
      order_id?: number | null;
      send_sms_notification?: boolean;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<DebtDocumentDto> {
    return apiEnvelope<DebtDocumentDto>(`/api/v1/stores/${storeId}/debts`, {
      method: 'POST',
      idempotencyKey,
      body: payload,
    });
  },

  getDebtDetail(storeId: number | string, debtId: number): Promise<DebtDetailResponseDto> {
    return apiEnvelope<DebtDetailResponseDto>(`/api/v1/stores/${storeId}/debts/${debtId}`);
  },

  updateDebt(
    storeId: number | string,
    debtId: number,
    payload: { due_date?: string | null; note?: string | null }
  ): Promise<DebtDetailResponseDto> {
    return apiEnvelope<DebtDetailResponseDto>(`/api/v1/stores/${storeId}/debts/${debtId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  recordPayment(
    storeId: number | string,
    debtorId: number,
    payload: {
      debt_id?: number | null;
      amount: number;
      payment_method: 'cash' | 'card' | 'click' | 'payme' | 'bank_transfer';
      note?: string | null;
      send_sms_receipt?: boolean;
    },
    idempotencyKey = generateIdempotencyKey()
  ): Promise<DebtPaymentResultDto> {
    return apiEnvelope<DebtPaymentResultDto>(
      `/api/v1/stores/${storeId}/debtors/${debtorId}/payments`,
      {
        method: 'POST',
        idempotencyKey,
        body: payload,
      }
    );
  },

  getCalendar(storeId: number | string, month: string): Promise<DebtCalendarResponseDto> {
    return apiEnvelope<DebtCalendarResponseDto>(`/api/v1/stores/${storeId}/debts/calendar`, {
      query: { month },
    });
  },

  getReport(
    storeId: number | string,
    params: { from: string; to: string; format?: 'json' | 'pdf' | 'xlsx'; download?: boolean }
  ): Promise<DebtReportResponseDto> {
    return apiEnvelope<DebtReportResponseDto>(`/api/v1/stores/${storeId}/debts/report`, {
      query: params,
    });
  },

  async exportReportFile(
    storeId: number | string,
    params: { from: string; to: string; format: 'pdf' | 'xlsx' }
  ): Promise<DebtReportResponseDto> {
    const report = await this.getReport(storeId, { ...params, download: true });
    if (report.file_url) {
      await downloadAuthenticatedFile(
        report.file_url,
        `debts-report-${storeId}-${params.from}_${params.to}.${params.format}`
      );
    }
    return report;
  },
};
