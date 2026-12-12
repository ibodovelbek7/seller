import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import {
  DebtDocumentDto,
  DebtorDetailResponseDto,
  debtsApi,
} from '../services/debtsApi';
import {
  buildUpdateDebtorPayload,
  mapDebtDocumentStatusLabelUz,
  mapDebtorStatusLabelUz,
  mapDisputeStatusLabelUz,
} from '../utils/posDebtsHelpers';

type DocStatusFilter = 'all' | 'active' | 'overdue' | 'partially_paid' | 'paid';

export const DebtorProfileScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectedDebtorId,
    repaymentReceipts,
    refreshDebtors,
    navigate,
    sendDebtReminder,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const debtorIdNum = Number(selectedDebtorId || 0);

  const [filter, setFilter] = useState<DocStatusFilter>('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<DebtorDetailResponseDto | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editLimit, setEditLimit] = useState('');
  const [editNote, setEditNote] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!store?.id || !Number.isFinite(debtorIdNum) || debtorIdNum <= 0) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await debtsApi.getDebtorDetail(store.id, debtorIdNum, {
        status: filter,
        page,
        limit: 20,
      });
      setDetail(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Qarzdor ma’lumotlarini yuklab bo‘lmadi');
    } finally {
      setLoading(false);
    }
  }, [store?.id, debtorIdNum, filter, page]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const openEditModal = () => {
    if (!detail?.debtor) return;
    setEditName(detail.debtor.full_name || '');
    setEditPhone(detail.debtor.phone || '');
    setEditLimit(
      detail.debtor.credit_limit !== null && detail.debtor.credit_limit !== undefined
        ? String(detail.debtor.credit_limit)
        : ''
    );
    setEditNote(detail.debtor.note || '');
    setEditOpen(true);
  };

  const handleSaveDebtor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store?.id || !detail?.debtor || savingEdit) return;
    let payload: ReturnType<typeof buildUpdateDebtorPayload>;
    try {
      payload = buildUpdateDebtorPayload({
        fullName: editName,
        phone: editPhone,
        creditLimit: editLimit.trim() ? Number(editLimit.replace(/\D/g, '')) : null,
        note: editNote,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Ma’lumotlar noto‘g‘ri', 'warning');
      return;
    }

    setSavingEdit(true);
    try {
      await debtsApi.updateDebtor(store.id, detail.debtor.id, payload);
      showToast('Qarzdor profili yangilandi', 'check_circle');
      setEditOpen(false);
      await Promise.all([loadDetail(), refreshDebtors(store.id)]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Profilni saqlab bo‘lmadi', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  if (!loading && !detail?.debtor) {
    return (
      <AppShell mode="stack" title="Qarzdor Profili">
        <div className="p-8 text-center text-sm text-outline">
          {error || 'Qarzdor topilmadi'}
        </div>
      </AppShell>
    );
  }

  const debtor = detail?.debtor;
  const docs = detail?.debts || [];
  const pagination = detail?.pagination;
  const remainingTotal = Number(debtor?.total_debt ?? 0);
  const overdueAmount = Number(debtor?.overdue_amount ?? 0);
  const totalPaid = Number(debtor?.total_paid ?? 0);
  const creditLimit = debtor?.credit_limit ?? null;
  const limitExceeded = creditLimit !== null && remainingTotal >= creditLimit;
  const debtorReceipts = debtor
    ? repaymentReceipts.filter((r) => r.debtorId === String(debtor.id))
    : [];

  const getDocStatusBadge = (doc: DebtDocumentDto) => {
    const label = mapDebtDocumentStatusLabelUz(doc.status);
    if (doc.status === 'paid' || doc.remaining_amount <= 0) {
      return {
        label,
        cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    }
    if (doc.status === 'overdue') {
      return {
        label,
        cls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
      };
    }
    if (doc.status === 'partially_paid') {
      return {
        label,
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
      };
    }
    return {
      label: doc.due_date ? `${label} · ${formatDateShort(doc.due_date)}` : label,
      cls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Qarzdor Tafsilotlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-[11px] font-bold tabular-nums">
          {pagination?.total_items ?? docs.length} ta hujjat
        </span>
      }
      rightAction={
        debtor && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={openEditModal}
              className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">edit</span>
              <span className="hidden sm:inline">Tahrirlash</span>
            </button>
            <a
              href={`tel:${(debtor.phone || '').replace(/\s/g, '')}`}
              onClick={() => showToast(`${debtor.full_name}ga qo‘ng‘iroq qilinmoqda`, 'call')}
              className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[17px]">call</span>
              <span className="hidden sm:inline">Qo‘ng‘iroq</span>
            </a>
          </div>
        )
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {loading && !debtor ? (
          <ListRowSkeleton rows={5} />
        ) : debtor ? (
          <>
            {/* Customer Profile Card */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <div className="w-14 h-14 rounded-2xl bg-primary text-on-primary font-extrabold text-lg flex items-center justify-center shrink-0">
                    {debtor.full_name
                      .split(' ')
                      .slice(0, 2)
                      .map((w) => w[0])
                      .join('')
                      .toUpperCase()}
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-lg font-extrabold text-on-surface dark:text-white">
                        {debtor.full_name}
                      </h2>
                      <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                        {mapDebtorStatusLabelUz(debtor.status)}
                      </span>
                      {limitExceeded && (
                        <span className="px-2 py-0.5 rounded-full bg-error-container text-error text-[11px] font-bold">
                          Kredit limiti to‘lgan
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-outline mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">call</span>
                        {debtor.phone || '—'}
                      </span>
                      {debtor.nearest_due_date && (
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[14px]">event</span>
                          Yaqin muddat: {formatDateShort(debtor.nearest_due_date)}
                        </span>
                      )}
                      {debtor.last_transaction_at && (
                        <span>Oxirgi amal: {formatDateTime(debtor.last_transaction_at)}</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      sendDebtReminder({
                        storeId: store.id,
                        debtorId: String(debtor.id),
                        channel: 'telegram',
                      })
                    }
                    className="h-9 px-3 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]">send</span>
                    <span>Telegram</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      sendDebtReminder({
                        storeId: store.id,
                        debtorId: String(debtor.id),
                        channel: 'sms',
                      })
                    }
                    className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px] text-primary">sms</span>
                    <span>SMS eslatma</span>
                  </button>
                </div>
              </div>

              {/* Debt Breakdown Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-surface-container-low dark:bg-slate-800/80">
                  <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                    Qolgan qarz
                  </span>
                  <div className="text-lg font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                    {formatSum(remainingTotal)} so‘m
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50">
                  <span className="text-[11px] font-semibold text-error uppercase tracking-wider">
                    Muddati o‘tgan
                  </span>
                  <div className="text-lg font-extrabold text-error mt-1 tabular-nums">
                    {formatSum(overdueAmount)} so‘m
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50">
                  <span className="text-[11px] font-semibold text-primary dark:text-emerald-400 uppercase tracking-wider">
                    Jami qaytarilgan
                  </span>
                  <div className="text-lg font-extrabold text-primary dark:text-emerald-400 mt-1 tabular-nums">
                    {formatSum(totalPaid)} so‘m
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-surface-container-low dark:bg-slate-800/80">
                  <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                    Kredit limiti
                  </span>
                  <div className="text-lg font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                    {creditLimit !== null ? `${formatSum(creditLimit)} so‘m` : 'Cheklanmagan'}
                  </div>
                </div>
              </div>

              {debtor.note && (
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-outline">
                  Izoh: <span className="text-on-surface dark:text-white">{debtor.note}</span>
                </div>
              )}
            </section>

            {/* Quick Actions Bar */}
            <section className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => navigate('add-debt', { debtorId: String(debtor.id) })}
                className="h-12 px-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px] text-primary">add_circle</span>
                <span>Qarz qo‘shish</span>
              </button>
              <button
                type="button"
                disabled={remainingTotal <= 0}
                onClick={() => navigate('repay-debt', { debtorId: String(debtor.id) })}
                className="h-12 px-4 rounded-2xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">payments</span>
                <span>Qarz qaytarish</span>
              </button>
            </section>

            {/* Timeline Filters */}
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {(
                [
                  { id: 'all', label: 'Barcha hujjatlar' },
                  { id: 'active', label: 'Faol' },
                  { id: 'overdue', label: 'Kechikkanlar' },
                  { id: 'partially_paid', label: 'Qisman to‘langan' },
                  { id: 'paid', label: 'To‘langanlar' },
                ] as { id: DocStatusFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    filter === tab.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Debt Documents List */}
            {loading ? (
              <ListRowSkeleton rows={3} />
            ) : (
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
                  Qarz hujjatlari tarixi ({pagination?.total_items ?? docs.length})
                </h3>

                {docs.length === 0 ? (
                  <div className="p-6 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center text-xs text-outline">
                    Ushbu bo‘limda qarz hujjatlari mavjud emas
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {docs.map((doc) => {
                      const badge = getDocStatusBadge(doc);
                      return (
                        <button
                          key={doc.id}
                          type="button"
                          onClick={() =>
                            navigate('debt-detail', {
                              debtorId: String(debtor.id),
                              debtDocId: String(doc.id),
                            })
                          }
                          className="w-full text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 transition-all space-y-2.5 cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-sm font-extrabold text-on-surface dark:text-white font-mono">
                                  {doc.receipt_number || `#QZ-${doc.id}`}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                <span className="px-2 py-0.5 rounded-full bg-surface-container dark:bg-slate-800 text-[10px] font-semibold text-outline uppercase">
                                  {doc.source}
                                </span>
                                {doc.dispute_status && doc.dispute_status !== 'none' && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">
                                    {mapDisputeStatusLabelUz(doc.dispute_status)}
                                  </span>
                                )}
                              </div>
                              <div className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 mt-1 line-clamp-1">
                                {doc.note || 'Nasiya hujjati'}
                              </div>
                            </div>

                            <div className="text-right shrink-0">
                              <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                                {formatSum(doc.remaining_amount)} so‘m
                              </div>
                              <div className="text-[11px] text-outline tabular-nums">
                                Asl: {formatSum(doc.original_amount)} · To‘landi: {formatSum(doc.paid_amount)}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[11px] text-outline pt-1 border-t border-surface-container dark:border-slate-800">
                            <span>
                              {formatDateShort(doc.created_at)}
                              {doc.sale_id ? ` · Kassa #${doc.sale_id}` : ''}
                              {doc.order_id ? ` · Buyurtma #${doc.order_id}` : ''}
                            </span>
                            <span className="text-primary font-semibold inline-flex items-center gap-0.5">
                              Batafsil
                              <span className="material-symbols-outlined text-[15px]">chevron_right</span>
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {pagination && pagination.total_pages > 1 && (
                  <div className="flex items-center justify-between pt-2">
                    <span className="text-xs text-outline">
                      Sahifa {pagination.current_page} / {pagination.total_pages}
                    </span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        disabled={pagination.current_page <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Oldingi
                      </button>
                      <button
                        type="button"
                        disabled={!pagination.has_next}
                        onClick={() => setPage((p) => p + 1)}
                        className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-40 cursor-pointer"
                      >
                        Keyingi
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Recent Session Repayment Receipts */}
            {debtorReceipts.length > 0 && (
              <section className="space-y-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
                  So‘nggi to‘lov cheklari
                </h3>
                <div className="space-y-2">
                  {debtorReceipts.map((rec) => (
                    <button
                      key={rec.id}
                      type="button"
                      onClick={() =>
                        navigate('debt-repayment-receipt', {
                          debtorId: String(debtor.id),
                          repaymentReceiptId: rec.id,
                        })
                      }
                      className="w-full text-left p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-900/50 flex items-center justify-between gap-3 cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[18px]">receipt_long</span>
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-on-surface dark:text-white">
                            To‘lov cheki {rec.receiptNumber}
                          </div>
                          <div className="text-[11px] text-outline truncate">
                            {rec.dateLabel} · {rec.method} · {rec.cashierName}
                          </div>
                        </div>
                      </div>
                      <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                        +{formatSum(rec.amountPaid)} so‘m
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : null}
      </div>

      {/* Edit Debtor Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveDebtor}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Qarzdor profilini tahrirlash</h3>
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
                <label className="text-xs font-semibold block mb-1">To‘liq ism (full_name) *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Telefon raqami (phone) *</label>
                <input
                  type="text"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Kredit limiti (credit_limit, so‘m — bo‘sh = cheksiz)
                </label>
                <input
                  type="number"
                  min={0}
                  value={editLimit}
                  onChange={(e) => setEditLimit(e.target.value)}
                  placeholder="Masalan: 1500000"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Izoh (note)</label>
                <textarea
                  rows={2}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm resize-none"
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
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {savingEdit ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
