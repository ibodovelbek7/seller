import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { DebtDisputePanel } from '../components/DebtDisputePanel';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import { ApiClientError, getReadableErrorMessage } from '../services/apiClient';
import { DebtDetailResponseDto, DebtDisputeAction, debtsApi } from '../services/debtsApi';
import {
  buildUpdateDebtPayload,
  debtEntryKind,
  mapDebtDocumentStatusLabelUz,
  mapDebtPaymentMethodLabelUz,
} from '../utils/posDebtsHelpers';

export const DebtDetailScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectedDebtorId,
    selectedDebtDocId,
    refreshDebtors,
    navigate,
    sendDebtReminder,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const debtIdNum = Number(selectedDebtDocId || 0);

  const [detail, setDetail] = useState<DebtDetailResponseDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [itemsOpen, setItemsOpen] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [editDueDate, setEditDueDate] = useState('');
  const [editNote, setEditNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [resolvingDispute, setResolvingDispute] = useState(false);
  const disputeInFlight = useRef(false);

  const loadDetail = useCallback(async (signal?: AbortSignal) => {
    if (!store?.id || !Number.isFinite(debtIdNum) || debtIdNum <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await debtsApi.getDebtDetail(store.id, debtIdNum, signal);
      if (signal?.aborted) return;
      setDetail(res);
      setLoading(false);
      if (res.debt.dispute_status && res.debt.dispute_status !== 'none' && res.debt.dispute_reason === undefined) {
        const info = await debtsApi.getLegacyDisputeInfo(store.id, debtIdNum, signal).catch(() => null);
        if (info && !signal?.aborted) {
          setDetail((current) => current === res ? { ...res, debt: { ...res.debt, ...info } } : current);
        }
      }
    } catch (err) {
      if (!signal?.aborted) setError(getReadableErrorMessage(err, 'Qarz hujjatini yuklab bo‘lmadi'));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [store?.id, debtIdNum]);

  useEffect(() => {
    const controller = new AbortController();
    setDetail(null);
    void loadDetail(controller.signal);
    return () => controller.abort();
  }, [loadDetail]);

  const handleResolveDispute = async (action: DebtDisputeAction, note?: string) => {
    if (!store?.id || detail?.debt.id !== debtIdNum ||
      detail.debt.dispute_status !== 'pending' || saving || disputeInFlight.current) return;
    disputeInFlight.current = true;
    setResolvingDispute(true);
    try {
      const result = await debtsApi.resolveDebtDispute(store.id, debtIdNum, { action, note });
      setDetail((current) => {
        if (current?.debt.id !== debtIdNum) return current;
        return 'debt' in result ? result : { ...current, debt: { ...current.debt, ...result } };
      });
      showToast(action === 'confirm_debt' ? 'Qarz tasdiqlandi' : 'Qarz mijozdan olib tashlandi', 'check_circle');
      void refreshDebtors(store.id);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'E’tirozga javob yuborilmadi'), 'error');
      if (err instanceof ApiClientError && err.code.toLowerCase() === 'debt_dispute_not_pending') {
        void loadDetail();
        void refreshDebtors(store.id);
      }
    } finally {
      disputeInFlight.current = false;
      setResolvingDispute(false);
    }
  };

  const openEditModal = () => {
    if (!detail?.debt) return;
    setEditDueDate(detail.debt.due_date ? detail.debt.due_date.slice(0, 10) : '');
    setEditNote(detail.debt.note || '');
    setEditOpen(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store?.id || !detail?.debt || saving || disputeInFlight.current) return;
    let payload: ReturnType<typeof buildUpdateDebtPayload>;
    try {
      payload = buildUpdateDebtPayload({
        dueDate: editDueDate.trim() || null,
        note: editNote,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ma’lumotlar noto‘g‘ri', 'warning');
      return;
    }

    setSaving(true);
    try {
      const updated = await debtsApi.updateDebt(store.id, detail.debt.id, payload);
      setDetail((current) => current?.debt.id === updated.debt.id
        ? { ...updated, debt: { ...current.debt, ...updated.debt } }
        : current
      );
      setEditOpen(false);
      showToast('Qarz hujjati yangilandi', 'check_circle');
      void refreshDebtors(store.id);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Saqlashda xatolik', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!loading && !detail?.debt) {
    return (
      <AppShell mode="stack" title="Qarz Hujjati">
        <div className="p-8 text-center text-sm text-outline">
          {error || 'Qarz hujjati topilmadi'}
        </div>
      </AppShell>
    );
  }

  const debt = detail?.debt;
  const disputePending = debt?.dispute_status === 'pending';
  const debtorIdStr = String(detail?.debtor_id || selectedDebtorId || '');
  const items = detail?.items || [];
  const transactions = detail?.transactions || [];
  const remaining = Number(debt?.remaining_amount ?? 0);
  const original = Number(debt?.original_amount ?? 0);
  const paid = Number(debt?.paid_amount ?? 0);
  const returned = Number(debt?.returned_amount ?? 0);
  const pct = original > 0 ? Math.min(100, Math.floor(((paid + returned) / original) * 100)) : 0;

  return (
    <AppShell
      mode="stack"
      title={`Qarz hujjati ${debt?.receipt_number || `#${debtIdNum}`}`}
      headerBadge={
        debt && (
          <span
            className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
              remaining <= 0 || debt.status === 'paid'
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                : debt.status === 'overdue'
                ? 'bg-error-container text-error'
                : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
            }`}
          >
            {mapDebtDocumentStatusLabelUz(debt.status, debt.closed_reason)}
          </span>
        )
      }
      rightAction={
        debt && (
          <button
            type="button"
            disabled={resolvingDispute}
            onClick={openEditModal}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>
            <span className="hidden sm:inline">Tahrirlash</span>
          </button>
        )
      }
    >
      <div className="flex flex-col gap-5 pb-28 lg:pb-12">
        {loading && !debt ? (
          <ListRowSkeleton rows={5} />
        ) : debt ? (
          <>
            {/* Hero Balance Card */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                      Hujjat bo‘yicha qolgan qarz
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-[10px] font-bold uppercase">
                      Manba: {debt.source}
                    </span>
                  </div>
                  <div className="text-3xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                    {formatSum(remaining)}{' '}
                    <span className="text-sm font-semibold text-outline">so‘m</span>
                  </div>
                  <div className="text-xs text-outline mt-1">
                    Yaratilgan: {formatDateTime(debt.created_at)} · Muddat:{' '}
                    {debt.due_date ? formatDateShort(debt.due_date) : 'Belgilanmagan'}
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-[11px] text-outline">Asl summa</div>
                  <div className="text-base font-bold tabular-nums">{formatSum(original)} so‘m</div>
                  <div className="text-[11px] text-primary font-semibold tabular-nums mt-0.5">
                    Haqiqatda to‘langan: {formatSum(paid)} so‘m
                  </div>
                  {returned > 0 && (
                    <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold tabular-nums mt-0.5">
                      Mahsulot qaytarilgan: {formatSum(returned)} so‘m
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-outline tabular-nums">
                  <span>Yopilgan qismi</span>
                  <span className="font-bold text-primary">{pct}%</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      remaining <= 0
                        ? 'bg-emerald-500'
                        : debt.status === 'overdue'
                        ? 'bg-error'
                        : 'bg-primary'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            </section>

            {debt.dispute_status && debt.dispute_status !== 'none' && (
              <DebtDisputePanel
                key={debt.id}
                debt={debt}
                busy={resolvingDispute}
                onResolve={handleResolveDispute}
              />
            )}

            {/* Debtor & Linked Reference Shortcuts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {debtorIdStr && (
                <button
                  type="button"
                  onClick={() => navigate('debtor-profile', { debtorId: debtorIdStr })}
                  className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="text-left">
                    <span className="text-[11px] text-outline block">Qarzdor profili</span>
                    <strong className="text-xs font-bold">Mijoz #{debtorIdStr}</strong>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-primary">chevron_right</span>
                </button>
              )}
              {debt.sale_id && (
                <button
                  type="button"
                  onClick={() =>
                    navigate('pos-transaction-detail', { posTransactionId: String(debt.sale_id) })
                  }
                  className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="text-left">
                    <span className="text-[11px] text-outline block">Bog‘langan kassa cheki</span>
                    <strong className="text-xs font-bold">Sotuv #{debt.sale_id}</strong>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-primary">open_in_new</span>
                </button>
              )}
              {debt.order_id && (
                <button
                  type="button"
                  onClick={() => navigate('order-detail', { orderId: String(debt.order_id) })}
                  className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex items-center justify-between gap-2 cursor-pointer"
                >
                  <div className="text-left">
                    <span className="text-[11px] text-outline block">Bog‘langan onlayn buyurtma</span>
                    <strong className="text-xs font-bold">Buyurtma #{debt.order_id}</strong>
                  </div>
                  <span className="material-symbols-outlined text-[18px] text-primary">open_in_new</span>
                </button>
              )}
            </div>

            {/* Linked Line Items */}
            {items.length > 0 && (
              <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 overflow-hidden">
                <button
                  type="button"
                  onClick={() => setItemsOpen((o) => !o)}
                  className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="material-symbols-outlined text-[20px] text-primary">receipt_long</span>
                    <div className="text-xs font-bold">
                      Nasiyaga olingan mahsulotlar ({items.length})
                    </div>
                  </div>
                  <span className="material-symbols-outlined text-[20px] text-outline">
                    {itemsOpen ? 'expand_less' : 'expand_more'}
                  </span>
                </button>

                {itemsOpen && (
                  <div className="px-4 pb-4 pt-2 border-t border-surface-container dark:border-slate-800 space-y-2 text-xs">
                    {items.map((it, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/70 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-bold truncate">{it.name}</div>
                          <div className="text-[11px] text-outline tabular-nums">
                            {it.quantity} × {formatSum(it.unit_price)} so‘m
                          </div>
                        </div>
                        <span className="font-extrabold tabular-nums shrink-0">
                          {formatSum(it.total)} so‘m
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* Transactions Ledger */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
                Hujjat operatsiyalari tarixi ({transactions.length})
              </h3>
              {transactions.length === 0 ? (
                <div className="py-5 text-center text-xs text-outline bg-surface-container-low dark:bg-slate-800/60 rounded-xl">
                  Operatsiyalar tarixi mavjud emas
                </div>
              ) : (
                <div className="divide-y divide-surface-container dark:divide-slate-800">
                  {transactions.map((tr) => {
                    const kind = debtEntryKind(tr);
                    const isPayment = kind === 'payment';
                    return (
                      <div key={tr.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                        <div>
                          <div className="font-bold text-on-surface dark:text-white">
                            {isPayment
                              ? `To‘lov (${mapDebtPaymentMethodLabelUz(tr.payment_method)})`
                              : kind === 'return'
                                ? 'Mahsulot qaytarildi, qarz kamaydi'
                                : 'Qarz yozildi'}
                            {tr.payment_id ? ` · #${tr.payment_id}` : ''}
                          </div>
                          <div className="text-[11px] text-outline">
                            {formatDateTime(tr.created_at)}
                            {tr.note ? ` · ${tr.note}` : ''}
                          </div>
                        </div>
                        <span
                          className={`font-extrabold tabular-nums shrink-0 ${
                            isPayment
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : kind === 'return'
                                ? 'text-amber-700 dark:text-amber-300'
                                : 'text-error'
                          }`}
                        >
                          {kind === 'issue' ? '+' : '−'}
                          {formatSum(Math.abs(Number(tr.amount)))} so‘m
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Note & Reminder Actions */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold">Izoh</span>
                <button
                  type="button"
                  disabled={resolvingDispute}
                  onClick={openEditModal}
                  className="text-xs font-bold text-primary cursor-pointer"
                >
                  Tahrirlash
                </button>
              </div>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
                {debt.note || 'Izoh kiritilmagan'}
              </p>
              {!disputePending && <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    void sendDebtReminder({
                      storeId: store.id,
                      debtorId: debtorIdStr,
                      remaining,
                      dueDate: debt.due_date,
                      channel: 'sms',
                    })
                  }
                  className="flex-1 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px] text-primary">sms</span>
                  <span>SMS eslatma</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void sendDebtReminder({
                      storeId: store.id,
                      debtorId: debtorIdStr,
                      remaining,
                      dueDate: debt.due_date,
                      channel: 'telegram',
                    })
                  }
                  className="flex-1 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">send</span>
                  <span>Telegram eslatma</span>
                </button>
              </div>}
            </section>
          </>
        ) : null}
      </div>

      {/* Bottom Sticky Action */}
      {debt && remaining > 0 && !disputePending && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() =>
                navigate('repay-debt', {
                  debtorId: debtorIdStr,
                  debtDocId: String(debt.id),
                })
              }
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">payments</span>
              <span>Ushbu qarzni qaytarish ({formatSum(remaining)} so‘m)</span>
            </button>
          </div>
        </div>
      )}

      {/* Edit Debt Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveEdit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Qarz muddati va izohini tahrirlash</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Qaytarish muddati (due_date)</label>
              <input
                type="date"
                value={editDueDate}
                onChange={(e) => setEditDueDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Izoh (note)</label>
              <textarea
                rows={3}
                value={editNote}
                onChange={(e) => setEditNote(e.target.value)}
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm resize-none"
              />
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
                disabled={saving}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
