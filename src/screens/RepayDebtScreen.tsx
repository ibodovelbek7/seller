import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { calculateFifoAllocation, getDebtorDocuments } from '../store/nasiyaPosStore';
import { NasiyaPayment } from '../types';

export const RepayDebtScreen: React.FC = () => {
  const {
    nasiyaRecords,
    selectedDebtorId,
    selectedDebtDocId,
    recordFifoRepayment,
    navigate,
    goBack,
  } = useApp();

  const debtor = useMemo(
    () => nasiyaRecords.find((r) => r.id === selectedDebtorId) || nasiyaRecords[0],
    [nasiyaRecords, selectedDebtorId]
  );

  const docs = useMemo(() => (debtor ? getDebtorDocuments(debtor) : []), [debtor]);
  const unpaidDocs = useMemo(
    () => docs.filter((d) => d.totalAmount - d.paidAmount > 0),
    [docs]
  );

  const totalRemaining = debtor ? Math.max(0, debtor.totalDebt - debtor.paidAmount) : 0;
  const overdueRemaining = unpaidDocs
    .filter((d) => d.status === 'overdue')
    .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const [amountStr, setAmountStr] = useState(
    String(overdueRemaining > 0 ? overdueRemaining : totalRemaining)
  );
  const [method, setMethod] = useState<NasiyaPayment['method']>('Naqd');
  const [allocationMode, setAllocationMode] = useState<'fifo' | 'manual'>(
    selectedDebtDocId && unpaidDocs.some((d) => d.id === selectedDebtDocId) ? 'manual' : 'fifo'
  );
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>(
    selectedDebtDocId && unpaidDocs.some((d) => d.id === selectedDebtDocId)
      ? [selectedDebtDocId]
      : unpaidDocs.map((d) => d.id)
  );
  const [note, setNote] = useState('');
  const [sendSms, setSendSms] = useState(true);

  if (!debtor) {
    return (
      <AppShell mode="stack" title="Qarz Qaytarish">
        <div className="p-8 text-center text-sm text-outline">Mijoz topilmadi</div>
      </AppShell>
    );
  }

  const parsedAmount = Math.min(totalRemaining, Number(amountStr.replace(/\D/g, '')) || 0);
  const allocation = useMemo(
    () => calculateFifoAllocation(docs, parsedAmount, allocationMode, selectedDocIds),
    [docs, parsedAmount, allocationMode, selectedDocIds]
  );

  const remainingAfter = Math.max(0, totalRemaining - allocation.totalApplied);
  const overdueAfter = Math.max(0, overdueRemaining - allocation.overdueClosedAmount);

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (allocation.totalApplied <= 0) return;
    const receipt = recordFifoRepayment({
      storeId: debtor.storeId,
      debtorId: debtor.id,
      amount: allocation.totalApplied,
      method,
      mode: allocationMode,
      selectedDocIds,
      note: note.trim() || undefined,
      sendSms,
    });
    if (receipt) {
      navigate('debt-repayment-receipt', {
        debtorId: debtor.id,
        repaymentReceiptId: receipt.id,
      });
    }
  };

  return (
    <AppShell mode="stack" title="Qarz Qaytarish (To‘lov)" useCloseIcon>
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto flex flex-col gap-5 pb-24 lg:pb-12">
        {/* Customer Summary Header */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-base font-extrabold text-on-surface dark:text-white">
              {debtor.customerName}
            </div>
            <div className="text-xs text-outline">{debtor.customerPhone}</div>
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
              Maks: {formatSum(totalRemaining)} so‘m
            </span>
          </div>
          <input
            type="number"
            required
            min={1000}
            max={totalRemaining}
            value={amountStr}
            onChange={(e) => setAmountStr(e.target.value)}
            className="w-full h-14 px-4 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex flex-wrap gap-2">
            {overdueRemaining > 0 && (
              <button
                type="button"
                onClick={() => setAmountStr(String(overdueRemaining))}
                className="px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold cursor-pointer"
              >
                Muddati o‘tganni yopish ({formatSum(overdueRemaining)})
              </button>
            )}
            <button
              type="button"
              onClick={() => setAmountStr(String(totalRemaining))}
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-primary text-xs font-bold cursor-pointer"
            >
              To‘liq qarzni yopish ({formatSum(totalRemaining)})
            </button>
            {[50000, 100000].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() =>
                  setAmountStr(String(Math.min(totalRemaining, parsedAmount + inc)))
                }
                className="px-3 py-1.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold tabular-nums cursor-pointer"
              >
                +{formatSum(inc)}
              </button>
            ))}
          </div>
        </section>

        {/* Payment Method */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-2.5">
          <span className="text-xs font-bold uppercase tracking-wider text-outline block">
            To‘lov usuli
          </span>
          <div className="grid grid-cols-3 gap-2.5">
            {(
              [
                { id: 'Naqd', icon: 'payments', label: 'Naqd pul' },
                { id: 'Karta', icon: 'credit_card', label: 'Terminal / Karta' },
                { id: 'Click/Payme', icon: 'qr_code_2', label: 'Click / Payme' },
              ] as { id: NasiyaPayment['method']; icon: string; label: string }[]
            ).map((m) => (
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

        {/* Allocation Mode & Live Preview */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-outline">
              Qarz hujjatlariga taqsimlash
            </span>
            <div className="flex bg-surface-container dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setAllocationMode('fifo')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  allocationMode === 'fifo' ? 'bg-primary text-on-primary' : 'text-outline'
                }`}
              >
                Avtomatik (FIFO)
              </button>
              <button
                type="button"
                onClick={() => setAllocationMode('manual')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  allocationMode === 'manual' ? 'bg-primary text-on-primary' : 'text-outline'
                }`}
              >
                Alohida hujjat
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {unpaidDocs.map((doc) => {
              const rem = Math.max(0, doc.totalAmount - doc.paidAmount);
              const preview = allocation.allocations.find((a) => a.docId === doc.id);
              const checked = allocationMode === 'fifo' || selectedDocIds.includes(doc.id);

              return (
                <div
                  key={doc.id}
                  onClick={() => allocationMode === 'manual' && toggleDocSelection(doc.id)}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    allocationMode === 'manual' ? 'cursor-pointer' : ''
                  } ${
                    checked
                      ? 'bg-surface-container-low dark:bg-slate-800 border-primary/40'
                      : 'bg-surface-container-low/40 dark:bg-slate-800/40 border-transparent opacity-60'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {allocationMode === 'manual' && (
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {}}
                        className="w-4 h-4 accent-primary shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-extrabold font-mono">{doc.docNumber}</span>
                        {doc.status === 'overdue' && (
                          <span className="px-1.5 py-0.5 rounded bg-error-container text-error text-[10px] font-bold">
                            Kechikkan
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-outline truncate">{doc.title}</div>
                    </div>
                  </div>
                  <div className="text-right shrink-0 text-xs tabular-nums">
                    <div className="font-bold">{formatSum(rem)} so‘m</div>
                    {preview && preview.appliedAmount > 0 && (
                      <div className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                        -{formatSum(preview.appliedAmount)} yopiladi
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Balance After Payment */}
        <section className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-outline">To‘lovdan keyin qoladigan qarz:</span>
            <strong className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(remainingAfter)} so‘m
            </strong>
          </div>
          {overdueAfter === 0 && overdueRemaining > 0 && (
            <div className="p-2.5 rounded-xl bg-emerald-600/10 text-emerald-800 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">verified</span>
              <span>Barcha muddati o‘tgan qarzlar 0 so‘mga tushadi!</span>
            </div>
          )}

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
              disabled={allocation.totalApplied <= 0}
              className="h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs sm:text-sm font-bold shadow-lg cursor-pointer"
            >
              To‘lovni tasdiqlash ({formatSum(allocation.totalApplied)})
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
