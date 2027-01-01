import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { mapExpenseDtoToItem, useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import {
  ExpenseAuditEntryDto,
  expensesApi,
  RecurringFrequency,
} from '../services/expensesApi';
import { ExpenseItem, ExpensePaymentMethod, RecurringExpense } from '../types';
import {
  buildRecurringIcs,
  formatAuditEntrySummary,
  formatMonthLabelUz,
  getAuditActionLabel,
  getFrequencyLabelUz,
  getPaymentMethodLabel,
  getTashkentMonthKey,
  getTashkentTodayIso,
  isSalaryCategory,
  PAYMENT_METHODS,
  resolveExpenseMeta,
} from '../utils/expenseMeta';
import {
  NormalizedExpenseObligations,
  normalizeExpenseObligations,
} from '../utils/reportNormalizers';

type RecurringTab =
  | 'all'
  | 'urgent'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly'
  | 'inactive';

const CYCLE_OPTIONS: Array<{ id: RecurringFrequency; label: string }> = [
  { id: 'daily', label: 'Kunlik' },
  { id: 'weekly', label: 'Haftalik' },
  { id: 'monthly', label: 'Oylik' },
  { id: 'yearly', label: 'Yillik' },
];

export const RecurringExpensesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    recurringExpenses,
    expenseCategories,
    refreshExpenses,
    toggleRecurringExpenseActive,
    updateRecurringExpense,
    deleteRecurringExpense,
    recordRecurringExpensePayment,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const currentMonthKey = getTashkentMonthKey();
  const todayIso = getTashkentTodayIso();

  const [tab, setTab] = useState<RecurringTab>('all');
  const [initialLoading, setInitialLoading] = useState(false);
  const [obligations, setObligations] = useState<NormalizedExpenseObligations | null>(null);
  const [obligationsError, setObligationsError] = useState<string | null>(null);

  // Confirm Pay Modal (§18: NO request body)
  const [payModal, setPayModal] = useState<RecurringExpense | null>(null);
  const [paying, setPaying] = useState(false);

  // Edit Modal (§16)
  const [editModal, setEditModal] = useState<RecurringExpense | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategoryId, setEditCategoryId] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState<ExpensePaymentMethod>('cash');
  const [editCycle, setEditCycle] = useState<RecurringFrequency>('monthly');
  const [editNextDue, setEditNextDue] = useState('');
  const [editEndDate, setEditEndDate] = useState('');
  const [editClearEndDate, setEditClearEndDate] = useState(false);
  const [editAutoCreate, setEditAutoCreate] = useState(true);
  const [editNote, setEditNote] = useState('');
  const [editReason, setEditReason] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  // Delete / Cancel Modal (§17)
  const [deleteTarget, setDeleteTarget] = useState<RecurringExpense | null>(null);
  const [deleting, setDeleting] = useState(false);

  // History / Audit Modal (§19)
  const [historyTarget, setHistoryTarget] = useState<RecurringExpense | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyOccurrences, setHistoryOccurrences] = useState<ExpenseItem[]>([]);
  const [historyOccurrencesTotal, setHistoryOccurrencesTotal] = useState(0);
  const [historyAudit, setHistoryAudit] = useState<ExpenseAuditEntryDto[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyTotalPages, setHistoryTotalPages] = useState(1);
  const [historyTab, setHistoryTab] = useState<'occurrences' | 'audit'>('occurrences');

  const monthRequests = useLatestRequest();
  const loadMonthlyExecution = useCallback(async () => {
    if (!store?.id) return;
    setObligationsError(null);
    const { isLatest } = monthRequests.start();
    try {
      const raw = await expensesApi.getObligations(store.id, { month: currentMonthKey });
      if (!isLatest()) return;
      setObligations(normalizeExpenseObligations(raw));
    } catch (err) {
      if (!isLatest()) return;
      setObligationsError(getReadableErrorMessage(err, 'Oylik ijro ma’lumotini yuklab bo‘lmadi'));
    }
  }, [store?.id, currentMonthKey]);

  useEffect(() => {
    if (!store?.id) return;
    let active = true;
    const init = async () => {
      if (recurringExpenses.length === 0) {
        setInitialLoading(true);
        await refreshExpenses(store.id);
        if (active) setInitialLoading(false);
      }
      if (active) {
        await loadMonthlyExecution();
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, [store?.id]);

  const storeRecurring = useMemo(
    () => (store ? recurringExpenses.filter((r) => r.storeId === store.id) : []),
    [recurringExpenses, store]
  );

  const activeItems = useMemo(
    () => storeRecurring.filter((r) => r.isActive),
    [storeRecurring]
  );

  const urgentItems = useMemo(
    () => activeItems.filter((r) => r.daysRemaining <= 7),
    [activeItems]
  );

  const monthlyEquivalentTotal = useMemo(
    () => activeItems.reduce((acc, r) => acc + r.monthlyEquivalent, 0),
    [activeItems]
  );

  const urgentTotal = useMemo(
    () => urgentItems.reduce((acc, r) => acc + r.amount, 0),
    [urgentItems]
  );

  const recurringPlannedMonth = obligations?.summary.recurringMonthlyTotal || monthlyEquivalentTotal;
  const recurringPaidMonth = obligations?.summary.recurringPaid || 0;
  const executionPct =
    recurringPlannedMonth > 0
      ? Math.min(100, Math.round((recurringPaidMonth / recurringPlannedMonth) * 100))
      : 0;

  const counts = useMemo(
    () => ({
      all: storeRecurring.length,
      urgent: urgentItems.length,
      daily: activeItems.filter((r) => r.cycle === 'daily').length,
      weekly: activeItems.filter((r) => r.cycle === 'weekly').length,
      monthly: activeItems.filter((r) => r.cycle === 'monthly').length,
      yearly: activeItems.filter((r) => r.cycle === 'yearly').length,
      inactive: storeRecurring.filter((r) => !r.isActive).length,
    }),
    [storeRecurring, activeItems, urgentItems]
  );

  const filteredList = useMemo(() => {
    switch (tab) {
      case 'urgent':
        return urgentItems;
      case 'daily':
        return activeItems.filter((r) => r.cycle === 'daily');
      case 'weekly':
        return activeItems.filter((r) => r.cycle === 'weekly');
      case 'monthly':
        return activeItems.filter((r) => r.cycle === 'monthly');
      case 'yearly':
        return activeItems.filter((r) => r.cycle === 'yearly');
      case 'inactive':
        return storeRecurring.filter((r) => !r.isActive);
      default:
        return storeRecurring;
    }
  }, [storeRecurring, activeItems, urgentItems, tab]);

  const nonSalaryCategories = useMemo(
    () => expenseCategories.filter((c) => !c.isArchived && !isSalaryCategory(c)),
    [expenseCategories]
  );

  const handleConfirmPay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    setPaying(true);
    try {
      const res = await recordRecurringExpensePayment({
        recurringId: payModal.id,
        dueDateIso: payModal.nextDueDateIso,
      });
      if (res) {
        setPayModal(null);
        await loadMonthlyExecution();
      }
    } finally {
      setPaying(false);
    }
  };

  const openEditModal = (item: RecurringExpense) => {
    setEditModal(item);
    setEditTitle(item.title);
    setEditAmount(String(item.amount));
    setEditCategoryId(item.categoryId);
    setEditPaymentMethod(item.paymentMethod);
    setEditCycle(item.cycle);
    setEditNextDue(item.nextDueDateIso);
    setEditEndDate(item.endDateIso || '');
    setEditClearEndDate(false);
    setEditAutoCreate(item.autoCreate);
    setEditNote(item.note || '');
    setEditReason('');
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editModal) return;
    const numeric = Number(editAmount.replace(/[^\d.]/g, ''));
    if (!editTitle.trim()) {
      showToast('Reja nomini kiriting', 'warning');
      return;
    }
    if (!Number.isFinite(numeric) || numeric <= 0) {
      showToast('Summa 0 dan katta bo‘lishi kerak', 'warning');
      return;
    }
    const chosenCat = expenseCategories.find((c) => c.id === editCategoryId);
    if (isSalaryCategory(chosenCat)) {
      showToast('Ish haqi kategoriyasi takroriy shablonga biriktirilmaydi', 'warning');
      return;
    }
    if (!editClearEndDate && editEndDate && editEndDate < editNextDue) {
      showToast('Tugash sanasi keyingi to‘lov sanasidan oldin bo‘lishi mumkin emas', 'warning');
      return;
    }

    setSavingEdit(true);
    try {
      const ok = await updateRecurringExpense(editModal.id, {
        title: editTitle.trim(),
        amount: numeric,
        categoryId: editCategoryId,
        paymentMethod: editPaymentMethod,
        cycle: editCycle,
        nextDueDateIso: editNextDue,
        endDateIso: editClearEndDate ? null : editEndDate || undefined,
        clearEndDate: editClearEndDate,
        autoCreate: editAutoCreate,
        note: editNote.trim() ? editNote.trim() : null,
        reason: editReason.trim() || undefined,
      });
      if (ok) {
        setEditModal(null);
        await loadMonthlyExecution();
      }
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await deleteRecurringExpense(deleteTarget.id);
      if (res) {
        setDeleteTarget(null);
        await loadMonthlyExecution();
      }
    } finally {
      setDeleting(false);
    }
  };

  const historyRequests = useLatestRequest();
  const loadRecurringHistory = useCallback(
    async (item: RecurringExpense, targetPage = 1) => {
      if (!store?.id) return;
      const { isLatest } = historyRequests.start();
    setHistoryLoading(true);
      setHistoryError(null);
      try {
        const res = await expensesApi.getRecurringHistory(store.id, Number(item.id), {
          page: targetPage,
          limit: 15,
        });
        if (!isLatest()) return;
        setHistoryOccurrences(
          (res.occurrences || []).map((dto) => mapExpenseDtoToItem(dto, store.id))
        );
        setHistoryOccurrencesTotal(res.occurrences_total ?? 0);
        setHistoryAudit(res.audit || []);
        setHistoryPage(res.pagination?.current_page || targetPage);
        setHistoryTotalPages(res.pagination?.total_pages || 1);
      } catch (err) {
        if (!isLatest()) return;
        setHistoryError(getReadableErrorMessage(err, 'Tarix va audit loglarni yuklab bo‘lmadi'));
      } finally {
        if (isLatest()) setHistoryLoading(false);
      }
    },
    [store?.id]
  );

  const openHistoryModal = (item: RecurringExpense) => {
    setHistoryTarget(item);
    setHistoryTab('occurrences');
    setHistoryPage(1);
    void loadRecurringHistory(item, 1);
  };

  const handleDownloadIcs = () => {
    if (!store) return;
    const activeDated = storeRecurring.filter(
      (r) => r.isActive && /^\d{4}-\d{2}-\d{2}$/.test(r.nextDueDateIso)
    );
    if (activeDated.length === 0) {
      showToast('Eksport qilish uchun faol rejali xarajat topilmadi', 'info');
      return;
    }
    const ics = buildRecurringIcs(storeRecurring, store.name);
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug = store.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'store';
    link.download = `${slug}-recurring-expenses.ics`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`${activeDated.length} ta reja .ics taqvim fayliga yuklandi`, 'event_repeat');
  };

  if (!store) return null;

  const dashOffset = Math.max(0, 88 - Math.round((88 * executionPct) / 100));

  return (
    <AppShell
      mode="stack"
      title="Doimiy Xarajatlar"
      subtitle={`${store.name} · ${activeItems.length} ta faol shablon`}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('add-expense')}
          className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer hover:bg-primary/90 transition-colors whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Yangi reja</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-16">
        {obligationsError && (
          <ErrorRetryBanner message={obligationsError} onRetry={loadMonthlyExecution} />
        )}

        {/* Top Summary Bento */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Oylik takroriy majburiyat ekvivalenti
                </span>
                <div className="text-3xl font-extrabold text-primary mt-1 tabular-nums">
                  {formatSum(monthlyEquivalentTotal)}{' '}
                  <span className="text-sm font-semibold text-secondary">so‘m/oy</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">calendar_month</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-primary">sync</span>
                <div>
                  <span className="text-[11px] text-outline block">Faol rejalar</span>
                  <span className="text-xs font-bold tabular-nums">{activeItems.length} ta xizmat</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-error">
                  notification_important
                </span>
                <div>
                  <span className="text-[11px] text-outline block">
                    Yaqin 7 kun ({urgentItems.length} ta)
                  </span>
                  <span className="text-xs font-bold text-error tabular-nums">
                    {formatSum(urgentTotal)} so‘m
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-outline">
                  {formatMonthLabelUz(currentMonthKey)} ijrosi:{' '}
                  <strong className="text-on-surface dark:text-white">
                    {executionPct}% to‘langan
                  </strong>
                </span>
                <span className="font-bold text-primary">
                  {formatSum(recurringPaidMonth)} / {formatSum(recurringPlannedMonth)} so‘m
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-surface-container-highest dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${executionPct}%` }}
                />
              </div>
            </div>
          </section>

          <div className="lg:col-span-5 flex flex-col gap-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('expense-obligations')}
                className="w-full text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 cursor-pointer hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative w-11 h-11 flex items-center justify-center shrink-0">
                    <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                      <circle
                        className="stroke-surface-container-highest dark:stroke-slate-800"
                        cx="18"
                        cy="18"
                        fill="none"
                        r="14"
                        strokeWidth="4"
                      />
                      <circle
                        className="stroke-primary"
                        cx="18"
                        cy="18"
                        fill="none"
                        r="14"
                        strokeDasharray="88"
                        strokeDashoffset={dashOffset}
                        strokeLinecap="round"
                        strokeWidth="4"
                      />
                    </svg>
                    <span className="material-symbols-outlined text-primary text-[16px] absolute">
                      event_note
                    </span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-on-surface dark:text-white block truncate">
                      Oylik majburiyatlar
                    </span>
                    <span className="text-xs text-outline block truncate">
                      Payroll va rejalar ijrosini ko‘rish
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline text-[20px]">
                  chevron_right
                </span>
              </button>

              <button
                type="button"
                onClick={() => navigate('expense-analytics')}
                className="w-full text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 cursor-pointer hover:border-primary/40 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-secondary flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[20px]">donut_small</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-on-surface dark:text-white block truncate">
                      Xarajatlar analitikasi
                    </span>
                    <span className="text-xs text-outline block truncate">
                      Kunlik trend va oylik taqqoslama
                    </span>
                  </div>
                </div>
                <span className="material-symbols-outlined text-outline text-[20px]">
                  chevron_right
                </span>
              </button>
            </div>

            <aside className="p-4 rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[18px]">verified_user</span>
              </div>
              <p className="text-xs text-outline leading-relaxed">
                “To‘lash” tugmasi bosilganda rejadagi summa va usul bo‘yicha xarajat yozuvi yaratiladi
                va keyingi to‘lov sanasi avtomatik oldinga suriladi.
              </p>
            </aside>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {(
            [
              { id: 'all', label: `Barchasi (${counts.all})` },
              { id: 'urgent', label: `Yaqin 7 kun (${counts.urgent})` },
              { id: 'daily', label: `Kunlik (${counts.daily})` },
              { id: 'weekly', label: `Haftalik (${counts.weekly})` },
              { id: 'monthly', label: `Oylik (${counts.monthly})` },
              { id: 'yearly', label: `Yillik (${counts.yearly})` },
              { id: 'inactive', label: `Nofaol (${counts.inactive})` },
            ] as { id: RecurringTab; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTab(f.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                tab === f.id
                  ? f.id === 'urgent'
                    ? 'bg-error text-on-error shadow-xs'
                    : 'bg-primary text-on-primary shadow-xs'
                  : f.id === 'urgent' && counts.urgent > 0
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-error'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Templates List */}
        {initialLoading ? (
          <ListRowSkeleton rows={4} />
        ) : filteredList.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container/60 dark:border-slate-800 space-y-2.5">
            <span className="material-symbols-outlined text-[32px] text-outline">
              event_available
            </span>
            <p className="text-sm font-bold text-on-surface dark:text-white">
              Ushbu filtr bo‘yicha rejali xarajat yo‘q
            </p>
            <button
              type="button"
              onClick={() => navigate('add-expense')}
              className="mt-1 h-9 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
              Yangi takroriy reja qo‘shish
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredList.map((item) => {
              const meta = resolveExpenseMeta(
                {
                  category: item.category,
                  categoryId: item.categoryId,
                  categoryLabel: item.categoryLabel,
                },
                expenseCategories
              );
              const isOverdue = item.isActive && item.daysRemaining < 0;
              const isUrgent = item.isActive && item.daysRemaining >= 0 && item.daysRemaining <= 7;

              return (
                <article
                  key={item.id}
                  className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border shadow-xs flex flex-col justify-between gap-3.5 ${
                    !item.isActive
                      ? 'opacity-75 border-surface-container/60 dark:border-slate-800'
                      : isOverdue
                      ? 'border-rose-300 dark:border-rose-900/70'
                      : isUrgent
                      ? 'border-amber-300 dark:border-amber-900/70'
                      : 'border-surface-container/60 dark:border-slate-800'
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
                        <div className="text-[11px] font-semibold text-outline flex items-center gap-1.5 flex-wrap">
                          <span className="text-secondary font-bold">{item.cycleLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{item.categoryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.autoCreate ? 'Avto-yaratish' : 'Qo‘lda'}</span>
                        </div>

                        <h4 className="text-sm font-bold text-on-surface dark:text-white mt-1 truncate">
                          {item.title}
                        </h4>

                        <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums">
                          {!item.isActive ? (
                            <span className="font-semibold text-outline">To‘xtatilgan</span>
                          ) : isOverdue ? (
                            <span className="font-bold text-error flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px]">warning</span>
                              Muddati o‘tgan ({Math.abs(item.daysRemaining)} kun · {item.nextDueDateIso})
                            </span>
                          ) : isUrgent ? (
                            <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                              <span className="material-symbols-outlined text-[13px]">schedule</span>
                              {item.daysRemaining === 0
                                ? 'Bugun to‘lov kuni'
                                : `${item.daysRemaining} kun qoldi`}{' '}
                              ({item.nextDueDateIso})
                            </span>
                          ) : (
                            <span className="text-outline">
                              Keyingi to‘lov: {item.nextDueDateIso}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isActive}
                      aria-label={item.isActive ? 'Rejani to‘xtatish' : 'Rejani faollashtirish'}
                      onClick={() => void toggleRecurringExpenseActive(item.id)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center ${
                        item.isActive
                          ? 'bg-primary justify-end'
                          : 'bg-surface-container-high dark:bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                    </button>
                  </div>

                  <div className="flex items-end justify-between gap-2 pt-1 border-t border-surface-container/40 dark:border-slate-800/80">
                    <div>
                      <span className="text-[11px] text-outline block">Har bir to‘lov summasi</span>
                      <div className="text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
                        {formatSum(item.amount)}{' '}
                        <span className="text-xs font-normal text-outline">so‘m</span>
                      </div>
                      {item.monthlyEquivalent !== item.amount && (
                        <span className="text-[11px] text-outline tabular-nums">
                          Oylik ekvivalent: ≈ {formatSum(item.monthlyEquivalent)} so‘m/oy
                        </span>
                      )}
                    </div>
                    <div className="text-right text-[11px] text-outline space-y-0.5">
                      <span className="block font-semibold text-on-surface-variant dark:text-slate-300">
                        {getPaymentMethodLabel(item.paymentMethod)}
                      </span>
                      {item.endDateIso && (
                        <span className="block tabular-nums">Tugashi: {item.endDateIso}</span>
                      )}
                    </div>
                  </div>

                  {item.note && (
                    <p className="text-xs text-outline bg-surface-container-low dark:bg-slate-800/60 rounded-xl px-3 py-2 line-clamp-2">
                      {item.note}
                    </p>
                  )}

                  <div className="flex items-center gap-2 pt-0.5">
                    {item.isActive && (
                      <button
                        type="button"
                        onClick={() => setPayModal(item)}
                        className="flex-1 h-9 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-primary/90 transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">payments</span>
                        To‘lash
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openHistoryModal(item)}
                      className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer hover:bg-surface-container transition-colors"
                      title="To‘lovlar va audit tarixi"
                    >
                      <span className="material-symbols-outlined text-[16px]">history</span>
                      <span className="hidden sm:inline">Tarix</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditModal(item)}
                      className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer hover:bg-surface-container transition-colors"
                      title="Tahrirlash"
                    >
                      <span className="material-symbols-outlined text-[16px]">edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      className="h-9 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-semibold flex items-center justify-center cursor-pointer hover:bg-rose-100 dark:hover:bg-rose-950/70 transition-colors"
                      title="O‘chirish yoki bekor qilish"
                    >
                      <span className="material-symbols-outlined text-[16px]">delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Real Calendar Export (.ics) Banner */}
        <section className="bg-surface-container-low dark:bg-slate-900 p-4 rounded-2xl border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">event_repeat</span>
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold truncate">Taqvim (.ics) eksporti</h4>
              <p className="text-xs text-outline truncate">
                Google Calendar yoki Apple Calendar uchun eslatmalar faylini yuklab olish
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadIcs}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-800 border border-surface-container/60 dark:border-slate-700 text-primary text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer hover:bg-surface-container transition-colors"
          >
            <span className="material-symbols-outlined text-[16px]">download</span>
            .ICS yuklash
          </button>
        </section>
      </div>

      {/* Confirm Recurring Payment Modal (§18: NO body) */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleConfirmPay}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-surface-container/60 dark:border-slate-800"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[11px] font-bold text-primary uppercase tracking-wide">
                  Rejali to‘lovni qayd etish
                </span>
                <h3 className="text-base font-bold truncate mt-0.5">{payModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="rounded-2xl bg-surface-container-low dark:bg-slate-800/80 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-outline">To‘lanadigan summa</span>
                <span className="text-base font-extrabold text-primary tabular-nums">
                  {formatSum(payModal.amount)} so‘m
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-outline">To‘lov usuli</span>
                <span className="font-semibold">
                  {getPaymentMethodLabel(payModal.paymentMethod)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-outline">Joriy muddat</span>
                <span className="font-semibold tabular-nums">{payModal.nextDueDateIso}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-outline">Xarajat sanasi</span>
                <span className="font-semibold tabular-nums">
                  {payModal.nextDueDateIso <= todayIso ? payModal.nextDueDateIso : todayIso}
                </span>
              </div>
            </div>

            <p className="text-[11px] text-outline leading-relaxed">
              Tasdiqlash bosilganda shablon summasi va usuli bilan yangi xarajat yozuvi yaratiladi hamda
              keyingi muddat ({payModal.cycleLabel.toLowerCase()}) avtomatik yangilanadi. Summa yoki usul
              o‘zgargan bo‘lsa, avval rejani tahrirlang.
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={paying}
                onClick={() => setPayModal(null)}
                className="h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={paying}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {paying ? 'Saqlanmoqda...' : 'To‘lovni tasdiqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Recurring Template Modal (§16) */}
      {editModal && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-surface-container/60 dark:border-slate-800"
          >
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[11px] font-bold text-primary uppercase">
                  Takroriy rejani tahrirlash
                </span>
                <h3 className="text-base font-bold">{editModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setEditModal(null)}
                className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Nomi *</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Summa (so‘m) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Kategoriya *</label>
                  <select
                    value={editCategoryId}
                    onChange={(e) => setEditCategoryId(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none"
                  >
                    {nonSalaryCategories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov usuli</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {PAYMENT_METHODS.map((pm) => (
                    <button
                      key={pm.id}
                      type="button"
                      onClick={() => setEditPaymentMethod(pm.id)}
                      className={`p-2 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        editPaymentMethod === pm.id
                          ? 'bg-secondary-container text-on-secondary-container border-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[15px]">{pm.icon}</span>
                      <span className="truncate">{pm.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Takroriylik davri</label>
                <div className="grid grid-cols-4 gap-1.5">
                  {CYCLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setEditCycle(opt.id)}
                      className={`h-9 rounded-xl text-xs font-bold cursor-pointer ${
                        editCycle === opt.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Keyingi to‘lov sanasi *</label>
                  <input
                    type="date"
                    required
                    value={editNextDue}
                    onChange={(e) => setEditNextDue(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                  />
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold">Tugash sanasi</label>
                    {editModal.endDateIso && (
                      <label className="flex items-center gap-1 text-[11px] text-primary cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editClearEndDate}
                          onChange={(e) => setEditClearEndDate(e.target.checked)}
                        />
                        Tozalash
                      </label>
                    )}
                  </div>
                  <input
                    type="date"
                    disabled={editClearEndDate}
                    value={editClearEndDate ? '' : editEndDate}
                    onChange={(e) => setEditEndDate(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer">
                <div>
                  <span className="text-xs font-bold block">Avtomatik yaratish (cron)</span>
                  <span className="text-[11px] text-outline">
                    Muddati kelganda tizim xarajatni avtomatik qayd etadi
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={editAutoCreate}
                  onChange={(e) => setEditAutoCreate(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>

              <div>
                <label className="text-xs font-semibold block mb-1">Izoh</label>
                <input
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Shartnoma raqami yoki qo‘shimcha ma’lumot"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  O‘zgartirish sababi (audit log uchun, ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  placeholder="Masalan: Ijara narxi yangilandi"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                disabled={savingEdit}
                onClick={() => setEditModal(null)}
                className="h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {savingEdit ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete / Cancel Confirmation Modal (§17) */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-surface-container/60 dark:border-slate-800">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">delete_forever</span>
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Rejani o‘chirish / bekor qilish
                </h3>
                <p className="text-xs text-outline mt-1 leading-relaxed">
                  <strong>{deleteTarget.title}</strong> shabloni o‘chirilsinmi? Agar ushbu rejadan
                  avval xarajatlar yaratilgan bo‘lsa, tarix saqlanib qolishi uchun reja bekor qilinadi
                  (nofaol holatga o‘tadi).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Qoldirish
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {deleting ? 'Bajarilmoqda...' : 'Ha, tasdiqlash'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Recurring History & Audit Modal (§19) */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-xl max-h-[88vh] flex flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl gap-4 border border-surface-container/60 dark:border-slate-800">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="min-w-0">
                <span className="text-[11px] font-bold text-primary uppercase">
                  Takroriy reja tarixi · {historyOccurrencesTotal} ta to‘lov
                </span>
                <h3 className="text-base font-bold truncate">{historyTarget.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer shrink-0"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setHistoryTab('occurrences')}
                className={`h-8 rounded-lg text-xs font-bold cursor-pointer ${
                  historyTab === 'occurrences'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-outline'
                }`}
              >
                To‘lovlar ({historyOccurrencesTotal})
              </button>
              <button
                type="button"
                onClick={() => setHistoryTab('audit')}
                className={`h-8 rounded-lg text-xs font-bold cursor-pointer ${
                  historyTab === 'audit'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-outline'
                }`}
              >
                Audit jurnali ({historyAudit.length})
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
              {historyError && (
                <ErrorRetryBanner
                  message={historyError}
                  onRetry={() => loadRecurringHistory(historyTarget, historyPage)}
                />
              )}

              {historyLoading ? (
                <ListRowSkeleton rows={3} />
              ) : historyTab === 'occurrences' ? (
                historyOccurrences.length === 0 ? (
                  <div className="text-center py-8 text-xs text-outline">
                    Hozircha bu reja bo‘yicha qayd etilgan to‘lovlar yo‘q
                  </div>
                ) : (
                  historyOccurrences.map((occ) => (
                    <button
                      key={occ.id}
                      type="button"
                      onClick={() => {
                        setHistoryTarget(null);
                        navigate('expense-detail', { expenseId: occ.id });
                      }}
                      className="w-full text-left p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 hover:bg-surface-container flex items-center justify-between gap-3 cursor-pointer transition-colors"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-on-surface dark:text-white truncate">
                          {occ.title}
                        </p>
                        <p className="text-[11px] text-outline mt-0.5 tabular-nums">
                          {occ.expenseDateIso} · {getPaymentMethodLabel(occ.paymentMethod)}
                        </p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <span className="text-xs font-extrabold text-primary block">
                          {formatSum(occ.amount)} so‘m
                        </span>
                        <span className="text-[10px] text-outline">Batafsil →</span>
                      </div>
                    </button>
                  ))
                )
              ) : historyAudit.length === 0 ? (
                <div className="text-center py-8 text-xs text-outline">
                  Audit yozuvlari topilmadi
                </div>
              ) : (
                historyAudit.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-primary">
                        {getAuditActionLabel(entry.action)}
                      </span>
                      <span className="text-outline tabular-nums">
                        {formatDateTime(entry.created_at)}
                      </span>
                    </div>
                    <p className="text-xs text-on-surface dark:text-white">
                      {formatAuditEntrySummary(entry)}
                    </p>
                    {entry.changed_by && (
                      <p className="text-[11px] text-outline">Kim tomonidan: {entry.changed_by}</p>
                    )}
                  </div>
                ))
              )}
            </div>

            {historyTotalPages > 1 && (
              <div className="flex items-center justify-between pt-2 border-t border-surface-container/60 dark:border-slate-800 shrink-0 text-xs">
                <button
                  type="button"
                  disabled={historyPage <= 1 || historyLoading}
                  onClick={() => void loadRecurringHistory(historyTarget, historyPage - 1)}
                  className="h-8 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Oldingi
                </button>
                <span className="text-outline tabular-nums">
                  Sahifa {historyPage} / {historyTotalPages}
                </span>
                <button
                  type="button"
                  disabled={historyPage >= historyTotalPages || historyLoading}
                  onClick={() => void loadRecurringHistory(historyTarget, historyPage + 1)}
                  className="h-8 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Keyingi
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </AppShell>
  );
};
