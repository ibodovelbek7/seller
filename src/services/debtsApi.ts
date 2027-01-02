import {
  ApiClientError,
  apiDirect,
  apiEnvelope,
  downloadAuthenticatedFile,
  generateIdempotencyKey,
} from './apiClient';

export type DebtDisputeFilter = 'pending' | 'resolved' | 'rejected' | 'all';
export type DebtDisputeAction = 'confirm_debt' | 'remove_customer';

interface DebtDisputeInfo {
  dispute_status: string;
  dispute_reason?: string | null;
  disputed_at?: string | null;
  dispute_resolved_at?: string | null;
  dispute_resolution?: string | null;
}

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
  pending_dispute_count?: number;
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

export type DebtEntryKind = 'issue' | 'payment' | 'return';
export type DebtClosedReason = 'paid' | 'returned' | 'paid_and_returned' | 'closed';

export interface DebtDocumentDto extends DebtDisputeInfo {
  id: number;
  receipt_number: string;
  source: 'manual' | 'pos' | 'order' | string;
  order_id: number | null;
  sale_id: number | null;
  original_amount: number;
  paid_amount: number;
  /** Qaytarilgan mahsulot hisobiga kamaygan qarz: bu pul to‘lanmagan. Eski serverda yo‘q. */
  returned_amount?: number;
  remaining_amount: number;
  /** Qarz nega yopilgan; ochiq qarzda null. */
  closed_reason?: DebtClosedReason | null;
  due_date: string | null;
  status: 'active' | 'overdue' | 'partially_paid' | 'paid';
  note: string | null;
  created_at: string;
}

interface DebtDisputeListItem extends DebtDisputeInfo {
  id: number;
  receipt_number?: string;
  remaining_amount: number;
  debtor: { full_name: string | null; phone: string | null } | null;
}

interface DebtDisputesResponseDto {
  summary: { pending_count: number };
  items: DebtDisputeListItem[];
  pagination: DebtorsListResponseDto['pagination'];
}

interface LegacyDebtDisputeDto extends DebtDisputeInfo {
  id: number;
  creditor_name: string | null;
  creditor_phone: string | null;
  remaining_debt: number | null;
  total_debt: number;
}

const DISPUTES_PAGE_SIZE = 20;
const LEGACY_DEBTS_PATH = '/api/v1/commerce/seller/debts';

function isMissingDisputeRoute(error: unknown): boolean {
  return error instanceof ApiClientError && error.status === 404 &&
    ['http_404', 'not found', 'not_found'].includes(error.code.toLowerCase());
}

function disputeInfo(debt: DebtDisputeInfo): DebtDisputeInfo {
  return {
    dispute_status: debt.dispute_status,
    dispute_reason: debt.dispute_reason,
    disputed_at: debt.disputed_at,
    dispute_resolved_at: debt.dispute_resolved_at,
    dispute_resolution: debt.dispute_resolution,
  };
}

async function* legacyCustomerDebts(storeId: number | string, signal?: AbortSignal) {
  const limit = 100;
  let skip = 0;
  while (true) {
    signal?.throwIfAborted();
    const result = await apiDirect<{ items: LegacyDebtDisputeDto[]; total: number }>(
      LEGACY_DEBTS_PATH,
      { query: { store_id: storeId, creditor_type: 'customer', skip, limit }, signal }
    );
    yield result.items;
    skip += result.items.length;
    if (result.items.length === 0 || skip >= result.total) return;
  }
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
    kind?: DebtEntryKind;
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

export interface DebtCalendarDayResponseDto {
  date: string;
  summary: {
    expected_amount: number;
    paid_amount: number;
    returned_amount?: number;
    remaining_amount: number;
    debtors_count: number;
    debts_count: number;
  };
  items: Array<{
    debt_id: number;
    debtor: { id: number | null; full_name: string | null; phone: string | null };
    original_amount: number;
    paid_amount: number;
    returned_amount?: number;
    remaining_amount: number;
    closed_reason?: DebtClosedReason | null;
    due_date: string;
    status: DebtDocumentDto['status'];
    dispute_status: string;
  }>;
  pagination: DebtorsListResponseDto['pagination'];
}

export interface DebtReportResponseDto {
  store_id: number;
  store_name: string;
  period: string;
  currency: string;
  opening_balance: number;
  /** Qaytarilgan mahsulot ayirilgan summa; eski serverda faqat shu bor. */
  total_issued: number;
  issued_amount?: number;
  returned_amount?: number;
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
    },
    signal?: AbortSignal
  ): Promise<DebtorsListResponseDto> {
    return apiEnvelope<DebtorsListResponseDto>(`/api/v1/stores/${storeId}/debtors`, {
      query: params,
      signal,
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
    },
    signal?: AbortSignal
  ): Promise<DebtorDetailResponseDto> {
    return apiEnvelope<DebtorDetailResponseDto>(`/api/v1/stores/${storeId}/debtors/${debtorId}`, {
      query: params,
      signal,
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

  async getDebtDisputes(
    storeId: number | string,
    status: DebtDisputeFilter,
    page: number,
    signal?: AbortSignal
  ): Promise<DebtDisputesResponseDto> {
    try {
      return await apiEnvelope<DebtDisputesResponseDto>(`/api/v1/stores/${storeId}/debts/disputes`, {
        query: { status, page, limit: DISPUTES_PAGE_SIZE },
        signal,
      });
    } catch (err) {
      // Older deployments can match "disputes" as a debt ID and return DEBT_NOT_FOUND.
      const matchedDebtDetail = err instanceof ApiClientError && err.status === 404 &&
        err.code.toLowerCase() === 'debt_not_found';
      if (!isMissingDisputeRoute(err) && !matchedDebtDetail) throw err;
    }

    const matches: LegacyDebtDisputeDto[] = [];
    let pendingCount = 0;
    for await (const items of legacyCustomerDebts(storeId, signal)) {
      for (const debt of items) {
        if (debt.dispute_status === 'pending') pendingCount++;
        if (status === 'all'
          ? ['pending', 'resolved', 'rejected'].includes(debt.dispute_status)
          : debt.dispute_status === status) {
          matches.push(debt);
        }
      }
    }
    matches.sort((a, b) => (
      (Date.parse(b.disputed_at || '') || 0) - (Date.parse(a.disputed_at || '') || 0) || b.id - a.id
    ));
    const offset = (page - 1) * DISPUTES_PAGE_SIZE;
    return {
      summary: { pending_count: pendingCount },
      items: matches.slice(offset, offset + DISPUTES_PAGE_SIZE).map((debt) => ({
        ...disputeInfo(debt),
        id: debt.id,
        remaining_amount: debt.remaining_debt ?? debt.total_debt,
        debtor: { full_name: debt.creditor_name, phone: debt.creditor_phone },
      })),
      pagination: {
        current_page: page,
        total_pages: Math.ceil(matches.length / DISPUTES_PAGE_SIZE),
        total_items: matches.length,
        limit: DISPUTES_PAGE_SIZE,
        has_next: offset + DISPUTES_PAGE_SIZE < matches.length,
      },
    };
  },

  getDebtDetail(
    storeId: number | string,
    debtId: number,
    signal?: AbortSignal
  ): Promise<DebtDetailResponseDto> {
    return apiEnvelope<DebtDetailResponseDto>(`/api/v1/stores/${storeId}/debts/${debtId}`, { signal });
  },

  async getLegacyDisputeInfo(
    storeId: number | string,
    debtId: number,
    signal?: AbortSignal
  ): Promise<DebtDisputeInfo | null> {
    for await (const items of legacyCustomerDebts(storeId, signal)) {
      const debt = items.find((item) => item.id === debtId);
      if (debt) return disputeInfo(debt);
    }
    return null;
  },

  async resolveDebtDispute(
    storeId: number | string,
    debtId: number,
    payload: { action: DebtDisputeAction; note?: string }
  ): Promise<DebtDetailResponseDto | DebtDisputeInfo> {
    try {
      return await apiEnvelope<DebtDetailResponseDto>(
        `/api/v1/stores/${storeId}/debts/${debtId}/dispute/resolve`,
        { method: 'POST', body: payload }
      );
    } catch (err) {
      if (!isMissingDisputeRoute(err)) throw err;
      const result = await apiDirect<LegacyDebtDisputeDto>(
        `${LEGACY_DEBTS_PATH}/${debtId}/dispute/resolve`,
        { method: 'POST', body: payload }
      );
      return disputeInfo(result);
    }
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

  getCalendarDay(storeId: number | string, date: string, page = 1): Promise<DebtCalendarDayResponseDto> {
    return apiEnvelope<DebtCalendarDayResponseDto>(`/api/v1/stores/${storeId}/debts/calendar/day`, {
      query: { date, page, limit: 20 },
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
