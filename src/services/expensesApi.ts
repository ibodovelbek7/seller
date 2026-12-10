import { apiEnvelope } from './apiClient';

export interface ExpenseCategoryDto {
  id: number;
  name: string;
  icon: string;
  color: string;
}

export interface ExpenseDto {
  id: number;
  title: string;
  amount: number;
  category: ExpenseCategoryDto | null;
  payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other' | null;
  expense_date: string;
  is_recurring: boolean;
  recurring_id: number | null;
  created_by: string | null;
  created_by_id: number | null;
  receipt_url: string | null;
  note: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface ExpensesListResponseDto {
  summary: {
    total_expense_amount: number;
    this_month_amount: number;
    recurring_monthly_total: number;
    transactions_count: number;
    currency: string;
  };
  items: ExpenseDto[];
  pagination: {
    current_page: number;
    total_pages: number;
    total_items: number;
    limit: number;
    has_next: boolean;
  };
}

export interface RecurringExpenseDto {
  id: number;
  title: string;
  amount: number;
  category_id: number;
  payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
  next_due_date: string;
  auto_create: boolean;
  is_active: boolean;
  note: string | null;
  created_at: string;
}

export interface ExpenseAnalyticsDto {
  period: string;
  from: string;
  to: string;
  previous_from: string;
  previous_to: string;
  currency: string;
  total_amount: number;
  previous_period_diff_percent: number | null;
  by_category: Array<{
    category_id: number;
    name: string;
    amount: number;
    percentage: number;
    color: string;
  }>;
  daily_trend: Array<{
    date: string;
    amount: number;
  }>;
}

export const expensesApi = {
  getExpenses(
    storeId: number | string,
    params?: {
      search?: string;
      category_id?: number | 'all';
      payment_method?: 'all' | 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    }
  ): Promise<ExpensesListResponseDto> {
    return apiEnvelope<ExpensesListResponseDto>(`/api/v1/stores/${storeId}/expenses`, {
      query: params,
    });
  },

  createExpense(
    storeId: number | string,
    payload: {
      title: string;
      amount: number;
      category_id: number;
      payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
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
      amount: number;
      category_id: number;
      payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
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

  getRecurringExpenses(storeId: number | string): Promise<{ items: RecurringExpenseDto[] }> {
    return apiEnvelope<{ items: RecurringExpenseDto[] }>(
      `/api/v1/stores/${storeId}/expenses/recurring`
    );
  },

  createRecurringExpense(
    storeId: number | string,
    payload: {
      title: string;
      amount: number;
      category_id: number;
      payment_method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
      frequency: 'daily' | 'weekly' | 'monthly' | 'yearly';
      next_due_date: string;
      auto_create?: boolean;
      note?: string | null;
    }
  ): Promise<RecurringExpenseDto> {
    return apiEnvelope<RecurringExpenseDto>(`/api/v1/stores/${storeId}/expenses/recurring`, {
      method: 'POST',
      body: payload,
    });
  },

  toggleRecurringExpense(
    storeId: number | string,
    recurringId: number,
    isActive: boolean
  ): Promise<RecurringExpenseDto> {
    return apiEnvelope<RecurringExpenseDto>(
      `/api/v1/stores/${storeId}/expenses/recurring/${recurringId}`,
      {
        method: 'PATCH',
        body: { is_active: isActive },
      }
    );
  },

  getAnalytics(
    storeId: number | string,
    params?: {
      period?: 'today' | 'week' | 'month' | 'year';
      from?: string;
      to?: string;
    }
  ): Promise<ExpenseAnalyticsDto> {
    return apiEnvelope<ExpenseAnalyticsDto>(`/api/v1/stores/${storeId}/expenses/analytics`, {
      query: params,
    });
  },

  getMonths(storeId: number | string): Promise<{ months?: string[]; items?: unknown[] }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/expenses/months`);
  },

  getObligations(
    storeId: number | string,
    params?: { status?: string; page?: number; limit?: number }
  ): Promise<{ items?: unknown[]; summary?: Record<string, unknown>; [key: string]: unknown }> {
    return apiEnvelope(`/api/v1/stores/${storeId}/expenses/obligations`, {
      query: params,
    });
  },

  payRecurring(
    storeId: number | string,
    recurringId: number,
    payload?: {
      amount?: number;
      payment_method?: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
      note?: string | null;
    }
  ): Promise<Record<string, unknown>> {
    return apiEnvelope(`/api/v1/stores/${storeId}/expenses/recurring/${recurringId}/pay`, {
      method: 'POST',
      body: payload ?? {},
    });
  },
};
