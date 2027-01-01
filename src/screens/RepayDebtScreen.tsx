import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { DebtDocumentDto, DebtorDto, debtsApi } from '../services/debtsApi';
import { NasiyaPayment } from '../types';
import { loadAllPages, pickById, sortDebtsForFifo } from '../utils/safeSelection';

const PAYMENT_METHODS: Array<{
  id: NasiyaPayment['method'];
  icon: string;
  label: string;
}> = [
  { id: 'Naqd', icon: 'payments', label: 'Naqd' },
  { id: 'Karta', icon: 'credit_card', label: 'Karta' },
  { id: 'Click/Payme', icon: 'qr_code_2', label: 'Click' },
  { id: 'Payme', icon: 'account_balance_wallet', label: 'Payme' },
  { id: 'Bank o‘tkazma', icon: 'account_balance', label: 'Bank' },
];

export const RepayDebtScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    selectedDebtorId,
    selectedDebtDocId,
    recordFifoRepayment,
    navigate,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const debtorIdNum = Number(selectedDebtorId || 0);

  const [debtor, setDebtor] = useState<DebtorDto | null>(null);
  const [docs, setDocs] = useState<DebtDocumentDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [amountStr, setAmountStr] = useState('');
  const [method, setMethod] = useState<NasiyaPayment['method']>('Naqd');
  const [allocationMode, setAllocationMode] = useState<'fifo' | 'manual'>(
    selectedDebtDocId ? 'manual' : 'fifo'
  );
  const [selectedDocId, setSelectedDocId] = useState<string>(selectedDebtDocId || '');
  const [docNotice, setDocNotice] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [sendSms, setSendSms] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const requests = useLatestRequest();
  const loadDebtorDetail = useCallback(async () => {
    if (!store?.id || !Number.isFinite(debtorIdNum) || debtorIdNum <= 0) {
      setLoading(false);
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setLoading(true);
    setError(null);
    try {
      let loadedDebtor: DebtorDto | null = null;
      const list = await loadAllPages(async (page) => {
        const res = await debtsApi.getDebtorDetail(store.id, debtorIdNum, {
          status: 'all',
          page,
          limit: 100,
        });
        loadedDebtor ??= res.debtor;
        return { items: res.debts || [], hasNext: Boolean(res.pagination?.has_next) };
      });
      if (!isLatest() || !loadedDebtor) return;
      const current: DebtorDto = loadedDebtor;
      setDebtor(current);
      setDocs(list);
      setDocNotice(null);

      if (selectedDebtDocId) {
        // Aniq qarz uchun kelingan: u topilmasa yoki yopilgan bo‘lsa, pul qayerga yozilishini
        // foydalanuvchi o‘zi tanlaydi. Boshqa hujjat ham, FIFO ham jimgina qo‘yilmaydi.
        const targetDoc = pickById(list, selectedDebtDocId);
        const payable = targetDoc && Number(targetDoc.remaining_amount) > 0 ? targetDoc : null;
        setAllocationMode('manual');
        setSelectedDocId(payable ? String(payable.id) : '');
        setAmountStr(payable ? String(payable.remaining_amount) : '');
        if (!payable) {
          setDocNotice(
            targetDoc
              ? 'Tanlangan qarz allaqachon yopilgan. To‘lov qaysi qarzga yozilishini pastda tanlang.'
              : 'Tanlangan qarz hujjati topilmadi. To‘lov qaysi qarzga yozilishini pastda tanlang.'
          );
        }
      } else {
        setAllocationMode('fifo');
        setSelectedDocId('');
        const initAmt = current.overdue_amount > 0 ? current.overdue_amount : current.total_debt;
        setAmountStr(String(Math.max(0, initAmt)));
      }
    } catch (err) {
      if (!isLatest()) return;
      setError(err instanceof Error ? err.message : 'Qarzdor ma’lumotlarini yuklab bo‘lmadi');
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [store?.id, debtorIdNum, selectedDebtDocId]);

  useEffect(() => {
    void loadDebtorDetail();
  }, [loadDebtorDetail]);

  const unpaidDocs = useMemo(
    () => docs.filter((d) => Number(d.remaining_amount) > 0),
    [docs]
  );

  const totalRemaining = Number(debtor?.total_debt ?? 0);
  const overdueRemaining = Number(debtor?.overdue_amount ?? 0);

  const activeSelectedDoc = useMemo(
    () => pickById(unpaidDocs, selectedDocId),
    [unpaidDocs, selectedDocId]
  );

  const maxPayable =
    allocationMode === 'manual'
      ? Number(activeSelectedDoc?.remaining_amount ?? 0)
      : totalRemaining;

  const rawAmount = Number(amountStr.replace(/[^\d.]/g, '')) || 0;
  const effectiveAmount = Math.min(maxPayable, Math.max(0, rawAmount));

  // Client-side preview matching backend FIFO order (oldest debt first)
  const fifoPreviewMap = useMemo(() => {
    const map = new Map<number, number>();
    if (allocationMode === 'manual') {
      if (activeSelectedDoc && effectiveAmount > 0) {
        map.set(
          activeSelectedDoc.id,
          Math.min(Number(activeSelectedDoc.remaining_amount), effectiveAmount)
        );
      }
      return map;
    }

    const sorted = sortDebtsForFifo(unpaidDocs);

    let left = effectiveAmount;
    for (const d of sorted) {
      if (left <= 0) break;
      const take = Math.min(Number(d.remaining_amount), left);
      if (take > 0) {
        map.set(d.id, take);
        left -= take;
      }
    }
    return map;
  }, [allocationMode, activeSelectedDoc, unpaidDocs, effectiveAmount]);

  const remainingAfter = Math.max(0, totalRemaining - effectiveAmount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!debtor || submitting) return;
    if (allocationMode === 'manual' && !activeSelectedDoc) {
      showToast('To‘lov uchun qarz hujjatini tanlang', 'warning');
      return;
    }
    if (effectiveAmount <= 0) {
      showToast('To‘lov summasini kiriting', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const receipt = await recordFifoRepayment({
        debtorId: String(debtor.id),
        debtorName: debtor.full_name,
        debtorPhone: debtor.phone || undefined,
        amount: effectiveAmount,
        method,
        mode: allocationMode,
        selectedDocIds:
          allocationMode === 'manual' && activeSelectedDoc
            ? [String(activeSelectedDoc.id)]
            : undefined,
        note: note.trim() || undefined,
        sendSms,
      });
      if (receipt) {
        navigate('debt-repayment-receipt', {
          debtorId: String(debtor.id),
          repaymentReceiptId: receipt.id,
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (!loading && !debtor) {
    return (
      <AppShell mode="stack" title="Qarz Qaytarish">
        <div className="p-8 text-center text-sm text-outline">
          {error || 'Mijoz topilmadi'}
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell mode="stack" title="Qarz Qaytarish (To‘lov)" useCloseIcon>
      {loading && !debtor ? (
        <div className="max-w-2xl mx-auto">
          <ListRowSkeleton rows={5} />
        </div>
      ) : debtor ? (
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto flex flex-col gap-5 pb-28 lg:pb-12">
          {/* Customer Summary Header */}
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-base font-extrabold text-on-surface dark:text-white">
                {debtor.full_name}
              </div>
              <div className="text-xs text-outline">{debtor.phone || '—'}</div>
            </div>
            <div className="text-right">
              <div className="text-[11px] text-outline">Jami qolgan qarz</div>
              <div className="text-lg font-extrabold text-error tabular-nums">
                {formatSum(totalRemaining)} so‘m
              </div>
              {overdueRemaining > 0 && (
                <div className="text-[11px] font-bold text-error tabular-nums">
                  Shundan kechikkan: {formatSum(overdueRemaining)} so‘m
                </div>
              )}
            </div>
          </section>

          {/* Repayment Amount Input + Shortcuts */}
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold uppercase tracking-wider text-outline">
                To‘lov summasi (so‘m)
              </label>
              <span className="text-[11px] text-outline tabular-nums">
                Maks: {formatSum(maxPayable)} so‘m
              </span>
            </div>
            <input
              type="number"
              required
              min={1}
              max={maxPayable > 0 ? maxPayable : undefined}
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full h-14 px-4 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex flex-wrap gap-2">
              {overdueRemaining > 0 && allocationMode === 'fifo' && (
                <button
                  type="button"
                  onClick={() => setAmountStr(String(overdueRemaining))}
                  className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold cursor-pointer"
                >
                  Kechikkan ({formatSum(overdueRemaining)})
                </button>
              )}
              <button
                type="button"
                onClick={() => setAmountStr(String(maxPayable))}
                className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary text-xs font-bold cursor-pointer"
              >
                To‘liq yopish ({formatSum(maxPayable)})
              </button>
              {[50000, 100000].map((inc) => (
                <button
                  key={inc}
                  type="button"
                  onClick={() =>
                    setAmountStr(String(Math.min(maxPayable, effectiveAmount + inc)))
                  }
                  className="px-3 py-1.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold tabular-nums cursor-pointer"
                >
                  +{formatSum(inc)}
                </button>
              ))}
            </div>
          </section>

          {/* All 5 Payment Methods */}
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-outline block">
              To‘lov usuli
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {PAYMENT_METHODS.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMethod(m.id)}
                  className={`p-3 rounded-xl border text-center space-y-1 cursor-pointer transition-colors ${
                    method === m.id
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 border-transparent text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  <span className="material-symbols-outlined text-[20px] block mx-auto">{m.icon}</span>
                  <span className="text-xs font-bold block">{m.label}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Allocation Mode & Document Selector */}
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-outline">
                Qarz hujjatlariga taqsimlash
              </span>
              <div className="flex bg-surface-container dark:bg-slate-800 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => {
                    setAllocationMode('fifo');
                    setDocNotice(null);
                    setAmountStr(String(totalRemaining));
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    allocationMode === 'fifo' ? 'bg-primary text-on-primary' : 'text-outline'
                  }`}
                >
                  Avtomatik (FIFO)
                </button>
                <button
                  type="button"
                  disabled={unpaidDocs.length === 0}
                  onClick={() => {
                    setAllocationMode('manual');
                    setAmountStr(
                      activeSelectedDoc ? String(activeSelectedDoc.remaining_amount) : ''
                    );
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-bold disabled:opacity-40 cursor-pointer ${
                    allocationMode === 'manual' ? 'bg-primary text-on-primary' : 'text-outline'
                  }`}
                >
                  Bitta hujjatga
                </button>
              </div>
            </div>

            {(docNotice || (allocationMode === 'manual' && !activeSelectedDoc)) && (
              <p
                role="alert"
                className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-semibold text-amber-900 dark:text-amber-200"
              >
                {docNotice || 'To‘lov yoziladigan qarz hujjatini tanlang.'}
              </p>
            )}
            {unpaidDocs.length === 0 ? (
              <div className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-outline text-center">
                To‘lanmagan alohida qarz hujjatlari topilmadi
              </div>
            ) : (
              <div className="space-y-2">
                {unpaidDocs.map((doc) => {
                  const previewApplied = fifoPreviewMap.get(doc.id) || 0;
                  const isSelected =
                    allocationMode === 'fifo' || activeSelectedDoc?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      disabled={allocationMode !== 'manual'}
                      onClick={() => {
                        setSelectedDocId(String(doc.id));
                        setDocNotice(null);
                        setAmountStr(String(doc.remaining_amount));
                      }}
                      className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-3 ${
                        allocationMode === 'manual' ? 'cursor-pointer' : 'cursor-default'
                      } ${
                        isSelected
                          ? 'bg-surface-container-low dark:bg-slate-800 border-primary/40'
                          : 'bg-surface-container-low/40 dark:bg-slate-800/40 border-transparent opacity-60'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {allocationMode === 'manual' && (
                          <input
                            type="radio"
                            name="selectedDebtDoc"
                            checked={activeSelectedDoc?.id === doc.id}
                            readOnly
                            className="w-4 h-4 accent-primary shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-extrabold font-mono">
                              {doc.receipt_number || `#QZ-${doc.id}`}
                            </span>
                            {doc.status === 'overdue' && (
                              <span className="px-1.5 py-0.5 rounded bg-error-container text-error text-[10px] font-bold">
                                Muddati o‘tgan
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-outline truncate">
                            {doc.note || 'Nasiya'} · Muddat:{' '}
                            {doc.due_date ? formatDateShort(doc.due_date) : '—'}
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0 text-xs tabular-nums">
                        <div className="font-bold">{formatSum(doc.remaining_amount)} so‘m</div>
                        {previewApplied > 0 && (
                          <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                            -{formatSum(previewApplied)} yopiladi
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>

          {/* Balance After Payment */}
          <section className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-outline">To‘lovdan keyin qoladigan qarz:</span>
              <strong className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
                {formatSum(remainingAfter)} so‘m
              </strong>
            </div>

            <div className="pt-1 space-y-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Izoh (ixtiyoriy, masalan: Oylikdan qaytarildi)"
                className="w-full h-10 px-3 rounded-xl bg-white/90 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <label className="flex items-center justify-between cursor-pointer">
                <span className="text-xs font-semibold text-on-surface dark:text-white">
                  Mijozga SMS kvitansiya yuborish
                </span>
                <input
                  type="checkbox"
                  checked={sendSms}
                  onChange={(e) => setSendSms(e.target.checked)}
                  className="w-4 h-4 accent-primary"
                />
              </label>
            </div>
          </section>

          {/* Sticky Submit */}
          <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
            <div className="max-w-2xl mx-auto grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={goBack}
                className="h-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs sm:text-sm font-bold shadow-md cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={effectiveAmount <= 0 || submitting}
                className="h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs sm:text-sm font-bold shadow-lg cursor-pointer"
              >
                {submitting
                  ? 'Yuborilmoqda...'
                  : `To‘lovni tasdiqlash (${formatSum(effectiveAmount)})`}
              </button>
            </div>
          </div>
        </form>
      ) : null}
    </AppShell>
  );
};
