import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { mapExpenseDtoToItem, useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { ApiClientError, getReadableErrorMessage } from '../services/apiClient';
import {
  ExpenseAuditEntryDto,
  ExpensePaginationDto,
  expensesApi,
} from '../services/expensesApi';
import { ExpenseItem, ExpensePaymentMethod } from '../types';
import {
  formatAuditEntrySummary,
  getAuditActionLabel,
  getPaymentMethodLabel,
  isValidHttpUrl,
  PAYMENT_METHODS,
  resolveExpenseMeta,
} from '../utils/expenseMeta';

export const ExpenseDetailScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenses,
    selectedExpenseId,
    expenseCategories,
    refreshExpenses,
    updateExpenseItem,
    deleteExpense,
    navigate,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const cachedExpense = useMemo(
    () => expenses.find((e) => e.id === selectedExpenseId) || null,
    [expenses, selectedExpenseId]
  );

  const [detail, setDetail] = useState<ExpenseItem | null>(cachedExpense);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [payrollLockedError, setPayrollLockedError] = useState(false);

  const [historyItems, setHistoryItems] = useState<ExpenseAuditEntryDto[]>([]);
  const [historyPagination, setHistoryPagination] = useState<ExpensePaginationDto | null>(null);
  const [historyPage, setHistoryPage] = useState(1);

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCatId, setEditCatId] = useState('');
  const [editPaymentMethod, setEditPaymentMethod] = useState<ExpensePaymentMethod>('cash');
  const [editDateIso, setEditDateIso] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editReceiptUrl, setEditReceiptUrl] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const targetId = selectedExpenseId || cachedExpense?.id;

  const requests = useLatestRequest();
  const loadDetailAndHistory = useCallback(async () => {
    const sid = store?.id;
    const numericId = Number(targetId);
    if (!sid || !Number.isFinite(numericId) || numericId <= 0) {
      setLoading(false);
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setLoading(true);
    setError(null);
    try {
      const [detailDto, historyRes] = await Promise.all([
        expensesApi.getExpenseDetail(sid, numericId),
        expensesApi.getExpenseHistory(sid, numericId, { page: historyPage, limit: 20 }),
      ]);
      if (!isLatest()) return;
      setDetail(mapExpenseDtoToItem(detailDto, sid));
      setHistoryItems(historyRes.items || []);
      setHistoryPagination(historyRes.pagination || null);
      if (expenseCategories.length === 0) {
        void refreshExpenses(sid);
      }
    } catch (err) {
      if (!isLatest()) return;
      setError(getReadableErrorMessage(err, 'Xarajat tafsilotlarini yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [store?.id, targetId, historyPage, expenseCategories.length, refreshExpenses]);

  useEffect(() => {
    void loadDetailAndHistory();
  }, [loadDetailAndHistory]);

  const expense = (detail?.id === targetId && detail) || cachedExpense;

  if (!loading && !expense) {
    return (
      <AppShell mode="stack" title="Xarajat Tafsilotlari">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container dark:border-slate-800 space-y-3">
          <span className="material-symbols-outlined text-[36px] text-outline">
            receipt_long
          </span>
          <p className="text-sm font-bold">Xarajat topilmadi</p>
          {error && <p className="text-xs text-error">{error}</p>}
          <button
            type="button"
            onClick={goBack}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
          >
            Orqaga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  const openEditModal = () => {
    if (!expense) return;
    setEditTitle(expense.title);
    setEditAmount(String(expense.amount));
    setEditCatId(expense.categoryId || expenseCategories[0]?.id || '');
    setEditPaymentMethod(expense.paymentMethod ?? 'cash');
    setEditDateIso(expense.expenseDateIso);
    setEditNote(expense.note || '');
    setEditReceiptUrl(expense.receiptUrl || '');
    setEditOpen(true);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expense || !store?.id) return;
    const numericAmount = Number(editAmount.replace(/[^\d.]/g, ''));
    if (!editTitle.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Nomi va summa to‘g‘ri kiritilishi shart', 'warning');
      return;
    }
    if (editReceiptUrl.trim() && !isValidHttpUrl(editReceiptUrl)) {
      showToast('Hujjat havolasi to‘g‘ri http:// yoki https:// URL bo‘lishi kerak', 'warning');
      return;
    }

    const updates: {
      title?: string;
      amount?: number;
      categoryId?: string;
      paymentMethod?: ExpenseItem['paymentMethod'];
      expenseDateIso?: string;
      note?: string | null;
      receiptUrl?: string | null;
    } = {};
    if (editTitle.trim() !== expense.title) updates.title = editTitle.trim();
    if (numericAmount !== expense.amount) updates.amount = numericAmount;
    if (editCatId && editCatId !== expense.categoryId) updates.categoryId = editCatId;
    if (editPaymentMethod !== expense.paymentMethod) updates.paymentMethod = editPaymentMethod;
    if (editDateIso && editDateIso !== expense.expenseDateIso) updates.expenseDateIso = editDateIso;
    if ((editNote.trim() || '') !== (expense.note || '')) {
      updates.note = editNote.trim() || null;
    }
    if ((editReceiptUrl.trim() || '') !== (expense.receiptUrl || '')) {
      updates.receiptUrl = editReceiptUrl.trim() || null;
    }

    if (Object.keys(updates).length === 0) {
      setEditOpen(false);
      return;
    }

    setSavingEdit(true);
    try {
      const updated = await expensesApi.updateExpense(store.id, Number(expense.id), {
        ...(updates.title !== undefined ? { title: updates.title } : {}),
        ...(updates.amount !== undefined ? { amount: updates.amount } : {}),
        ...(updates.categoryId !== undefined ? { category_id: Number(updates.categoryId) } : {}),
        ...(updates.paymentMethod !== undefined
          ? { payment_method: updates.paymentMethod || 'cash' }
          : {}),
        ...(updates.expenseDateIso !== undefined ? { expense_date: updates.expenseDateIso } : {}),
        ...(updates.note !== undefined ? { note: updates.note } : {}),
        ...(updates.receiptUrl !== undefined ? { receipt_url: updates.receiptUrl } : {}),
      });
      setDetail(mapExpenseDtoToItem(updated, store.id));
      await refreshExpenses(store.id);
      await loadDetailAndHistory();
      setEditOpen(false);
      showToast('Xarajat yangilandi', 'task_alt');
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'PAYROLL_EXPENSE_LOCKED') {
        setPayrollLockedError(true);
        setEditOpen(false);
      }
      showToast(getReadableErrorMessage(err, 'Xarajatni yangilab bo‘lmadi'), 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!expense || !store?.id) return;
    setDeleting(true);
    try {
      await expensesApi.deleteExpense(store.id, Number(expense.id));
      await refreshExpenses(store.id);
      setDeleteOpen(false);
      showToast('Xarajat o‘chirildi', 'delete');
      goBack();
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'PAYROLL_EXPENSE_LOCKED') {
        setPayrollLockedError(true);
        setDeleteOpen(false);
      }
      showToast(getReadableErrorMessage(err, 'Xarajatni o‘chirib bo‘lmadi'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const meta = expense ? resolveExpenseMeta(expense, expenseCategories) : null;

  return (
    <AppShell
      mode="stack"
      title="Xarajat Tafsilotlari"
      headerBadge={
        expense ? (
          <span className="text-xs font-mono font-bold text-outline">
            #{expense.id}
          </span>
        ) : undefined
      }
    >
      {loading && !expense ? (
        <ListRowSkeleton rows={4} />
      ) : expense && meta ? (
        <div className="flex flex-col gap-4 pb-16">
          {error && <ErrorRetryBanner message={error} onRetry={() => void loadDetailAndHistory()} />}

          {payrollLockedError && (
            <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-amber-900 dark:text-amber-200 space-y-0.5">
                <p className="font-bold">Ish haqi bilan bog‘langan xarajat</p>
                <p>
                  Ushbu xarajat xodim oyligi to‘lovidan yaratilgan. Uni faqat Xodimlar → Ish haqi
                  bo‘limidan tahrirlash yoki bekor qilish mumkin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('payroll')}
                className="h-9 px-3.5 rounded-xl bg-amber-600 text-white text-xs font-bold shrink-0 cursor-pointer"
              >
                Ish haqi bo‘limiga o‘tish
              </button>
            </div>
          )}

          {/* Summary Hero Card */}
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <span
                  className={`w-9 h-9 rounded-xl flex items-center justify-center ${meta.style.bg} ${meta.style.text}`}
                >
                  <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                </span>
                <span className="text-xs font-bold text-on-surface-variant dark:text-slate-300">
                  {meta.name}
                </span>
              </div>
              {expense.isRecurring && (
                <button
                  type="button"
                  onClick={() => navigate('recurring-expenses')}
                  className="text-xs font-bold text-indigo-600 dark:text-indigo-300 flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[15px]">event_repeat</span>
                  Takroriy xarajat
                  {expense.recurringId ? ` (#${expense.recurringId})` : ''}
                </button>
              )}
            </div>

            <div>
              <p className="text-xs text-outline">To‘langan summa</p>
              <div className="text-3xl font-extrabold text-on-surface dark:text-white tracking-tight mt-0.5 tabular-nums">
                {formatSum(expense.amount)}{' '}
                <span className="text-base font-semibold text-primary">so‘m</span>
              </div>
              <h2 className="text-base font-bold text-on-surface dark:text-white mt-2">
                {expense.title}
              </h2>
            </div>
          </section>

          {/* Metadata & Receipt */}
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Xarajat ma’lumotlari
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {[
                { icon: 'storefront', label: 'Filial', value: store?.name || 'Do‘kon' },
                { icon: 'calendar_today', label: 'Xarajat sanasi', value: expense.expenseDateIso },
                ...(expense.paidDateIso && expense.paidDateIso !== expense.expenseDateIso
                  ? [{ icon: 'payments', label: 'To‘langan kun', value: expense.paidDateIso }]
                  : []),
                {
                  icon: 'account_balance_wallet',
                  label: 'To‘lov usuli',
                  value: getPaymentMethodLabel(expense.paymentMethod),
                },
                {
                  icon: 'person',
                  label: 'Kiritgan foydalanuvchi',
                  value: expense.createdByName || '—',
                },
                {
                  icon: 'schedule',
                  label: 'Yaratilgan vaqt',
                  value: expense.createdAtIso ? formatDateTime(expense.createdAtIso) : '—',
                },
                {
                  icon: 'update',
                  label: 'Oxirgi tahrir',
                  value: expense.updatedAtIso ? formatDateTime(expense.updatedAtIso) : 'Tahrirlanmagan',
                },
              ].map((row) => (
                <div key={row.label} className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline flex items-center justify-center shrink-0">
                    <span className="material-symbols-outlined text-[17px]">{row.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[11px] text-outline block">{row.label}</span>
                    <span className="text-xs font-bold text-on-surface dark:text-white break-words tabular-nums">
                      {row.value}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {expense.staffName && (
              <div className="text-sm">
                <span className="text-xs text-outline block">Ish haqi oluvchi</span>
                <strong>{expense.staffName}</strong>
              </div>
            )}
            {expense.note && (
              <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
                <span className="text-[11px] font-semibold text-outline block mb-1">Izoh</span>
                <p className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
                  {expense.note}
                </p>
              </div>
            )}

            <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[11px] font-semibold text-outline block">
                  Biriktirilgan hujjat (URL)
                </span>
                {expense.receiptUrl ? (
                  <a
                    href={expense.receiptUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-primary hover:underline truncate block mt-0.5"
                  >
                    {expense.receiptUrl}
                  </a>
                ) : (
                  <span className="text-xs text-outline">Hujjat havolasi biriktirilmagan</span>
                )}
              </div>
              {expense.receiptUrl && (
                <a
                  href={expense.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold inline-flex items-center gap-1 shrink-0"
                >
                  <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                  Ochish
                </a>
              )}
            </div>
          </section>

          {/* Audit History (§7) */}
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                O‘zgarishlar tarixi (Audit)
              </h3>
              <span className="text-xs text-outline tabular-nums">
                {historyPagination?.total_items ?? historyItems.length} ta yozuv
              </span>
            </div>

            {historyItems.length === 0 ? (
              <p className="text-xs text-outline py-2">
                Hali tahrirlash yoki o‘zgarishlar tarixi qayd etilmagan (yaratish auditga yozilmaydi).
              </p>
            ) : (
              <div className="space-y-2.5">
                {historyItems.map((entry) => (
                  <div
                    key={entry.id}
                    className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px] text-outline">
                      <span className="font-bold text-on-surface dark:text-white">
                        {getAuditActionLabel(entry.action)} · {entry.changed_by || 'Foydalanuvchi'}
                      </span>
                      <span className="tabular-nums">{formatDateTime(entry.created_at)}</span>
                    </div>
                    <p className="text-xs text-on-surface-variant dark:text-slate-300">
                      {formatAuditEntrySummary(entry)}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {historyPagination && historyPagination.total_pages > 1 && (
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={historyPage <= 1}
                  onClick={() => setHistoryPage((p) => Math.max(1, p - 1))}
                  className="h-8 px-3 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Avvalgi
                </button>
                <button
                  type="button"
                  disabled={!historyPagination.has_next}
                  onClick={() => setHistoryPage((p) => p + 1)}
                  className="h-8 px-3 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Keyingi
                </button>
              </div>
            )}
          </section>

          {/* Bottom Actions */}
          <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              onClick={openEditModal}
              className="flex-1 h-12 px-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:border-primary/50"
            >
              <span className="material-symbols-outlined text-[18px]">edit</span>
              Ma’lumotlarni tahrirlash
            </button>
            <button
              type="button"
              onClick={() => setDeleteOpen(true)}
              className="h-12 px-5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">delete</span>
              O‘chirish
            </button>
          </div>
        </div>
      ) : null}

      {/* Full Edit Modal (§5 PATCH) */}
      {editOpen && expense && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Xarajatni tahrirlash</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Xarajat nomi *</label>
                <input
                  type="text"
                  required
                  maxLength={255}
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Summa (so‘m) *</label>
                  <input
                    type="number"
                    required
                    min={1}
                    step="0.01"
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums outline-none"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">Sana *</label>
                  <input
                    type="date"
                    required
                    value={editDateIso}
                    onChange={(e) => setEditDateIso(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold block mb-1">Kategoriya</label>
                  <select
                    value={editCatId}
                    onChange={(e) => setEditCatId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-semibold block mb-1">To‘lov usuli</label>
                  <select
                    value={editPaymentMethod}
                    onChange={(e) => setEditPaymentMethod(e.target.value as ExpensePaymentMethod)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none"
                  >
                    {PAYMENT_METHODS.map((pm) => (
                      <option key={pm.id} value={pm.id}>
                        {pm.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">
                  Hujjat havolasi (bo‘sh qoldirilsa o‘chiriladi)
                </label>
                <input
                  type="url"
                  maxLength={2000}
                  value={editReceiptUrl}
                  onChange={(e) => setEditReceiptUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Izoh</label>
                <textarea
                  rows={3}
                  maxLength={4000}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {savingEdit ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteOpen && expense && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">delete_forever</span>
            </div>
            <div>
              <h3 className="text-base font-bold">Xarajatni o‘chirishni tasdiqlang</h3>
              <p className="text-xs text-outline mt-1">
                "{expense.title}" ({formatSum(expense.amount)} so‘m) yozuvi tizimdan o‘chiriladi.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'O‘chirilmoqda...' : 'O‘chirish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
