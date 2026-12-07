import {
  ExpenseCategory,
  ExpenseCategoryItem,
  ExpenseFilterState,
  ExpenseItem,
  ExpensePaymentMethod,
} from '../types';

export type CategoryTone = ExpenseCategoryItem['tone'];

export const TONE_STYLES: Record<
  CategoryTone,
  {
    bg: string;
    text: string;
    bar: string;
    dot: string;
    hex: string;
    ring: string;
  }
> = {
  blue: {
    bg: 'bg-blue-50 dark:bg-blue-950/50',
    text: 'text-blue-600 dark:text-blue-300',
    bar: 'bg-blue-600 dark:bg-blue-500',
    dot: 'bg-blue-500',
    hex: '#2563eb',
    ring: 'ring-blue-500/30',
  },
  purple: {
    bg: 'bg-purple-50 dark:bg-purple-950/50',
    text: 'text-purple-600 dark:text-purple-300',
    bar: 'bg-purple-600 dark:bg-purple-500',
    dot: 'bg-purple-500',
    hex: '#9333ea',
    ring: 'ring-purple-500/30',
  },
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-600 dark:text-amber-300',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
    hex: '#f59e0b',
    ring: 'ring-amber-500/30',
  },
  emerald: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-700 dark:text-emerald-300',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
    dot: 'bg-emerald-600',
    hex: '#059669',
    ring: 'ring-emerald-500/30',
  },
  rose: {
    bg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-600 dark:text-rose-300',
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
    hex: '#f43f5e',
    ring: 'ring-rose-500/30',
  },
  teal: {
    bg: 'bg-teal-50 dark:bg-teal-950/50',
    text: 'text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-500',
    dot: 'bg-teal-500',
    hex: '#14b8a6',
    ring: 'ring-teal-500/30',
  },
  indigo: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-600 dark:text-indigo-300',
    bar: 'bg-indigo-600 dark:bg-indigo-500',
    dot: 'bg-indigo-500',
    hex: '#4f46e5',
    ring: 'ring-indigo-500/30',
  },
  slate: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-600 dark:text-slate-300',
    bar: 'bg-slate-500',
    dot: 'bg-slate-500',
    hex: '#64748b',
    ring: 'ring-slate-500/30',
  },
};

export const CATEGORY_FALLBACK: Record<
  ExpenseCategory,
  { name: string; icon: string; tone: CategoryTone }
> = {
  rent: { name: 'Ijara to‘lovlari', icon: 'home_work', tone: 'blue' },
  salary: { name: 'Ish haqi va Avans', icon: 'badge', tone: 'purple' },
  utilities: { name: 'Kommunal to‘lovlar', icon: 'bolt', tone: 'amber' },
  inventory: { name: 'Tovar va Xaridlar', icon: 'inventory_2', tone: 'emerald' },
  marketing: { name: 'Reklama va Marketing', icon: 'campaign', tone: 'rose' },
  packaging: { name: 'Qadoqlash materiallari', icon: 'package_2', tone: 'teal' },
  sms: { name: 'SMS va Aloqa xizmati', icon: 'sms', tone: 'indigo' },
  other: { name: 'Boshqa xarajatlar', icon: 'more_horiz', tone: 'slate' },
};

export const PAYMENT_METHODS: {
  id: ExpensePaymentMethod;
  label: string;
  subtitle: string;
  icon: string;
}[] = [
  { id: 'Naqd', label: 'Naqd pul', subtitle: 'Kassa chiqimi', icon: 'payments' },
  { id: 'Karta', label: 'Karta (Humo)', subtitle: 'Korporativ', icon: 'credit_card' },
  { id: 'Hisob raqam', label: 'Hisob raqam', subtitle: 'Bank o‘tkazmasi', icon: 'account_balance' },
  { id: 'Click / Payme', label: 'Click / Payme', subtitle: 'Ilova orqali', icon: 'smartphone' },
];

export const resolveExpenseMeta = (
  expense: Pick<ExpenseItem, 'category' | 'categoryId' | 'categoryLabel'>,
  categories: ExpenseCategoryItem[]
) => {
  const matched =
    (expense.categoryId && categories.find((c) => c.id === expense.categoryId)) ||
    categories.find((c) => c.key === expense.category && !c.isArchived) ||
    categories.find((c) => c.key === expense.category);
  const fallback = CATEGORY_FALLBACK[expense.category] || CATEGORY_FALLBACK.other;
  const tone = matched?.tone || fallback.tone;
  return {
    name: expense.categoryLabel || matched?.name || fallback.name,
    icon: matched?.icon || fallback.icon,
    tone,
    style: TONE_STYLES[tone],
  };
};

export const countActiveExpenseFilters = (filters: ExpenseFilterState): number => {
  let count = 0;
  if (filters.categories.length > 0) count += 1;
  if (filters.datePreset !== 'all') count += 1;
  if (filters.minAmount.trim() || filters.maxAmount.trim()) count += 1;
  if (filters.status !== 'all') count += 1;
  if (filters.paymentMethods.length > 0) count += 1;
  if (filters.recurringFilter !== 'all') count += 1;
  if (filters.createdBy !== 'all') count += 1;
  if (filters.sortBy !== 'newest') count += 1;
  return count;
};

export const filterAndSortExpenses = (
  list: ExpenseItem[],
  filters: ExpenseFilterState,
  monthKey?: string,
  searchQuery?: string
): ExpenseItem[] => {
  const q = (searchQuery || '').trim().toLowerCase();
  const minVal = filters.minAmount ? Number(filters.minAmount.replace(/\D/g, '')) : null;
  const maxVal = filters.maxAmount ? Number(filters.maxAmount.replace(/\D/g, '')) : null;

  const filtered = list.filter((exp) => {
    const expMonth = exp.monthKey || '2025-02';
    const expStatus = exp.status || 'paid';

    if (filters.datePreset === 'all' && monthKey && expMonth !== monthKey) {
      return false;
    }
    if (filters.datePreset === 'today' && !exp.dateLabel.toLowerCase().includes('bugun')) {
      return false;
    }
    if (filters.datePreset === 'month' && expMonth !== '2025-02') {
      return false;
    }
    if (filters.datePreset === 'prev_month' && expMonth !== '2025-01') {
      return false;
    }
    if (filters.categories.length > 0 && !filters.categories.includes(exp.category)) {
      return false;
    }
    if (filters.status !== 'all' && expStatus !== filters.status) {
      return false;
    }
    if (
      filters.paymentMethods.length > 0 &&
      !filters.paymentMethods.includes(exp.paymentMethod)
    ) {
      return false;
    }
    if (filters.recurringFilter === 'recurring' && !exp.isRecurring) {
      return false;
    }
    if (filters.recurringFilter === 'one_time' && exp.isRecurring) {
      return false;
    }
    if (filters.createdBy !== 'all' && (exp.createdByName || '') !== filters.createdBy) {
      return false;
    }
    if (minVal !== null && !Number.isNaN(minVal) && exp.amount < minVal) {
      return false;
    }
    if (maxVal !== null && !Number.isNaN(maxVal) && maxVal > 0 && exp.amount > maxVal) {
      return false;
    }
    if (
      q &&
      !exp.title.toLowerCase().includes(q) &&
      !(exp.voucherNumber || '').toLowerCase().includes(q) &&
      !(exp.categoryLabel || '').toLowerCase().includes(q)
    ) {
      return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (filters.sortBy === 'amount_desc') {
    sorted.sort((a, b) => b.amount - a.amount);
  } else if (filters.sortBy === 'amount_asc') {
    sorted.sort((a, b) => a.amount - b.amount);
  } else if (filters.sortBy === 'oldest') {
    sorted.reverse();
  }
  return sorted;
};
