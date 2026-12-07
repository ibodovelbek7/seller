import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getDebtorDocuments } from '../store/nasiyaPosStore';

export const DebtDetailScreen: React.FC = () => {
  const {
    nasiyaRecords,
    posTransactions,
    selectedDebtorId,
    selectedDebtDocId,
    navigate,
    sendDebtReminder,
  } = useApp();

  const { debtor, doc } = useMemo(() => {
    const foundDebtor =
      nasiyaRecords.find((r) => r.id === selectedDebtorId) || nasiyaRecords[0];
    const docs = foundDebtor ? getDebtorDocuments(foundDebtor) : [];
    const foundDoc = docs.find((d) => d.id === selectedDebtDocId) || docs[0];
    return { debtor: foundDebtor, doc: foundDoc };
  }, [nasiyaRecords, selectedDebtorId, selectedDebtDocId]);

  const [posAccordionOpen, setPosAccordionOpen] = useState(true);

  if (!debtor || !doc) {
    return (
      <AppShell mode="stack" title="Qarz Hujjati">
        <div className="p-8 text-center text-sm text-outline">Qarz hujjati topilmadi</div>
      </AppShell>
    );
  }

  const remaining = Math.max(0, doc.totalAmount - doc.paidAmount);
  const pct = doc.totalAmount > 0 ? Math.round((doc.paidAmount / doc.totalAmount) * 100) : 100;
  const linkedPosTx = doc.originPosId
    ? posTransactions.find((t) => t.id === doc.originPosId)
    : posTransactions.find((t) => t.receiptNumber === doc.originReceiptNumber);

  return (
    <AppShell
      mode="stack"
      title={`Qarz hujjati ${doc.docNumber}`}
      headerBadge={
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            remaining === 0 || doc.status === 'closed'
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : doc.status === 'overdue'
              ? 'bg-error-container text-error'
              : 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
          }`}
        >
          {remaining === 0
            ? 'Yopilgan'
            : doc.status === 'overdue'
            ? `${doc.daysOverdue || 3} kun kechikdi`
            : `Muddat: ${doc.dueDateLabel}`}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-24 lg:pb-12">
        {/* Hero Balance Card */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                Hujjat bo‘yicha qolgan qarz
              </span>
              <div className="text-3xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                {formatSum(remaining)}{' '}
                <span className="text-sm font-semibold text-outline">so‘m</span>
              </div>
              <div className="text-xs text-outline mt-1">
                Berilgan sana: {doc.issueDateLabel} · Muddati: {doc.dueDateLabel}
              </div>
            </div>

            <div className="text-right">
              <div className="text-[11px] text-outline">Boshlang‘ich qarz</div>
              <div className="text-base font-bold tabular-nums">{formatSum(doc.totalAmount)} so‘m</div>
              <div className="text-[11px] text-primary font-semibold tabular-nums mt-0.5">
                To‘langan: {formatSum(doc.paidAmount)} so‘m
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-outline tabular-nums">
              <span>Qaytarish jarayoni</span>
              <span className="font-bold text-primary">{pct}%</span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  remaining === 0 ? 'bg-emerald-500' : doc.status === 'overdue' ? 'bg-error' : 'bg-primary'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </section>

        {/* Customer Summary Bar */}
        <button
          type="button"
          onClick={() => navigate('debtor-profile', { debtorId: debtor.id })}
          className="w-full text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex items-center justify-between gap-3 cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-primary/10 text-primary font-extrabold flex items-center justify-center shrink-0">
              {debtor.customerName
                .split(' ')
                .slice(0, 2)
                .map((w) => w[0])
                .join('')}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                {debtor.customerName}
              </div>
              <div className="text-xs text-outline truncate">{debtor.customerPhone}</div>
            </div>
          </div>
          <span className="text-xs font-bold text-primary flex items-center gap-1 shrink-0">
            <span>Mijoz profili</span>
            <span className="material-symbols-outlined text-[17px]">chevron_right</span>
          </span>
        </button>

        {/* Origin POS Sale Accordion */}
        {(doc.originReceiptNumber || linkedPosTx) && (
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 overflow-hidden">
            <button
              type="button"
              onClick={() => setPosAccordionOpen((o) => !o)}
              className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left cursor-pointer hover:bg-surface-container-low/60 dark:hover:bg-slate-800/50"
            >
              <div className="flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[20px] text-primary">receipt_long</span>
                <div>
                  <div className="text-xs font-bold text-on-surface dark:text-white">
                    Asl kassa cheki {doc.originReceiptNumber || linkedPosTx?.receiptNumber}
                  </div>
                  <div className="text-[11px] text-outline">{doc.reason}</div>
                </div>
              </div>
              <span className="material-symbols-outlined text-[20px] text-outline">
                {posAccordionOpen ? 'expand_less' : 'expand_more'}
              </span>
            </button>

            {posAccordionOpen && (
              <div className="px-4 pb-4 pt-1 border-t border-surface-container dark:border-slate-800 space-y-3">
                {doc.initialPosTotal !== undefined && (
                  <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
                    <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                      <span className="text-[10px] text-outline block">Chek summasi</span>
                      <strong className="tabular-nums">{formatSum(doc.initialPosTotal)}</strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800">
                      <span className="text-[10px] text-outline block">Kassada to‘langan</span>
                      <strong className="text-primary tabular-nums">
                        {formatSum(doc.initialPosPaid || 0)}
                      </strong>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/30">
                      <span className="text-[10px] text-error block">Qarzga o‘tgan</span>
                      <strong className="text-error tabular-nums">{formatSum(doc.totalAmount)}</strong>
                    </div>
                  </div>
                )}

                {linkedPosTx && (
                  <div className="space-y-1.5 bg-surface-container-low dark:bg-slate-800/70 p-3 rounded-xl text-xs">
                    {linkedPosTx.items.map((it, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2">
                        <span className="truncate">
                          {it.qty}× {it.name}
                        </span>
                        <span className="font-semibold tabular-nums shrink-0">
                          {formatSum(it.qty * it.unitPrice)} so‘m
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {linkedPosTx && (
                  <button
                    type="button"
                    onClick={() =>
                      navigate('pos-transaction-detail', { posTransactionId: linkedPosTx.id })
                    }
                    className="h-9 px-3.5 rounded-xl bg-primary/10 text-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[16px]">open_in_new</span>
                    <span>To‘liq kassa chekini ochish</span>
                  </button>
                )}
              </div>
            )}
          </section>
        )}

        {/* Repayment History */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
            Ushbu hujjat bo‘yicha to‘lovlar tarixi ({doc.payments.length})
          </h3>
          {doc.payments.length === 0 ? (
            <div className="py-5 text-center text-xs text-outline bg-surface-container-low dark:bg-slate-800/60 rounded-xl">
              Hali ushbu qarz hujjati bo‘yicha to‘lov kiritilmagan
            </div>
          ) : (
            <div className="divide-y divide-surface-container dark:divide-slate-800">
              {doc.payments.map((p) => (
                <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-bold text-on-surface dark:text-white">
                      {p.receiptNumber || 'To‘lov'} · {p.method}
                    </div>
                    <div className="text-[11px] text-outline">
                      {p.dateLabel}
                      {p.cashierName ? ` · ${p.cashierName}` : ''}
                      {p.note ? ` · ${p.note}` : ''}
                    </div>
                  </div>
                  <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums shrink-0">
                    +{formatSum(p.amount)} so‘m
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Note & SMS Status */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-on-surface dark:text-white">
              Izoh va Eslatma holati
            </span>
            <span
              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                doc.smsSent
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-surface-container text-outline'
              }`}
            >
              {doc.smsSent ? `Yuborilgan (${doc.smsSentAtLabel || 'Yaqinda'})` : 'SMS yuborilmagan'}
            </span>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
            {doc.note || doc.title}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                sendDebtReminder({
                  storeId: debtor.storeId,
                  debtorId: debtor.id,
                  docId: doc.id,
                  channel: 'sms',
                })
              }
              className="flex-1 h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">sms</span>
              <span>SMS eslatma yuborish</span>
            </button>
            <button
              type="button"
              onClick={() =>
                sendDebtReminder({
                  storeId: debtor.storeId,
                  debtorId: debtor.id,
                  docId: doc.id,
                  channel: 'telegram',
                })
              }
              className="flex-1 h-10 rounded-xl bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[17px]">send</span>
              <span>Telegram eslatma</span>
            </button>
          </div>
        </section>
      </div>

      {/* Bottom Sticky Action */}
      {remaining > 0 && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              onClick={() =>
                navigate('repay-debt', { debtorId: debtor.id, debtDocId: doc.id })
              }
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">payments</span>
              <span>Ushbu qarzni qaytarish ({formatSum(remaining)} so‘m)</span>
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
