import { apiEnvelope } from './apiClient';

export type ServerPaymentMethod =
  | 'cash'
  | 'card'
  | 'bank_transfer'
  | 'click'
  | 'payme'
  | 'other';

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

export interface ExpensePaginationDto {
  current_page: number;
  total_pages: number;
  total_items: number;
  limit: number;
  has_next: boolean;
}

export interface ExpenseCategoryDto {
  id: number;
  name: string;
  icon: string;
  color: string;
  is_system?: boolean;
}

export interface ExpenseDto {
  id: number;
  title: string;
  amount: number;
  category: ExpenseCategoryDto | null;
  payment_method: ServerPaymentMethod | null;
  expense_date: string;
  paid_date?: string;
  is_recurring: boolean;
  recurring_id: number | null;
  created_by: string;
  created_by_id: number;
  staff_name?: string | null;
  note: string | null;
  receipt_url: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ExpensesListResponseDto {
  summary: {
    total_expense_amount: number;
    transactions_count: number;
    this_month_amount: number;
    recurring_monthly_total: number;
    currency: string;
    /** Do‘kondagi hamma xarajat: "filtrga mos kelmadi" bilan "hali xarajat yo‘q" ni ajratadi. */
    store_transactions_count?: number;
  };
  items: ExpenseDto[];
  pagination: ExpensePaginationDto;
  /** Xarajat kiritgan foydalanuvchilar, filtr uchun. */
  creators?: Array<{ id: number; name: string }>;
}

export interface ExpenseAuditEntryDto {
  id: number;
  action: 'create' | 'update' | 'delete' | 'activate' | 'deactivate' | 'pay' | 'cancel';
  changes: Record<string, { old: string | number | boolean | null; new: string | number | boolean | null }>;
  reason: string | null;
  effective_date: string | null;
  changed_by: string | null;
  changed_by_id: number | null;
  created_at: string;
}

export interface ExpenseHistoryResponseDto {
  items: ExpenseAuditEntryDto[];
  pagination: ExpensePaginationDto;
}

export interface RecurringExpenseDto {
  id: number;
  title: string;
  amount: number;
  category_id: number;
  payment_method: ServerPaymentMethod;
  frequency: RecurringFrequency;
  next_due_date: string;
  end_date: string | null;
  auto_create: boolean;
  is_active: boolean;
  note: string | null;
  created_at: string;
  status?: 'active' | 'paused' | 'finished';
  monthly_amount?: number;
  overdue_count?: number;
  overdue_total?: number;
  overdue_dates?: string[];
}

/** Hamma sahifa shu sonlarni ko‘rsatadi, brauzerda qayta hisoblanmaydi. */
export interface RecurringSummaryDto {
  active_count: number;
  paused_count: number;
  finished_count: number;
  recurring_monthly_total: number;
  overdue_count: number;
  overdue_total: number;
  soon_count: number;
  soon_total: number;
}

/** O‘tgan sanali reja darhol yaratadigan qarzlar. */
export interface RecurringPreviewDto {
  overdue_count: number;
  overdue_total: number;
  first_due_date: string | null;
  last_due_date: string | null;
}

export interface RecurringHistoryResponseDto {
  recurring: RecurringExpenseDto;
  occurrences: ExpenseDto[];
  occurrences_total: number;
  audit: ExpenseAuditEntryDto[];
  pagination: ExpensePaginationDto;
}

/** Butun davr bo‘yicha server hisoblagan ulush. */
export interface ExpenseShareDto {
  amount: number;
  count: number;
  percentage: number;
}

/** Ro‘yxat, tahlil va eksport uchun umumiy filtr: hammasi serverda, sahifalashdan oldin qo‘llanadi. */
export interface ExpenseQuery {
  search?: string;
  category_id?: string;
  payment_method?: string;
  from?: string;
  to?: string;
  min_amount?: number;
  max_amount?: number;
  recurring?: 'recurring' | 'one_time';
  created_by?: number;
}

export type ExpenseSort = 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';

export interface ExpenseAnalyticsDto {
  period: 'today' | 'week' | 'month' | 'year';
  from: string;
  to: string;
  previous_from: string;
  previous_to: string;
  currency: string;
  total_amount: number;
  previous_period_diff_percent: number | null;
  previous_total_amount?: number;
  /** Taqqoslash shu kungacha: hali kelmagan kunlar olinmaydi. */
  compared_to?: string;
  compared_amount?: number;
  transactions_count?: number;
  by_category: Array<{
    category_id: number;
    name: string;
    amount: number;
    count?: number;
    percentage: number;
    color: string;
  }>;
  by_payment_method?: Array<ExpenseShareDto & { payment_method: ServerPaymentMethod | 'unspecified' }>;
  by_type?: { recurring: ExpenseShareDto; one_time: ExpenseShareDto };
  by_creator?: Array<ExpenseShareDto & { id: number; name: string }>;
  daily_trend: Array<{
    date: string;
    amount: number;
  }>;
}

export interface ExpenseMonthDto {
  year: number;
  month: number;
  total_amount: number;
  transactions_count: number;
  is_current: boolean;
}

export interface ExpenseMonthsResponseDto {
  items: ExpenseMonthDto[];
  current: { year: number; month: number };
}

export interface ExpenseObligationsResponseDto {
  month: string;
  today: string;
  items: Array<Record<string, unknown>>;
  summary: Record<string, unknown>;
  payroll?: Record<string, unknown> | null;
  arrears?: Array<Record<string, unknown>>;
}

export const expensesApi = {
  getExpenses(
    storeId: number | string,
    params?: ExpenseQuery & { sort?: ExpenseSort; page?: number; limit?: number },
    signal?: AbortSignal
  ): Promise<ExpensesListResponseDto> {
    return apiEnvelope<ExpensesListResponseDto>(`/api/v1/stores/${storeId}/expenses`, {
      query: { ...params },
      signal,
    });
  },

  createExpense(
    storeId: number | string,
    payload: {
      title: string;
      amount: number | string;
      category_id: number;
      payment_method: ServerPaymentMethod;
      expense_date: string;
      note?: string | null;
      receipt_url?: string | null;
      is_recurring?: boolean;
    }
  ): Promise<ExpenseDto> {
    return apiEnvelope<ExpenseDto>(`/api/v1/stores/${storeId}/expenses`, {
      method: 'POST',
      body: payload,
    });
  },

  getExpenseDetail(storeId: number | string, expenseId: number): Promise<ExpenseDto> {
    return apiEnvelope<ExpenseDto>(`/api/v1/stores/${storeId}/expenses/${expenseId}`);
  },

  updateExpense(
    storeId: number | string,
    expenseId: number,
    payload: Partial<{
      title: string;
      amount: number | string;
      category_id: number;
      payment_method: ServerPaymentMethod;
      expense_date: string;
      note: string | null;
      receipt_url: string | null;
      is_recurring: boolean;
    }>
  ): Promise<ExpenseDto> {
    return apiEnvelope<ExpenseDto>(`/api/v1/stores/${storeId}/expenses/${expenseId}`, {
      method: 'PATCH',
      body: payload,
    });
  },

  deleteExpense(storeId: number | string, expenseId: number): Promise<void> {
    return apiEnvelope<void>(`/api/v1/stores/${storeId}/expenses/${expenseId}`, {
      method: 'DELETE',
    });
  },

  getExpenseHistory(
    storeId: number | string,
    expenseId: number,
    params?: { page?: number; limit?: number }
  ): Promise<ExpenseHistoryResponseDto> {
    return apiEnvelope<ExpenseHistoryResponseDto>(
      `/api/v1/stores/${storeId}/expenses/${expenseId}/history`,
      { query: params }
    );
  },

  getCategories(storeId: number | string): Promise<{ items: ExpenseCategoryDto[] }> {
    return apiEnvelope<{ items: ExpenseCategoryDto[] }>(
      `/api/v1/stores/${storeId}/expense-categories`
    );
  },

  createCategory(
    storeId: number | string,
    payload: { name: string; icon?: string; color?: string }
  ): Promise<ExpenseCategoryDto> {
    return apiEnvelope<ExpenseCategoryDto>(`/api/v1/stores/${storeId}/expense-categories`, {
      method: 'POST',
      body: payload,
    });
  },

  updateCategory(
    storeId: number | string,
    categoryId: number,
    payload: Partial<{ name: string; icon: string; color: string }>
  ): Promise<ExpenseCategoryDto> {
    return apiEnvelope<ExpenseCategoryDto>(
      `/api/v1/stores/${storeId}/expense-categories/${categoryId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  deleteCategory(storeId: number | string, categoryId: number): Promise<void> {
    return apiEnvelope<void>(`/api/v1/stores/${storeId}/expense-categories/${categoryId}`, {
      method: 'DELETE',
    });
  },

  getRecurringExpenses(
    storeId: number | string
  ): Promise<{ items: RecurringExpenseDto[]; summary?: RecurringSummaryDto }> {
    return apiEnvelope<{ items: RecurringExpenseDto[]; summary?: RecurringSummaryDto }>(
      `/api/v1/stores/${storeId}/expenses/recurring`
    );
  },

  previewRecurringExpense(
    storeId: number | string,
    query: {
      next_due_date: string;
      frequency: RecurringFrequency;
      amount: number;
      end_date?: string;
      recurring_id?: number;
      title?: string;
      category_id?: number;
    }
  ): Promise<RecurringPreviewDto> {
    return apiEnvelope<RecurringPreviewDto>(
      `/api/v1/stores/${storeId}/expenses/recurring/preview`,
      { query }
    );
  },

  createRecurringExpense(
    storeId: number | string,
    payload: {
      title: string;
      amount: number | string;
      category_id: number;
      payment_method: ServerPaymentMethod;
      frequency?: RecurringFrequency;
      next_due_date: string;
      end_date?: string | null;
      auto_create?: boolean;
      note?: string | null;
      /** Sotuvchi muddati o‘tgan qarzlarni ko‘rib tasdiqlagan. */
      confirm_overdue?: boolean;
    }
  ): Promise<RecurringExpenseDto> {
    return apiEnvelope<RecurringExpenseDto>(`/api/v1/stores/${storeId}/expenses/recurring`, {
      method: 'POST',
      body: payload,
    });
  },

  updateRecurringExpense(
    storeId: number | string,
    recurringId: number,
    payload: Partial<{
      title: string;
      amount: number | string;
      category_id: number;
      payment_method: ServerPaymentMethod;
      frequency: RecurringFrequency;
      next_due_date: string;
      end_date: string | null;
      auto_create: boolean;
      note: string | null;
      is_active: boolean;
      clear_end_date: boolean;
      reason: string | null;
      confirm_overdue: boolean;
    }>
  ): Promise<RecurringExpenseDto> {
    return apiEnvelope<RecurringExpenseDto>(
      `/api/v1/stores/${storeId}/expenses/recurring/${recurringId}`,
      {
        method: 'PATCH',
        body: payload,
      }
    );
  },

  deleteRecurringExpense(
    storeId: number | string,
    recurringId: number
  ): Promise<{ deleted: boolean; cancelled: boolean }> {
    return apiEnvelope<{ deleted: boolean; cancelled: boolean }>(
      `/api/v1/stores/${storeId}/expenses/recurring/${recurringId}`,
      {
        method: 'DELETE',
      }
    );
  },

  payRecurring(
    storeId: number | string,
    recurringId: number,
    /** To‘lanayotgan davr muddati (YYYY-MM-DD); berilmasa server navbatdagi davrni yopadi. */
    dueDate?: string | null
  ): Promise<{ expense_id: number; next_due_date: string; paid_due_date?: string }> {
    return apiEnvelope<{ expense_id: number; next_due_date: string; paid_due_date?: string }>(
      `/api/v1/stores/${storeId}/expenses/recurring/${recurringId}/pay`,
      {
        method: 'POST',
        ...(dueDate ? { body: { due_date: dueDate } } : {}),
      }
    );
  },

  getRecurringHistory(
    storeId: number | string,
    recurringId: number,
    params?: { page?: number; limit?: number }
  ): Promise<RecurringHistoryResponseDto> {
    return apiEnvelope<RecurringHistoryResponseDto>(
      `/api/v1/stores/${storeId}/expenses/recurring/${recurringId}/history`,
      { query: params }
    );
  },

  getAnalytics(
    storeId: number | string,
    params?: ExpenseQuery & { period?: 'today' | 'week' | 'month' | 'year' },
    signal?: AbortSignal
  ): Promise<ExpenseAnalyticsDto> {
    return apiEnvelope<ExpenseAnalyticsDto>(`/api/v1/stores/${storeId}/expenses/analytics`, {
      query: { ...params },
      signal,
    });
  },

  getMonths(storeId: number | string, signal?: AbortSignal): Promise<ExpenseMonthsResponseDto> {
    return apiEnvelope<ExpenseMonthsResponseDto>(`/api/v1/stores/${storeId}/expenses/months`, { signal });
  },

  getObligations(
    storeId: number | string,
    /** `grouped`: ish haqi bitta karta, reja bitta qator, eski qarzlar `arrears`da alohida. */
    params?: { month?: string; grouped?: boolean },
    signal?: AbortSignal
  ): Promise<ExpenseObligationsResponseDto> {
    return apiEnvelope<ExpenseObligationsResponseDto>(
      `/api/v1/stores/${storeId}/expenses/obligations`,
      { query: params, signal }
    );
  },
};
