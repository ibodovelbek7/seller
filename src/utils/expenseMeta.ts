import type { ExpenseAuditEntryDto } from '../services/expensesApi';
import {
  ExpenseCategory,
  ExpenseCategoryItem,
  ExpenseFilterState,
  ExpenseItem,
  ExpensePaymentMethod,
  RecurringExpense,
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
    hex: '#0EA5E9',
    ring: 'ring-blue-500/30',
  },
  purple: {
    bg: 'bg-purple-50 dark:bg-purple-950/50',
    text: 'text-purple-600 dark:text-purple-300',
    bar: 'bg-purple-600 dark:bg-purple-500',
    dot: 'bg-purple-500',
    hex: '#8B5CF6',
    ring: 'ring-purple-500/30',
  },
  amber: {
    bg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-600 dark:text-amber-300',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
    hex: '#EAB308',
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
    hex: '#F97316',
    ring: 'ring-rose-500/30',
  },
  teal: {
    bg: 'bg-teal-50 dark:bg-teal-950/50',
    text: 'text-teal-700 dark:text-teal-300',
    bar: 'bg-teal-500',
    dot: 'bg-teal-500',
    hex: '#14B8A6',
    ring: 'ring-teal-500/30',
  },
  indigo: {
    bg: 'bg-indigo-50 dark:bg-indigo-950/50',
    text: 'text-indigo-600 dark:text-indigo-300',
    bar: 'bg-indigo-600 dark:bg-indigo-500',
    dot: 'bg-indigo-500',
    hex: '#4F46E5',
    ring: 'ring-indigo-500/30',
  },
  slate: {
    bg: 'bg-slate-100 dark:bg-slate-800',
    text: 'text-slate-600 dark:text-slate-300',
    bar: 'bg-slate-500',
    dot: 'bg-slate-500',
    hex: '#64748B',
    ring: 'ring-slate-500/30',
  },
};

export const CATEGORY_FALLBACK: Record<
  ExpenseCategory,
  { name: string; icon: string; tone: CategoryTone }
> = {
  rent: { name: 'Ijara', icon: 'home_work', tone: 'emerald' },
  salary: { name: 'Ish haqi', icon: 'badge', tone: 'purple' },
  utilities: { name: 'Kommunal to‘lovlar', icon: 'bolt', tone: 'amber' },
  inventory: { name: 'Tovar va Xaridlar', icon: 'inventory_2', tone: 'teal' },
  marketing: { name: 'Marketing', icon: 'campaign', tone: 'blue' },
  packaging: { name: 'Qadoqlash', icon: 'inventory_2', tone: 'teal' },
  sms: { name: 'Aloqa xizmati', icon: 'sms', tone: 'indigo' },
  logistics: { name: 'Logistika', icon: 'local_shipping', tone: 'rose' },
  equipment: { name: 'Jihozlar', icon: 'build', tone: 'slate' },
  other: { name: 'Boshqa', icon: 'receipt_long', tone: 'slate' },
};

export const PAYMENT_METHODS: {
  id: ExpensePaymentMethod;
  label: string;
  subtitle: string;
  icon: string;
}[] = [
  { id: 'cash', label: 'Naqd pul', subtitle: 'Kassa chiqimi', icon: 'payments' },
  { id: 'card', label: 'Karta', subtitle: 'Plastik karta', icon: 'credit_card' },
  { id: 'bank_transfer', label: 'Hisob raqam', subtitle: 'Bank o‘tkazmasi', icon: 'account_balance' },
  { id: 'click', label: 'Click', subtitle: 'Click ilovasi', icon: 'smartphone' },
  { id: 'payme', label: 'Payme', subtitle: 'Payme ilovasi', icon: 'qr_code_2' },
  { id: 'other', label: 'Boshqa', subtitle: 'Boshqa usul', icon: 'more_horiz' },
];

export const UZ_MONTH_NAMES = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentyabr',
  'Oktyabr',
  'Noyabr',
  'Dekabr',
];

export function getTashkentTodayIso(now: Date = new Date()): string {
  const tashkentMs = now.getTime() + 5 * 3600 * 1000;
  return new Date(tashkentMs).toISOString().slice(0, 10);
}

export function getTashkentMonthKey(now: Date = new Date()): string {
  return getTashkentTodayIso(now).slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const y = Number(yStr);
  const m = Number(mStr);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) {
    return monthKey;
  }
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getMonthRange(monthKey: string): { from: string; to: string } | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  if (month < 1 || month > 12) return null;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return {
    from: `${match[1]}-${match[2]}-01`,
    to: `${match[1]}-${match[2]}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function formatMonthLabelUz(yearOrKey: number | string, month?: number): string {
  let y = 0;
  let m = 0;
  if (typeof yearOrKey === 'string') {
    const match = /^(\d{4})-(\d{2})$/.exec(yearOrKey.trim());
    if (!match) return yearOrKey;
    y = Number(match[1]);
    m = Number(match[2]);
  } else {
    y = yearOrKey;
    m = month ?? 1;
  }
  const name = UZ_MONTH_NAMES[m - 1];
  if (!name) return `${y}-${String(m).padStart(2, '0')}`;
  return `${name} ${y}`;
}

export function addDaysIso(isoDate: string, days: number): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate.trim());
  if (!match) return isoDate;
  const dt = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days));
  return dt.toISOString().slice(0, 10);
}

export function computeDaysRemainingTashkent(
  dueIso: string | null | undefined,
  todayIso: string = getTashkentTodayIso()
): number {
  if (!dueIso) return 0;
  const dueMs = Date.parse(`${dueIso.slice(0, 10)}T00:00:00Z`);
  const todayMs = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(dueMs) || !Number.isFinite(todayMs)) return 0;
  return Math.round((dueMs - todayMs) / 86400000);
}

export function computeMonthlyEquivalent(
  amount: number,
  frequency: 'daily' | 'weekly' | 'monthly' | 'yearly'
): number {
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  switch (frequency) {
    case 'daily':
      return Math.round((amount * 365.2425) / 12);
    case 'weekly':
      return Math.round((amount * 52) / 12);
    case 'yearly':
      return Math.round(amount / 12);
    default:
      return Math.round(amount);
  }
}

export function getFrequencyLabelUz(frequency: string | null | undefined): string {
  switch (frequency) {
    case 'daily':
      return 'Kunlik';
    case 'weekly':
      return 'Haftalik';
    case 'yearly':
      return 'Yillik';
    case 'monthly':
    default:
      return 'Oylik';
  }
}

export function getPaymentMethodLabel(method: ExpensePaymentMethod | string | null | undefined): string {
  if (!method) return 'Ko‘rsatilmagan';
  const found = PAYMENT_METHODS.find((m) => m.id === method);
  if (found) return found.label;
  return String(method);
}

export function hexToCategoryTone(hex?: string | null): CategoryTone {
  const c = (hex || '').trim().toUpperCase();
  if (!c) return 'slate';
  if (c === '#059669' || c === '#10B981' || c === '#16A34A') return 'emerald';
  if (c === '#EAB308' || c === '#F59E0B' || c === '#D97706' || c === '#A16207') return 'amber';
  if (c === '#8B5CF6' || c === '#9333EA' || c === '#7C3AED') return 'purple';
  if (c === '#0EA5E9' || c === '#2563EB' || c === '#3B82F6') return 'blue';
  if (c === '#F97316' || c === '#F43F5E' || c === '#EF4444' || c === '#DC2626') return 'rose';
  if (c === '#14B8A6' || c === '#0D9488') return 'teal';
  if (c === '#4F46E5' || c === '#6366F1') return 'indigo';
  return 'slate';
}

export function isValidHexColor(color: string): boolean {
  return /^#[0-9a-fA-F]{6}$/.test(color.trim());
}

export function isValidMaterialIcon(icon: string): boolean {
  return /^[a-z0-9_]{1,64}$/.test(icon.trim());
}

export function isValidHttpUrl(value: string): boolean {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 2000) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function guessExpenseCategoryKey(name: string, icon?: string): ExpenseCategory {
  const l = name.toLowerCase();
  if (l.includes('ijara') || l.includes('аренд') || l.includes('rent') || icon === 'home_work') {
    return 'rent';
  }
  if (l.includes('ish haqi') || l.includes('maosh') || l.includes('зарплат') || l.includes('salary') || icon === 'badge') {
    return 'salary';
  }
  if (l.includes('kommunal') || l.includes('коммунал') || l.includes('utilit') || l.includes('elektr') || l.includes('gaz') || icon === 'bolt') {
    return 'utilities';
  }
  if (l.includes('market') || l.includes('reklama') || l.includes('маркет') || icon === 'campaign') {
    return 'marketing';
  }
  if (l.includes('qadoq') || l.includes('упаков') || l.includes('packag') || icon === 'inventory_2' || icon === 'package_2') {
    return 'packaging';
  }
  if (l.includes('logist') || l.includes('логист') || l.includes('yetkaz') || icon === 'local_shipping') {
    return 'logistics';
  }
  if (l.includes('jihoz') || l.includes('оборуд') || l.includes('equip') || icon === 'build') {
    return 'equipment';
  }
  if (l.includes('tovar') || l.includes('xarid') || l.includes('ombor')) return 'inventory';
  if (l.includes('sms') || l.includes('aloqa')) return 'sms';
  return 'other';
}

export function isSalaryCategory(
  cat?: Pick<ExpenseCategoryItem, 'key' | 'name' | 'icon'> | null
): boolean {
  if (!cat) return false;
  return cat.key === 'salary' || guessExpenseCategoryKey(cat.name, cat.icon) === 'salary';
}

export const resolveExpenseMeta = (
  expense: Pick<ExpenseItem, 'category' | 'categoryId' | 'categoryLabel' | 'colorHex'>,
  categories: ExpenseCategoryItem[]
) => {
  const matched =
    (expense.categoryId && categories.find((c) => c.id === expense.categoryId)) ||
    categories.find((c) => c.key === expense.category && !c.isArchived) ||
    categories.find((c) => c.key === expense.category);
  const fallback = CATEGORY_FALLBACK[expense.category] || CATEGORY_FALLBACK.other;
  const tone =
    matched?.tone ||
    (expense.colorHex ? hexToCategoryTone(expense.colorHex) : fallback.tone);
  return {
    name: expense.categoryLabel || matched?.name || fallback.name,
    icon: matched?.icon || fallback.icon,
    tone,
    colorHex: expense.colorHex || matched?.colorHex || TONE_STYLES[tone].hex,
    style: TONE_STYLES[tone],
  };
};

export const countActiveExpenseFilters = (filters: ExpenseFilterState): number => {
  let count = 0;
  if (filters.categoryIds.length > 0) count += 1;
  if (filters.datePreset !== 'all') count += 1;
  if (filters.minAmount.trim() || filters.maxAmount.trim()) count += 1;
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
  searchQuery?: string,
  todayIso: string = getTashkentTodayIso()
): ExpenseItem[] => {
  const q = (searchQuery || '').trim().toLowerCase();
  const minVal = filters.minAmount.trim() ? Number(filters.minAmount.replace(/[^\d.]/g, '')) : null;
  const maxVal = filters.maxAmount.trim() ? Number(filters.maxAmount.replace(/[^\d.]/g, '')) : null;
  const currentMonth = todayIso.slice(0, 7);
  const prevMonth = shiftMonthKey(currentMonth, -1);
  const weekFrom = addDaysIso(todayIso, -6);

  const filtered = list.filter((exp) => {
    const expDate = exp.expenseDateIso || (exp.monthKey ? `${exp.monthKey}-01` : '');
    const expMonth = exp.monthKey || (expDate ? expDate.slice(0, 7) : '');

    if (filters.datePreset === 'all' && monthKey && expMonth && expMonth !== monthKey) {
      return false;
    }
    if (filters.datePreset === 'today' && expDate !== todayIso) {
      return false;
    }
    if (filters.datePreset === 'week' && (!expDate || expDate < weekFrom || expDate > todayIso)) {
      return false;
    }
    if (filters.datePreset === 'month' && expMonth !== currentMonth) {
      return false;
    }
    if (filters.datePreset === 'prev_month' && expMonth !== prevMonth) {
      return false;
    }
    if (filters.datePreset === 'custom') {
      if (filters.startDate && (!expDate || expDate < filters.startDate)) return false;
      if (filters.endDate && (!expDate || expDate > filters.endDate)) return false;
    }
    if (filters.categoryIds.length > 0) {
      const idMatch = exp.categoryId && filters.categoryIds.includes(exp.categoryId);
      if (!idMatch) return false;
    }
    if (filters.paymentMethods.length > 0) {
      if (!exp.paymentMethod || !filters.paymentMethods.includes(exp.paymentMethod)) {
        return false;
      }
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
    if (minVal !== null && Number.isFinite(minVal) && exp.amount < minVal) {
      return false;
    }
    if (maxVal !== null && Number.isFinite(maxVal) && maxVal > 0 && exp.amount > maxVal) {
      return false;
    }
    if (
      q &&
      !exp.title.toLowerCase().includes(q) &&
      !(exp.note || '').toLowerCase().includes(q) &&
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
    sorted.sort((a, b) => (a.expenseDateIso || '').localeCompare(b.expenseDateIso || '') || Number(a.id) - Number(b.id));
  } else {
    sorted.sort((a, b) => (b.expenseDateIso || '').localeCompare(a.expenseDateIso || '') || Number(b.id) - Number(a.id));
  }
  return sorted;
};

const AUDIT_ACTION_LABELS: Record<string, string> = {
  create: 'Yaratildi',
  update: 'Tahrirlandi',
  delete: 'O‘chirildi',
  activate: 'Faollashtirildi',
  deactivate: 'To‘xtatildi',
  pay: 'To‘lov qayd etildi',
  cancel: 'Bekor qilindi',
};

const AUDIT_FIELD_LABELS: Record<string, string> = {
  title: 'Nomi',
  amount: 'Summa',
  category_id: 'Kategoriya',
  payment_method: 'To‘lov usuli',
  expense_date: 'Sana',
  next_due_date: 'Keyingi sana',
  end_date: 'Tugash sanasi',
  frequency: 'Davriylik',
  auto_create: 'Avto-yaratish',
  is_active: 'Holat',
  note: 'Izoh',
  receipt_url: 'Hujjat havolasi',
  is_recurring: 'Takroriylik',
};

export function getAuditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] || action;
}

function formatAuditValue(field: string, value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (field === 'payment_method') return getPaymentMethodLabel(String(value));
  if (field === 'frequency') return getFrequencyLabelUz(String(value));
  if (typeof value === 'boolean') return value ? 'Ha' : 'Yo‘q';
  return String(value);
}

export function formatAuditEntrySummary(entry: ExpenseAuditEntryDto): string {
  const parts = Object.entries(entry.changes || {}).map(([field, diff]) => {
    const label = AUDIT_FIELD_LABELS[field] || field;
    const oldText = formatAuditValue(field, diff?.old);
    const newText = formatAuditValue(field, diff?.new);
    return `${label}: ${oldText} → ${newText}`;
  });
  if (entry.reason) {
    parts.push(`Sabab: ${entry.reason}`);
  }
  return parts.join(' • ') || getAuditActionLabel(entry.action);
}

function escapeCsvCell(val: string | number | null | undefined): string {
  const s = val === null || val === undefined ? '' : String(val);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildExpensesCsv(items: ExpenseItem[]): string {
  const header = ['ID', 'Nomi', 'Kategoriya', 'Summa (UZS)', 'To‘lov usuli', 'Sana', 'Takroriy', 'Yaratgan', 'Izoh'];
  const rows = items.map((e) => [
    e.id,
    e.title,
    e.categoryLabel || '',
    e.amount,
    getPaymentMethodLabel(e.paymentMethod),
    e.expenseDateIso || e.dateLabel,
    e.isRecurring ? 'Ha' : 'Yo‘q',
    e.createdByName || '',
    e.note || '',
  ]);
  return '\uFEFF' + [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
}

export function buildRecurringIcs(items: RecurringExpense[], storeName: string): string {
  const active = items.filter((r) => r.isActive && /^\d{4}-\d{2}-\d{2}$/.test(r.nextDueDateIso));
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Olibkel//Seller Expenses//UZ',
    `X-WR-CALNAME:${storeName} Doimiy Xarajatlari`,
  ];
  for (const item of active) {
    const dt = item.nextDueDateIso.replace(/-/g, '');
    const freqMap: Record<RecurringExpense['cycle'], string> = {
      daily: 'DAILY',
      weekly: 'WEEKLY',
      monthly: 'MONTHLY',
      yearly: 'YEARLY',
    };
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:recurring-${item.id}@olibkel`);
    lines.push(`DTSTART;VALUE=DATE:${dt}`);
    lines.push(`RRULE:FREQ=${freqMap[item.cycle] || 'MONTHLY'}`);
    lines.push(`SUMMARY:${item.title} (${item.amount} UZS)`);
    lines.push(`DESCRIPTION:${item.categoryLabel} · ${getPaymentMethodLabel(item.paymentMethod)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}
