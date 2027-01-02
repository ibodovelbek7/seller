import React, { useEffect, useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ExportButtons } from '../components/ExportButtons';
import { Pager } from '../components/Pager';
import { ListRowSkeleton } from '../components/Skeleton';
import { mapExpenseDtoToItem, useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useServerData } from '../hooks/useServerData';
import { expensesApi } from '../services/expensesApi';
import { ExpenseItem } from '../types';
import {
  comparisonText,
  countActiveExpenseFilters,
  expenseDateRange,
  expenseFilterQuery,
  formatMonthLabelUz,
  getPaymentMethodLabel,
  getTashkentMonthKey,
  getTashkentTodayIso,
  resolveExpenseMeta,
  shiftMonthKey,
} from '../utils/expenseMeta';
import { normalizeExpenseObligations } from '../utils/reportNormalizers';
import { monthOrYear, recallRange, rememberRange } from '../utils/screenRange';

export const ExpensesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    recurringSummary,
    expenseFilters,
    setExpenseFilterOpen,
    resetExpenseFilters,
    refreshExpenses,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const currentTashkentMonth = getTashkentMonthKey();
  const todayIso = getTashkentTodayIso();

  // Boshqa sahifadan davr bilan kelinsa shu davr turadi; oy yoki sana filtri almashsa o‘rnini bo‘shatadi.
  const filterDates = [expenseFilters.datePreset, expenseFilters.startDate, expenseFilters.endDate].join('|');
  const [opened, setOpened] = useState(() => {
    const range = recallRange('expenses');
    return range && { ...range, filterDates };
  });
  const exact = opened?.filterDates === filterDates ? opened : null;
  const openedMonth = monthOrYear(exact);
  const openedMonthKey =
    openedMonth && openedMonth.month !== 'all'
      ? `${openedMonth.year}-${String(openedMonth.month).padStart(2, '0')}`
      : null;
  const [pickedMonthKey, setPickedMonthKey] = useState<string>(openedMonthKey ?? currentTashkentMonth);
  const setSelectedMonthKey = (key: string) => {
    setOpened(null);
    setPickedMonthKey(key);
  };
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput.trim(), 280);

  const { data: monthsData } = useServerData(
    store?.id ? store.id : null,
    (signal) => expensesApi.getMonths(store!.id, signal)
  );
  const months = useMemo(() => monthsData?.items ?? [], [monthsData]);
  const monthKeys = months.map((m) => `${m.year}-${String(m.month).padStart(2, '0')}`);
  // Do‘kon almashsa, unda yo‘q oy tanlangan bo‘lib qolmasin.
  const selectedMonthKey =
    monthKeys.length === 0 || monthKeys.includes(pickedMonthKey) || openedMonthKey === pickedMonthKey ? pickedMonthKey : currentTashkentMonth;

  useEffect(() => {
    if (store?.id && expenseCategories.length === 0) void refreshExpenses(store.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store?.id]);

  // Ro‘yxat, tahlil va eksport bitta filtrdan foydalanadi, hammasi serverda qo‘llanadi.
  const range = exact
    ? { from: exact.from, to: exact.to }
    : expenseDateRange(expenseFilters, selectedMonthKey, todayIso);
  useEffect(() => {
    if (range.from && range.to) rememberRange('expenses', { from: range.from, to: range.to });
  }, [range.from, range.to]);
  const query = { ...expenseFilterQuery(expenseFilters, search), ...range };
  const sort = expenseFilters.sortBy;
  const scope = `${store?.id}|${sort}|${JSON.stringify(query)}`;
  const [pageState, setPageState] = useState({ scope, page: 1 });
  const page = pageState.scope === scope ? pageState.page : 1;

  const list = useServerData(
    store?.id ? `${scope}|${page}` : null,
    (signal) => expensesApi.getExpenses(store!.id, { ...query, sort, page, limit: 20 }, signal),
    { errorText: 'Xarajatlarni yuklab bo‘lmadi', scope }
  );
  const { data: analytics, error: analyticsError, isLoading: analyticsLoading, reload: reloadAnalytics } = useServerData(
    store?.id ? `${store.id}|${JSON.stringify(query)}` : null,
    (signal) => expensesApi.getAnalytics(store!.id, query, signal),
    { errorText: 'Kategoriyalar taqsimotini yuklab bo‘lmadi' }
  );
  const { data: obligationsData } = useServerData(
    store?.id ? `${store.id}|${selectedMonthKey}` : null,
    (signal) => expensesApi.getObligations(store!.id, { month: selectedMonthKey, grouped: true }, signal)
  );
  const obligations = useMemo(
    () => (obligationsData ? normalizeExpenseObligations(obligationsData) : null),
    [obligationsData]
  );

  const summary = list.data?.summary ?? null;
  const pagination = list.data?.pagination ?? null;
  const visibleExpenses = useMemo(
    () => (list.data?.items ?? []).map((dto) => mapExpenseDtoToItem(dto, store?.id ?? '')),
    [list.data, store?.id]
  );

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
  const activeRecurringCount = recurringSummary?.active_count ?? '—';

  const todayExpenses = useMemo(
    () => visibleExpenses.filter((e) => e.expenseDateIso === todayIso),
    [visibleExpenses, todayIso]
  );
  const earlierExpenses = useMemo(
    () => visibleExpenses.filter((e) => e.expenseDateIso !== todayIso),
    [visibleExpenses, todayIso]
  );

  const categoryBreakdown = (analytics?.by_category ?? []).map((c) => ({
    key: String(c.category_id),
    name: c.name,
    amount: c.amount,
    pct: c.percentage,
    color: c.color || '#64748B',
  }));

  const isFiltered = activeFilterCount > 0 || Boolean(search);
  // Eski server bu sonni bermaydi: unda faqat davr bo‘yicha matn chiqadi.
  const noExpensesAtAll = summary?.store_transactions_count === 0;
  const periodText =
    openedMonthKey || (!exact && expenseFilters.datePreset === 'all') || !range.from || !range.to
      ? activeMonthLabel
      : `${formatDateShort(range.from)} — ${formatDateShort(range.to)}`;

  const wholeRange = range.from && range.to ? { from: range.from, to: range.to } : undefined;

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
                {exact ? periodText : activeMonthLabel}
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
              Ro‘yxat{pagination ? ` (${pagination.total_items})` : ''}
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
              onClick={() => navigate('expense-analytics', { range: wholeRange })}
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
          (obligations.summary.overdueCount > 0 ||
            obligations.summary.arrearsCount > 0 ||
            obligations.summary.soonCount > 0) && (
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
                    {obligations.summary.arrearsCount > 0 &&
                      ` · oldingi oylardan ${obligations.summary.arrearsCount} ta qarz`}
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

        {list.error && <ErrorRetryBanner message={list.error} onRetry={list.reload} />}
        {analyticsError && <ErrorRetryBanner message={analyticsError} onRetry={reloadAnalytics} />}

        {/* 2-Column KPI Bento Grid + Category Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            <div className="col-span-2 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-medium text-outline">
                  {store?.name || 'Do‘kon'} · {periodText}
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
                    {diffPct > 0 ? `+${diffPct}%` : `${diffPct}%`}
                  </span>
                )}
              </div>
              {analytics && <p className="text-[11px] text-outline tabular-nums">{comparisonText(analytics)}</p>}

              <div className="text-3xl font-extrabold text-on-surface dark:text-white tracking-tight tabular-nums">
                {summary ? formatSum(summary.total_expense_amount) : '—'}{' '}
                <span className="text-sm font-medium text-outline">
                  so‘m
                </span>
              </div>
              <div className="text-xs text-outline tabular-nums">
                {isFiltered ? 'Filtrga mos ' : 'Jami '}
                {summary ? summary.transactions_count : '—'} ta xarajat yozuvi
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
              <div className="text-xs text-outline">Joriy oy (Toshkent)</div>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-1.5 tabular-nums">
                {summary ? formatSum(summary.this_month_amount) : '—'}{' '}
                <span className="text-xs font-normal text-outline">so‘m</span>
              </div>
              <div className="text-[11px] text-outline mt-0.5">
                {formatMonthLabelUz(currentTashkentMonth)}
              </div>
            </div>

            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800">
              <div className="text-xs text-outline">Takroriy oylik reja</div>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-1.5 tabular-nums">
                {summary ? formatSum(summary.recurring_monthly_total) : '—'}{' '}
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
                  {periodText} xarajatlari ulushi
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('expense-analytics', { range: wholeRange })}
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
                      width: `${item.pct}%`,
                      minWidth: 3,
                      backgroundColor: item.color,
                    }}
                    title={`${item.name}: ${formatSum(item.amount)} so‘m`}
                  />
                ))
              )}
            </div>

            {categoryBreakdown.length === 0 ? (
              <p className="text-xs text-outline">
                {analyticsLoading ? 'Yuklanmoqda...' : analyticsError ? '' : 'Bu davr va filtr bo‘yicha xarajat yo‘q.'}
              </p>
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
        {!list.data ? (
          list.error ? null : <ListRowSkeleton rows={4} />
        ) : visibleExpenses.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-container dark:bg-slate-800 text-outline flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[24px]">receipt_long</span>
            </div>
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              {noExpensesAtAll
                ? 'Hali xarajat kiritilmagan'
                : isFiltered
                ? 'Filtrga mos xarajat topilmadi'
                : `${periodText} davrida xarajat yo‘q`}
            </h3>
            <p className="text-xs text-outline max-w-sm mx-auto">
              {noExpensesAtAll
                ? 'Birinchi xarajatni qo‘shing: hisobot va tahlillar shundan boshlanadi.'
                : isFiltered
                ? 'Do‘konda boshqa xarajatlar bor. Filtr yoki qidiruvni o‘zgartiring.'
                : 'Boshqa oyni tanlang yoki yangi xarajat qo‘shing.'}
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
          <div className={`flex flex-col gap-5 ${list.isLoading ? 'opacity-50' : ''}`}>
            {todayExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-outline flex items-center gap-1.5">
                  Bugungi xarajatlar
                </h3>
                <div className="space-y-2.5">{todayExpenses.map(renderExpenseCard)}</div>
              </section>
            )}

            {earlierExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-outline flex items-center gap-1.5">
                  {todayExpenses.length > 0 ? 'Boshqa kunlar' : 'Xarajat yozuvlari'}
                </h3>
                <div className="space-y-2.5">{earlierExpenses.map(renderExpenseCard)}</div>
              </section>
            )}

          </div>
        )}

        <Pager
          info={pagination}
          disabled={list.isLoading}
          onPage={(next) => setPageState({ scope, page: next })}
        />

        {store && (
          <ExportButtons
            endpoint={`/api/v1/stores/${store.id}/expenses/export`}
            query={{ ...query, sort }}
            filename={`xarajatlar-${range.from ?? 'hammasi'}-${range.to ?? 'hammasi'}`}
            disabled={!pagination || pagination.total_items === 0}
          />
        )}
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
