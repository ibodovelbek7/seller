import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpenseItem, ExpensePaymentMethod } from '../types';
import {
  countActiveExpenseFilters,
  filterAndSortExpenses,
  PAYMENT_METHODS,
  resolveExpenseMeta,
} from '../utils/expenseMeta';

const MONTHS = [
  { key: '2025-01', label: 'Yanvar 2025' },
  { key: '2025-02', label: 'Fevral 2025' },
  { key: '2025-03', label: 'Mart 2025' },
];

export const ExpensesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenses,
    expenseCategories,
    recurringExpenses,
    expenseFilters,
    setExpenseFilterOpen,
    resetExpenseFilters,
    payExpenseRemaining,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [monthIdx, setMonthIdx] = useState(1);
  const [search, setSearch] = useState('');
  const [loadingList, setLoadingList] = useState(false);
  const [settleTarget, setSettleTarget] = useState<ExpenseItem | null>(null);
  const [settleAmount, setSettleAmount] = useState('');
  const [settleMethod, setSettleMethod] = useState<ExpensePaymentMethod>('Naqd');
  const [settleNote, setSettleNote] = useState('');

  const activeMonth = MONTHS[monthIdx];
  const activeFilterCount = countActiveExpenseFilters(expenseFilters);

  const triggerShimmer = () => {
    setLoadingList(true);
    setTimeout(() => setLoadingList(false), 160);
  };

  const handleMonthStep = (delta: number) => {
    const next = monthIdx + delta;
    if (next < 0 || next >= MONTHS.length) return;
    setMonthIdx(next);
    triggerShimmer();
  };

  const storeExpenses = useMemo(
    () => (store ? expenses.filter((e) => e.storeId === store.id) : []),
    [expenses, store]
  );

  const filteredExpenses = useMemo(
    () => filterAndSortExpenses(storeExpenses, expenseFilters, activeMonth.key, search),
    [storeExpenses, expenseFilters, activeMonth.key, search]
  );

  const monthExpensesAll = useMemo(
    () => storeExpenses.filter((e) => (e.monthKey || '2025-02') === activeMonth.key),
    [storeExpenses, activeMonth.key]
  );

  const prevMonthKey = monthIdx > 0 ? MONTHS[monthIdx - 1].key : '2025-01';
  const prevMonthTotal = useMemo(
    () =>
      storeExpenses
        .filter((e) => (e.monthKey || '2025-02') === prevMonthKey)
        .reduce((acc, e) => acc + e.amount, 0),
    [storeExpenses, prevMonthKey]
  );

  const totalSpent = useMemo(
    () => filteredExpenses.reduce((acc, e) => acc + e.amount, 0),
    [filteredExpenses]
  );

  const todaySpent = useMemo(
    () =>
      filteredExpenses
        .filter((e) => e.dateLabel.toLowerCase().includes('bugun'))
        .reduce((acc, e) => acc + (e.paidAmount ?? e.amount), 0),
    [filteredExpenses]
  );

  const unpaidExpenses = useMemo(
    () =>
      filteredExpenses.filter((e) => {
        const st = e.status || 'paid';
        const paid = e.paidAmount ?? e.amount;
        return st === 'unpaid' || st === 'partial' || paid < e.amount;
      }),
    [filteredExpenses]
  );

  const unpaidRemainingTotal = useMemo(
    () =>
      unpaidExpenses.reduce((acc, e) => {
        const paid = e.paidAmount ?? (e.status === 'unpaid' ? 0 : e.amount);
        return acc + Math.max(0, e.amount - paid);
      }, 0),
    [unpaidExpenses]
  );

  const todayPaidExpenses = useMemo(
    () =>
      filteredExpenses.filter((e) => {
        const st = e.status || 'paid';
        return st === 'paid' && e.dateLabel.toLowerCase().includes('bugun');
      }),
    [filteredExpenses]
  );

  const earlierPaidExpenses = useMemo(
    () =>
      filteredExpenses.filter((e) => {
        const st = e.status || 'paid';
        return st === 'paid' && !e.dateLabel.toLowerCase().includes('bugun');
      }),
    [filteredExpenses]
  );

  const activeRecurringCount = useMemo(
    () => (store ? recurringExpenses.filter((r) => r.storeId === store.id && r.isActive).length : 0),
    [recurringExpenses, store]
  );

  const dueSoonRecurring = useMemo(
    () =>
      store
        ? recurringExpenses
            .filter((r) => r.storeId === store.id && r.isActive && !r.paidThisMonth)
            .sort((a, b) => a.daysRemaining - b.daysRemaining)
        : [],
    [recurringExpenses, store]
  );

  const monthlyBudget = 20000000;
  const budgetPct = Math.min(100, Math.round((totalSpent / monthlyBudget) * 100));
  const momDeltaPct =
    prevMonthTotal > 0 ? Math.round(((totalSpent - prevMonthTotal) / prevMonthTotal) * 100) : 0;

  const categoryBreakdown = useMemo(() => {
    const baseList = filteredExpenses.length > 0 ? filteredExpenses : monthExpensesAll;
    const sumAll = baseList.reduce((acc, e) => acc + e.amount, 0);
    const map = new Map<
      string,
      {
        key: string;
        name: string;
        amount: number;
        pct: number;
        barClass: string;
        dotClass: string;
      }
    >();

    baseList.forEach((exp) => {
      const meta = resolveExpenseMeta(exp, expenseCategories);
      const prev = map.get(exp.category);
      if (prev) {
        prev.amount += exp.amount;
      } else {
        map.set(exp.category, {
          key: exp.category,
          name: meta.name,
          amount: exp.amount,
          pct: 0,
          barClass: meta.style.bar,
          dotClass: meta.style.dot,
        });
      }
    });

    return Array.from(map.values())
      .map((item) => ({
        ...item,
        pct: sumAll > 0 ? Math.max(4, Math.round((item.amount / sumAll) * 100)) : 0,
      }))
      .sort((a, b) => b.amount - a.amount);
  }, [filteredExpenses, monthExpensesAll, expenseCategories]);

  const openSettleModal = (exp: ExpenseItem) => {
    const paid = exp.paidAmount ?? (exp.status === 'unpaid' ? 0 : exp.amount);
    const rem = Math.max(0, exp.amount - paid);
    setSettleTarget(exp);
    setSettleAmount(String(rem));
    setSettleMethod(exp.paymentMethod);
    setSettleNote('');
  };

  const handleConfirmSettle = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleTarget) return;
    const numeric = Number(settleAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    payExpenseRemaining({
      expenseId: settleTarget.id,
      amount: numeric,
      method: settleMethod,
      note: settleNote.trim() || undefined,
    });
    setSettleTarget(null);
  };

  const renderExpenseCard = (exp: ExpenseItem, isUnpaidSection = false) => {
    const meta = resolveExpenseMeta(exp, expenseCategories);
    const status = exp.status || 'paid';
    const paid = exp.paidAmount ?? (status === 'unpaid' ? 0 : exp.amount);
    const remaining = Math.max(0, exp.amount - paid);
    const pct = exp.amount > 0 ? Math.min(100, Math.round((paid / exp.amount) * 100)) : 100;

    return (
      <div
        key={exp.id}
        onClick={() => navigate('expense-detail', { expenseId: exp.id })}
        className={`rounded-2xl p-4 shadow-sm border transition-all cursor-pointer active:scale-[0.995] ${
          isUnpaidSection
            ? 'bg-surface-container-lowest dark:bg-slate-900 border-amber-200/70 dark:border-amber-900/50 hover:border-amber-400/70'
            : 'bg-surface-container-lowest dark:bg-slate-900 border-surface-container/60 dark:border-slate-800 hover:border-primary/40'
        }`}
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
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold">
                    <span className="material-symbols-outlined text-[12px]">event_repeat</span>
                    Doimiy
                  </span>
                )}
              </div>
              <div className="text-xs text-outline flex items-center gap-1.5 flex-wrap mt-0.5">
                <span className="font-medium text-on-surface-variant dark:text-slate-300">
                  {meta.name}
                </span>
                <span>•</span>
                <span>{exp.dateLabel}</span>
                <span>•</span>
                <span>{exp.paymentMethod}</span>
                {exp.voucherNumber && (
                  <>
                    <span>•</span>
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
            <div className="mt-1 flex items-center justify-end gap-1.5">
              {status === 'paid' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  To‘langan
                </span>
              )}
              {status === 'partial' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                  Qisman ({pct}%)
                </span>
              )}
              {status === 'unpaid' && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                  To‘lanmagan
                </span>
              )}
            </div>
          </div>
        </div>

        {(remaining > 0 || exp.receiptFileName || exp.createdByName) && (
          <div className="mt-3 pt-2.5 border-t border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 text-[11px] text-outline flex-wrap">
              {exp.createdByName && (
                <span className="inline-flex items-center gap-1">
                  <span className="material-symbols-outlined text-[14px]">person</span>
                  {exp.createdByName}
                </span>
              )}
              {exp.receiptFileName && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 font-medium">
                  <span className="material-symbols-outlined text-[13px] text-primary">
                    receipt_long
                  </span>
                  {exp.receiptFileName}
                </span>
              )}
              {remaining > 0 && (
                <span className="font-semibold text-error tabular-nums">
                  Qoldiq: {formatSum(remaining)} so‘m
                  {exp.dueDaysLabel ? ` · ${exp.dueDaysLabel}` : ''}
                </span>
              )}
            </div>

            {remaining > 0 && (
              <button
                type="button"
                onClick={(ev) => {
                  ev.stopPropagation();
                  openSettleModal(exp);
                }}
                className="px-3 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-primary/90 active:scale-95 transition-all"
              >
                <span className="material-symbols-outlined text-[15px]">payments</span>
                To‘lash
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘kon Xarajatlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-200 text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpenseFilterOpen(true)}
            aria-label="Xarajatlarni filtrlash"
            className="relative h-9 px-2.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold flex items-center gap-1 cursor-pointer hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[18px]">tune</span>
            <span className="hidden sm:inline">Filtr</span>
            {activeFilterCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-bold tabular-nums leading-none">
                {activeFilterCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => navigate('add-expense')}
            className="h-9 px-3 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer shadow-sm hover:bg-primary/90 transition-colors"
          >
            <span className="material-symbols-outlined text-[17px]">add</span>
            <span className="hidden sm:inline">Yangi xarajat</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-10">
        {/* Top Row: Month Stepper & Quick Module Nav Pills */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div className="flex items-center justify-between gap-2 bg-surface-container-lowest dark:bg-slate-900 px-3 py-2 rounded-2xl border border-surface-container/60 dark:border-slate-800 shadow-sm">
            <button
              type="button"
              onClick={() => handleMonthStep(-1)}
              disabled={monthIdx === 0}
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
                {activeMonth.label}
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleMonthStep(1)}
              disabled={monthIdx === MONTHS.length - 1}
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
                triggerShimmer();
              }}
              className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer shadow-sm"
            >
              <span className="material-symbols-outlined text-[16px]">receipt_long</span>
              Barchasi ({filteredExpenses.length})
            </button>
            <button
              type="button"
              onClick={() => navigate('recurring-expenses')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-[16px] text-indigo-600 dark:text-indigo-400">
                event_repeat
              </span>
              Doimiy
              <span className="px-1.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[10px] font-bold tabular-nums">
                {activeRecurringCount}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-obligations', { storeId: store?.id })}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-[16px] text-amber-600 dark:text-amber-400">
                event_note
              </span>
              Majburiyatlar
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-categories')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-[16px] text-emerald-600 dark:text-emerald-400">
                category
              </span>
              Kategoriyalar
            </button>
            <button
              type="button"
              onClick={() => navigate('expense-analytics')}
              className="px-3.5 py-2 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold flex items-center gap-1.5 shrink-0 cursor-pointer hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-[16px] text-blue-600 dark:text-blue-400">
                monitoring
              </span>
              Tahlil va Grafik
            </button>
          </div>
        </div>

        {/* Upcoming Recurring Alert Banner */}
        {dueSoonRecurring.length > 0 && (
          <button
            type="button"
            onClick={() => navigate('recurring-expenses')}
            className="w-full text-left bg-amber-50/90 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 rounded-2xl p-3.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-100/70 dark:hover:bg-amber-950/50 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">notifications_active</span>
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-amber-900 dark:text-amber-200">
                  Doimiy xarajatlar taqvimi · {dueSoonRecurring.length} ta to‘lov kutilmoqda
                </div>
                <p className="text-xs text-amber-800/80 dark:text-amber-300/80 truncate mt-0.5">
                  Eng yaqin: {dueSoonRecurring[0].title} ({formatSum(dueSoonRecurring[0].amount)}{' '}
                  so‘m · {dueSoonRecurring[0].daysRemaining} kun qoldi)
                </p>
              </div>
            </div>
            <span className="material-symbols-outlined text-amber-700 dark:text-amber-300 text-[20px] shrink-0">
              arrow_forward_ios
            </span>
          </button>
        )}

        {/* 2-Column KPI Bento Grid + Distribution Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left KPIs */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3">
            {/* Main Monthly Total */}
            <div className="col-span-2 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-outline">
                  {store.name} · {activeMonth.label}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                    momDeltaPct <= 0
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                      : 'bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <span className="material-symbols-outlined text-[13px]">
                    {momDeltaPct <= 0 ? 'trending_down' : 'trending_up'}
                  </span>
                  {momDeltaPct > 0 ? `+${momDeltaPct}%` : `${momDeltaPct}%`} o‘tgan oyga nisbatan
                </span>
              </div>

              <div className="text-3xl font-extrabold text-on-surface dark:text-white tracking-tight tabular-nums">
                {formatSum(totalSpent)}{' '}
                <span className="text-sm font-medium text-outline">so‘m</span>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-outline">Oylik reja limiti (20 mln)</span>
                  <span className="font-bold text-on-surface dark:text-white tabular-nums">
                    {budgetPct}% sarflandi
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      budgetPct > 85 ? 'bg-amber-500' : 'bg-primary'
                    }`}
                    style={{ width: `${budgetPct}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Today's Outflow */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs text-outline">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  today
                </span>
                Bugungi chiqim
              </div>
              <div className="text-lg font-bold text-on-surface dark:text-white mt-1.5 tabular-nums">
                {formatSum(todaySpent)} <span className="text-xs font-normal">so‘m</span>
              </div>
              <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                {todayPaidExpenses.length} ta yozuv bugun
              </div>
            </div>

            {/* Unpaid / Pending */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm">
              <div className="flex items-center gap-1.5 text-xs text-outline">
                <span className="material-symbols-outlined text-[16px] text-error">
                  schedule
                </span>
                To‘lanmagan qoldiq
              </div>
              <div
                className={`text-lg font-bold mt-1.5 tabular-nums ${
                  unpaidRemainingTotal > 0 ? 'text-error' : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {formatSum(unpaidRemainingTotal)} <span className="text-xs font-normal">so‘m</span>
              </div>
              <div className="text-[11px] text-outline mt-0.5 tabular-nums">
                {unpaidExpenses.length} ta kutilayotgan hisob
              </div>
            </div>
          </div>

          {/* Right: Expense Distribution */}
          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-on-surface dark:text-white">
                  Kategoriyalar bo‘yicha taqsimot
                </h3>
                <p className="text-xs text-outline mt-0.5">
                  {activeMonth.label} xarajatlari ulushi
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('expense-analytics')}
                className="text-xs font-bold text-primary flex items-center gap-0.5 cursor-pointer hover:underline"
              >
                Batafsil
                <span className="material-symbols-outlined text-[16px]">chevron_right</span>
              </button>
            </div>

            {/* Multi-segmented stacked bar */}
            <div className="h-3 w-full rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex gap-0.5">
              {categoryBreakdown.length === 0 ? (
                <div className="h-full w-full bg-surface-container" />
              ) : (
                categoryBreakdown.map((item) => (
                  <div
                    key={item.key}
                    className={`h-full ${item.barClass} transition-all`}
                    style={{ width: `${item.pct}%` }}
                    title={`${item.name}: ${formatSum(item.amount)} so‘m`}
                  />
                ))
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-2.5">
              {categoryBreakdown.slice(0, 6).map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${item.dotClass}`} />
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
          </div>
        </div>

        {/* Search & Active Filter Summary */}
        <div className="flex flex-col sm:flex-row gap-2.5 sm:items-center">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Xarajat nomi, kategoriya yoki #EXP raqami bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={() => {
                resetExpenseFilters();
                triggerShimmer();
              }}
              className="h-11 px-3.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]">filter_alt_off</span>
              Filtrlarni tozalash ({activeFilterCount})
            </button>
          )}
        </div>

        {/* Expenses Feed */}
        {loadingList ? (
          <ListRowSkeleton rows={4} />
        ) : filteredExpenses.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-surface-container dark:bg-slate-800 text-outline flex items-center justify-center mx-auto">
              <span className="material-symbols-outlined text-[24px]">receipt_long</span>
            </div>
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Bu oy yoki filtr bo‘yicha xarajatlar topilmadi
            </h3>
            <p className="text-xs text-outline max-w-sm mx-auto">
              Filtrlarni tozalang yoki ushbu filial uchun yangi xarajat orderini qo‘shing.
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetExpenseFilters}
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
            {unpaidExpenses.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">pending_actions</span>
                    To‘lanmagan va Kutilayotgan ({unpaidExpenses.length})
                  </h3>
                  <span className="text-xs font-bold text-error tabular-nums">
                    Jami qoldiq: {formatSum(unpaidRemainingTotal)} so‘m
                  </span>
                </div>
                <div className="space-y-2.5">
                  {unpaidExpenses.map((e) => renderExpenseCard(e, true))}
                </div>
              </section>
            )}

            {todayPaidExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">
                    check_circle
                  </span>
                  Bugungi to‘langanlar ({todayPaidExpenses.length})
                </h3>
                <div className="space-y-2.5">
                  {todayPaidExpenses.map((e) => renderExpenseCard(e, false))}
                </div>
              </section>
            )}

            {earlierPaidExpenses.length > 0 && (
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">history</span>
                  Oldingi kunlar ({earlierPaidExpenses.length})
                </h3>
                <div className="space-y-2.5">
                  {earlierPaidExpenses.map((e) => renderExpenseCard(e, false))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* Export Report Button */}
        <button
          type="button"
          onClick={() =>
            showToast(`${activeMonth.label} xarajatlari (.xlsx) yuklab olindi`, 'download')
          }
          className="w-full h-11 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-2 cursor-pointer hover:border-primary/50 transition-colors"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">download</span>
          Oylik xarajatlar hisobotini eksport qilish (Excel / CSV)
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

      {/* Quick Settle Modal */}
      {settleTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmSettle}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[11px] font-bold text-primary uppercase">
                  Tezkor to‘lov · {settleTarget.voucherNumber || '#EXP'}
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white truncate">
                  {settleTarget.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov summasi (so‘m)</label>
                <input
                  type="number"
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1.5">To‘lov usuli</label>
                <div className="grid grid-cols-2 gap-2">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setSettleMethod(pm.id)}
                      className={`p-2.5 rounded-xl text-left border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-all ${
                        settleMethod === pm.id
                          ? 'bg-secondary-container text-on-secondary-container border-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[17px]">{pm.icon}</span>
                      <span className="truncate">{pm.label}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Izoh (ixtiyoriy)</label>
                <input
                  type="text"
                  value={settleNote}
                  onChange={(e) => setSettleNote(e.target.value)}
                  placeholder="Masalan: Kassa orqali to‘liq yopildi"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setSettleTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                To‘lovni tasdiqlash
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
