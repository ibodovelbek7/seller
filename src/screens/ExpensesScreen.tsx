import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { DEFAULT_EXPENSE_FILTERS, mapExpenseDtoToItem, useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import {
  ExpenseAnalyticsDto,
  ExpenseMonthDto,
  ExpensePaginationDto,
  expensesApi,
} from '../services/expensesApi';
import { ExpenseItem } from '../types';
import {
  addDaysIso,
  buildExpensesCsv,
  countActiveExpenseFilters,
  filterAndSortExpenses,
  formatMonthLabelUz,
  getMonthRange,
  getPaymentMethodLabel,
  getTashkentMonthKey,
  getTashkentTodayIso,
  resolveExpenseMeta,
  shiftMonthKey,
} from '../utils/expenseMeta';
import {
  NormalizedExpenseObligations,
  normalizeExpenseObligations,
} from '../utils/reportNormalizers';

export const ExpensesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    recurringExpenses,
    expenseFilters,
    setExpenseFilterOpen,
    resetExpenseFilters,
    refreshExpenses,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const currentTashkentMonth = getTashkentMonthKey();
  const todayIso = getTashkentTodayIso();

  const [months, setMonths] = useState<ExpenseMonthDto[]>([]);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(currentTashkentMonth);
  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState<ExpenseItem[]>([]);
  const [summary, setSummary] = useState<{
    total_expense_amount: number;
    transactions_count: number;
    this_month_amount: number;
    recurring_monthly_total: number;
    currency: string;
  } | null>(null);
  const [pagination, setPagination] = useState<ExpensePaginationDto | null>(null);
  const [analytics, setAnalytics] = useState<ExpenseAnalyticsDto | null>(null);
  const [obligations, setObligations] = useState<NormalizedExpenseObligations | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const t = window.setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 280);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    setPage(1);
  }, [expenseFilters, selectedMonthKey, store?.id]);

  // Load months + categories/recurring if needed
  useEffect(() => {
    if (!store?.id) return;
    let cancelled = false;
    void (async () => {
      try {
        const [monthsRes] = await Promise.all([
          expensesApi.getMonths(store.id),
          expenseCategories.length === 0 ? refreshExpenses(store.id) : Promise.resolve(),
        ]);
        if (cancelled) return;
        const list = monthsRes.items || [];
        setMonths(list);
        if (list.length > 0) {
          const cur =
            list.find((m) => m.is_current) ||
            (monthsRes.current
              ? {
                  year: monthsRes.current.year,
                  month: monthsRes.current.month,
                }
              : list[0]);
          const key = `${cur.year}-${String(cur.month).padStart(2, '0')}`;
          setSelectedMonthKey((prev) => {
            const exists = list.some(
              (m) => `${m.year}-${String(m.month).padStart(2, '0')}` === prev
            );
            return exists ? prev : key;
          });
        }
      } catch {
        // Fallback to current Tashkent month if months endpoint fails
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [store?.id]);

  const effectiveDateBounds = useMemo(() => {
    const tToday = getTashkentTodayIso();
    switch (expenseFilters.datePreset) {
      case 'today':
        return { from: tToday, to: tToday };
      case 'week':
        return { from: addDaysIso(tToday, -6), to: tToday };
      case 'month':
        return getMonthRange(tToday.slice(0, 7));
      case 'prev_month':
        return getMonthRange(shiftMonthKey(tToday.slice(0, 7), -1));
      case 'custom':
        return {
          from: expenseFilters.startDate || undefined,
          to: expenseFilters.endDate || undefined,
        };
      case 'all':
      default:
        return getMonthRange(selectedMonthKey);
    }
  }, [expenseFilters.datePreset, expenseFilters.startDate, expenseFilters.endDate, selectedMonthKey]);

  const loadData = useCallback(async () => {
    if (!store?.id) return;
    setLoading(true);
    setError(null);
    try {
      const singleCatId =
        expenseFilters.categoryIds.length === 1
          ? Number(expenseFilters.categoryIds[0])
          : 'all';
      const singlePayMethod =
        expenseFilters.paymentMethods.length === 1
          ? expenseFilters.paymentMethods[0]
          : 'all';

      const from = effectiveDateBounds?.from;
      const to = effectiveDateBounds?.to;

      const [listRes, analyticsRes, obligationsRes] = await Promise.allSettled([
        expensesApi.getExpenses(store.id, {
          search: debouncedSearch || undefined,
          category_id: Number.isFinite(singleCatId) ? singleCatId : 'all',
          payment_method: singlePayMethod,
          from,
          to,
          page,
          limit: 20,
        }),
        from && to
          ? expensesApi.getAnalytics(store.id, { from, to })
          : expensesApi.getAnalytics(store.id, { period: 'month' }),
        expensesApi.getObligations(store.id, { month: selectedMonthKey }),
      ]);

      if (listRes.status === 'rejected') {
        throw listRes.reason;
      }

      const mapped = (listRes.value.items || []).map((dto) => mapExpenseDtoToItem(dto, store.id));
      setItems(mapped);
      setSummary(listRes.value.summary);
      setPagination(listRes.value.pagination);

      if (analyticsRes.status === 'fulfilled') {
        setAnalytics(analyticsRes.value);
      }
      if (obligationsRes.status === 'fulfilled') {
        setObligations(normalizeExpenseObligations(obligationsRes.value));
      }
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Xarajatlarni yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [
    store?.id,
    debouncedSearch,
    expenseFilters.categoryIds,
    expenseFilters.paymentMethods,
    effectiveDateBounds,
    page,
    selectedMonthKey,
  ]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Client-side refinement for multi-select categories/methods, amount range, actor, and sort order
  const visibleExpenses = useMemo(() => {
    const refinedFilters = {
      ...DEFAULT_EXPENSE_FILTERS,
      ...expenseFilters,
      // Date & search were already sent to server; pass datePreset 'all' here without month clamp so server page isn't re-dropped
      datePreset: 'all' as const,
    };
    return filterAndSortExpenses(items, refinedFilters, undefined, undefined, todayIso);
  }, [items, expenseFilters, todayIso]);

  const monthOptions = useMemo(() => {
    if (months.length > 0) {
      return months.map((m) => ({
        key: `${m.year}-${String(m.month).padStart(2, '0')}`,
        label: formatMonthLabelUz(m.year, m.month),
        total: m.total_amount,
        count: m.transactions_count,
      }));
    }
    return [
      {
        key: selectedMonthKey,
        label: formatMonthLabelUz(selectedMonthKey),
        total: summary?.this_month_amount ?? 0,
        count: summary?.transactions_count ?? 0,
      },
    ];
  }, [months, selectedMonthKey, summary]);

  const activeMonthIdx = monthOptions.findIndex((m) => m.key === selectedMonthKey);
  const activeMonthLabel =
    monthOptions[activeMonthIdx]?.label || formatMonthLabelUz(selectedMonthKey);

  const handleMonthStep = (delta: number) => {
    // months list is newest-first: delta -1 moves older (+1 index), delta +1 moves newer (-1 index)
    if (activeMonthIdx !== -1 && months.length > 0) {
      const targetIdx = activeMonthIdx - delta;
      if (targetIdx >= 0 && targetIdx < monthOptions.length) {
        setSelectedMonthKey(monthOptions[targetIdx].key);
      }
      return;
    }
    const next = shiftMonthKey(selectedMonthKey, delta);
    if (next <= currentTashkentMonth) {
      setSelectedMonthKey(next);
    }
  };

  const canStepPrev =
    activeMonthIdx !== -1 && months.length > 0
      ? activeMonthIdx < monthOptions.length - 1
      : true;
  const canStepNext =
    activeMonthIdx !== -1 && months.length > 0
      ? activeMonthIdx > 0
      : selectedMonthKey < currentTashkentMonth;

  const activeFilterCount = countActiveExpenseFilters(expenseFilters);
  const activeRecurringCount = useMemo(
    () => (store ? recurringExpenses.filter((r) => r.storeId === store.id && r.isActive).length : 0),
    [recurringExpenses, store]
  );

  const todayExpenses = useMemo(
    () => visibleExpenses.filter((e) => e.expenseDateIso === todayIso),
    [visibleExpenses, todayIso]
  );
  const earlierExpenses = useMemo(
    () => visibleExpenses.filter((e) => e.expenseDateIso !== todayIso),
    [visibleExpenses, todayIso]
  );

  const categoryBreakdown = useMemo(() => {
    if (analytics && analytics.by_category.length > 0) {
      return analytics.by_category.map((c) => ({
        key: String(c.category_id),
        name: c.name,
        amount: c.amount,
        pct: Math.round(c.percentage),
        color: c.color || '#64748B',
      }));
    }
    const total = visibleExpenses.reduce((s, e) => s + e.amount, 0);
    const map = new Map<string, { key: string; name: string; amount: number; color: string }>();
    visibleExpenses.forEach((exp) => {
      const meta = resolveExpenseMeta(exp, expenseCategories);
      const key = exp.categoryId || exp.category;
      const cur = map.get(key);
      if (cur) cur.amount += exp.amount;
      else map.set(key, { key, name: meta.name, amount: exp.amount, color: meta.colorHex });
    });
    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: total > 0 ? Math.round((item.amount / total) * 100) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [analytics, visibleExpenses, expenseCategories]);

  const handleExportCsv = () => {
    if (visibleExpenses.length === 0) {
      showToast('Eksport qilish uchun xarajatlar mavjud emas', 'info');
      return;
    }
    const csv = buildExpensesCsv(visibleExpenses);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `xarajatlar-${selectedMonthKey}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`${activeMonthLabel} xarajatlari CSV faylga yuklandi`, 'download');
  };

  const renderExpenseCard = (exp: ExpenseItem) => {
    const meta = resolveExpenseMeta(exp, expenseCategories);
    return (
      <div
        key={exp.id}
        onClick={() => navigate('expense-detail', { expenseId: exp.id })}
        className="rounded-2xl p-4 bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 hover:border-primary/40 transition-all cursor-pointer active:scale-[0.995]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.style.bg} ${meta.style.text}`}
            >
              <span className="material-symbols-outlined text-[22px]">{meta.icon}</span>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h4 className="text-sm font-bold text-on-surface dark:text-white truncate max-w-[230px] sm:max-w-none">
                  {exp.title}
                </h4>
                {exp.isRecurring && (
                  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 dark:text-indigo-300">
                    <span className="material-symbols-outlined text-[13px]">event_repeat</span>
                    Takroriy
                  </span>
                )}
              </div>
              <div className="text-xs text-outline flex items-center gap-1.5 flex-wrap mt-0.5">
                <span className="font-medium text-on-surface-variant dark:text-slate-300">
                  {meta.name}
                </span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{exp.dateLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{getPaymentMethodLabel(exp.paymentMethod)}</span>
                {exp.voucherNumber && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px]">{exp.voucherNumber}</span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="text-right shrink-0">
            <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
              {formatSum(exp.amount)} <span className="text-[11px] font-normal">so‘m</span>
            </div>
            {exp.staffName && (
              <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 mt-1 truncate max-w-[160px]">
                Kimga: {exp.staffName}
              </div>
            )}
            {exp.createdByName && (
              <div className="text-[11px] text-outline mt-1 truncate max-w-[140px]">
                Kiritdi: {exp.createdByName}
              </div>
            )}
          </div>
        </div>

        {(exp.note || exp.receiptUrl) && (
          <div className="mt-2.5 pt-2 border-t border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-2 text-[11px] text-outline">
            <span className="truncate">{exp.note || ''}</span>
            {exp.receiptUrl && (
              <span className="inline-flex items-center gap-1 text-primary font-semibold shrink-0">
                <span className="material-symbols-outlined text-[13px]">attach_file</span>
                Hujjat bor
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const diffPct = analytics?.previous_period_diff_percent;

  return (
    <AppShell
      mode="stack"
      title="Do‘kon Xarajatlari"
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpenseFilterOpen(true)}
            aria-label="Xarajatlarni filtrlash"
            className="relative h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer hover:bg-surface-container transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span className="hidden sm:inline">Filtr</span>
            {activeFilterCount > 0 && (
              <span className="font-bold text-primary tabular-nums">({activeFilterCount})</span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('add-expense')}
            className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-primary/90 transition-colors whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span className="hidden sm:inline">Yangi xarajat</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-10">
        {/* Top Row: Month Stepper & Module Nav */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center justify-between gap-2 bg-surface-container-lowest dark:bg-slate-900 px-3 py-2 rounded-2xl border border-surface-container/60 dark:border-slate-800">
            <button
              type="button"
              onClick={() => handleMonthStep(-1)}
              disabled={!canStepPrev}
              aria-label="Oldingi oy"
              className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white disabled:opacity-35 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_left</span>
            </button>
            <div className="flex items-center gap-2 px-2">
              <span className="material-symbols-outlined text-primary text-[18px]">
                calendar_month
              </span>
              <span className="text-sm font-bold text-on-surface dark:text-white">
                {activeMonthLabel}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleMonthStep(1)}
              disabled={!canStepNext}
              aria-label="Keyingi oy"
              className="w-8 h-8 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface dark:text-white disabled:opacity-35 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
            <button
              type="button"
              onClick={() => {
                resetExpenseFilters();
                setSearchInput('');
              }}
              className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              Ro‘yxat ({pagination?.total_items ?? visibleExpenses.length})
            </button>
            <button
              type="button"
              onClick={() => navigate('recurring-expenses')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">
                event_repeat
              </span>
              Takroriy ({activeRecurringCount})
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-obligations', { storeId: store?.id })}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400">
                event_note
              </span>
              Majburiyatlar
              {obligations && obligations.summary.openCount > 0 && (
                <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                  ({obligations.summary.openCount})
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-categories')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">
                category
              </span>
              Kategoriyalar
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-analytics')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[16px] text-blue-600 dark:text-blue-400">
                monitoring
              </span>
              Tahlil va Grafik
            </button>
          </div>
        </div>

        {/* Real Obligations Alert Banner (§20) */}
        {obligations &&
          (obligations.summary.overdueCount > 0 || obligations.summary.soonCount > 0) && (
            <button
              type="button"
              onClick={() => navigate('expense-obligations', { storeId: store?.id })}
              className="w-full text-left bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-100/70 dark:hover:bg-amber-950/50 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">notifications_active</span>
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                    Oylik majburiyatlar · {obligations.summary.openCount} ta ochiq to‘lov
                    {obligations.summary.overdueCount > 0 &&
                      ` (${obligations.summary.overdueCount} ta muddati o‘tgan)`}
                  </div>
                  <p className="text-xs text-amber-800/85 dark:text-amber-300/85 truncate mt-0.5 tabular-nums">
                    Qoldiq jami: {formatSum(obligations.summary.openTotal)} so‘m · Yaqin 7 kunda:{' '}
                    {obligations.summary.soonCount} ta ({formatSum(obligations.summary.soonTotal)}{' '}
                    so‘m)
                  </p>
                </div>
              </div>
              <span className="material-symbols-outlined text-amber-700 dark:text-amber-300 text-[20px] shrink-0">
                arrow_forward_ios
              </span>
            </button>
          )}

        {error && <ErrorRetryBanner message={error} onRetry={() => void loadData()} />}

        {/* 2-Column KPI Bento Grid + Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="col-span-2 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-outline">
                  {store?.name || 'Do‘kon'} · {activeMonthLabel}
                </span>
                {diffPct !== null && diffPct !== undefined && (
                  <span
                    className={`inline-flex items-center gap-1 text-xs font-bold tabular-nums ${
                      diffPct <= 0
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-rose-600 dark:text-rose-400'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">
                      {diffPct <= 0 ? 'trending_down' : 'trending_up'}
                    </span>
                    {diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`} oldingi davrga nisbatan
                  </span>
                )}
              </div>

              <div className="text-3xl font-extrabold text-on-surface dark:text-white tracking-tight tabular-nums">
                {formatSum(summary?.total_expense_amount ?? 0)}{' '}
                <span className="text-sm font-medium text-outline">
                  so‘m
                </span>
              </div>
              <div className="text-xs text-outline tabular-nums">
                Filtrlangan natija bo‘yicha {summary?.transactions_count ?? 0} ta xarajat yozuvi
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
              <div className="text-xs text-outline">Joriy oy (Toshkent)</div>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-1.5 tabular-nums">
                {formatSum(summary?.this_month_amount ?? 0)}{' '}
                <span className="text-xs font-normal text-outline">so‘m</span>
              </div>
              <div className="text-[11px] text-outline mt-0.5">
                {formatMonthLabelUz(currentTashkentMonth)}
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
              <div className="text-xs text-outline">Takroriy oylik reja</div>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-1.5 tabular-nums">
                {formatSum(summary?.recurring_monthly_total ?? 0)}{' '}
                <span className="text-xs font-normal text-outline">so‘m</span>
              </div>
              <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                {activeRecurringCount} ta faol shablon ekvivalenti
              </div>
            </div>
          </div>

          {/* Right: Server Category Breakdown */}
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Kategoriyalar bo‘yicha taqsimot
                </h3>
                <p className="text-xs text-outline mt-0.5">
                  {activeMonthLabel} xarajatlari ulushi
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('expense-analytics')}
                className="text-xs font-bold text-primary flex items-center gap-0.5 cursor-pointer hover:underline whitespace-nowrap"
              >
                Batafsil
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </button>
            </div>

            <div className="h-3 w-full rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex gap-0.5">
              {categoryBreakdown.length === 0 ? (
                <div className="h-full w-full bg-surface-container dark:bg-slate-800" />
              ) : (
                categoryBreakdown.map((item) => (
                  <div
                    key={item.key}
                    className="h-full transition-all"
                    style={{
                      width: `${Math.max(3, item.pct)}%`,
                      backgroundColor: item.color,
                    }}
                    title={`${item.name}: ${formatSum(item.amount)} so‘m`}
                  />
                ))
              )}
            </div>

            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-outline">Ushbu davr uchun kategoriya ma’lumoti yo‘q.</p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
                {categoryBreakdown.slice(0, 6).map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-on-surface-variant dark:text-slate-300 font-medium">
                        {item.name}
                      </span>
                    </div>
                    <div className="font-bold text-on-surface dark:text-white tabular-nums shrink-0">
                      {formatSum(item.amount)}{' '}
                      <span className="text-outline font-normal">({item.pct}%)</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Search & Clear Filters */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Xarajat nomi yoki izohi bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetExpenseFilters}
              className="h-11 px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <span className="material-symbols-outlined text-[17px]">filter_alt_off</span>
              Filtrlarni tozalash ({activeFilterCount})
            </button>
          )}
        </div>

        {/* Expenses List */}
        {loading ? (
          <ListRowSkeleton rows={4} />
        ) : visibleExpenses.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-container dark:bg-slate-800 text-outline flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[24px]">receipt_long</span>
            </div>
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Bu davr yoki filtr bo‘yicha xarajatlar topilmadi
            </h3>
            <p className="text-xs text-outline max-w-sm mx-auto">
              Boshqa oyni tanlang, filtrlarni tozalang yoki yangi xarajat yozuvini qo‘shing.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {(activeFilterCount > 0 || searchInput) && (
                <button
                  type="button"
                  onClick={() => {
                    resetExpenseFilters();
                    setSearchInput('');
                  }}
                  className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
                >
                  Tozalash
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('add-expense')}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                + Yangi xarajat
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-5">
            {todayExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-outline flex items-center gap-1.5">
                  Bugungi xarajatlar ({todayExpenses.length})
                </h3>
                <div className="space-y-2.5">{todayExpenses.map(renderExpenseCard)}</div>
              </section>
            )}

            {earlierExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-outline flex items-center gap-1.5">
                  {todayExpenses.length > 0 ? 'Oldingi kunlar' : 'Xarajat yozuvlari'} (
                  {earlierExpenses.length})
                </h3>
                <div className="space-y-2.5">{earlierExpenses.map(renderExpenseCard)}</div>
              </section>
            )}

            {pagination && pagination.total_pages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-surface-container dark:border-slate-800">
                <span className="text-xs text-outline tabular-nums">
                  Sahifa {pagination.current_page} / {pagination.total_pages} · Jami{' '}
                  {pagination.total_items} ta yozuv
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Avvalgi
                  </button>
                  <button
                    type="button"
                    disabled={!pagination.has_next}
                    onClick={() => setPage((p) => p + 1)}
                    className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    Keyingi
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Export CSV */}
        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full h-11 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-2 cursor-pointer hover:border-primary/50 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">download</span>
          Joriy ro‘yxatni CSV formatida yuklab olish
        </button>
      </div>

      {/* Mobile Floating Add Button */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={() => navigate('add-expense')}
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Yangi xarajat qo‘shish</span>
        </button>
      </div>
    </AppShell>
  );
};
