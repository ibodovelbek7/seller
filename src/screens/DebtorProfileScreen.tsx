import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getDebtorDocuments } from '../store/nasiyaPosStore';
import { DebtDocument } from '../types';

type TimelineFilter = 'all' | 'active' | 'closed' | 'overdue';

export const DebtorProfileScreen: React.FC = () => {
  const {
    nasiyaRecords,
    selectedDebtorId,
    repaymentReceipts,
    navigate,
    sendDebtReminder,
    showToast,
  } = useApp();

  const debtor = useMemo(
    () => nasiyaRecords.find((r) => r.id === selectedDebtorId) || nasiyaRecords[0],
    [nasiyaRecords, selectedDebtorId]
  );

  const [filter, setFilter] = useState<TimelineFilter>('all');
  const [loadingFilter, setLoadingFilter] = useState(false);

  const switchFilter = (next: TimelineFilter) => {
    if (next === filter) return;
    setFilter(next);
    setLoadingFilter(true);
    window.setTimeout(() => setLoadingFilter(false), 160);
  };

  if (!debtor) {
    return (
      <AppShell mode="stack" title="Mijoz Profili">
        <div className="p-8 text-center text-sm text-outline">Mijoz topilmadi</div>
      </AppShell>
    );
  }

  const docs = getDebtorDocuments(debtor);
  const remainingTotal = Math.max(0, debtor.totalDebt - debtor.paidAmount);
  const overdueAmount = docs
    .filter((d) => d.status === 'overdue')
    .reduce((acc, d) => acc + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const discipline =
    debtor.disciplineScore ??
    (debtor.totalDebt > 0 ? Math.min(100, Math.max(45, Math.round((debtor.paidAmount / debtor.totalDebt) * 100) + 35)) : 100);

  const debtorReceipts = repaymentReceipts.filter((r) => r.debtorId === debtor.id);

  const filteredDocs = docs.filter((d) => {
    const rem = Math.max(0, d.totalAmount - d.paidAmount);
    if (filter === 'active') return rem > 0;
    if (filter === 'closed') return rem === 0 || d.status === 'closed';
    if (filter === 'overdue') return d.status === 'overdue' && rem > 0;
    return true;
  });

  const getDocStatusBadge = (doc: DebtDocument) => {
    const rem = Math.max(0, doc.totalAmount - doc.paidAmount);
    if (rem === 0 || doc.status === 'closed') {
      return {
        label: 'To‘langan',
        cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
      };
    }
    if (doc.status === 'overdue') {
      return {
        label: `${doc.daysOverdue || 3} kun kechikdi`,
        cls: 'bg-error-container text-error dark:bg-rose-950/60 dark:text-rose-300',
      };
    }
    if (doc.status === 'due_today') {
      return {
        label: 'Bugun muddati',
        cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300',
      };
    }
    return {
      label: `Muddat: ${doc.dueDateLabel}`,
      cls: 'bg-secondary-container text-on-secondary-container dark:bg-emerald-950/50 dark:text-emerald-300',
    };
  };

  return (
    <AppShell
      mode="stack"
      title="Qarzdor Tafsilotlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-[11px] font-bold tabular-nums">
          {docs.length} ta hujjat
        </span>
      }
      rightAction={
        <a
          href={`tel:${debtor.customerPhone.replace(/\s/g, '')}`}
          onClick={() => showToast(`${debtor.customerName}ga qo‘ng‘iroq qilinmoqda`, 'call')}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[17px]">call</span>
          <span className="hidden sm:inline">Qo‘ng‘iroq</span>
        </a>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Customer Profile Card */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-14 h-14 rounded-2xl bg-primary text-on-primary font-extrabold text-lg flex items-center justify-center shrink-0">
                {debtor.customerName
                  .split(' ')
                  .slice(0, 2)
                  .map((w) => w[0])
                  .join('')
                  .toUpperCase()}
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-lg font-extrabold text-on-surface dark:text-white">
                    {debtor.customerName}
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 text-[11px] font-bold">
                    <span className="material-symbols-outlined text-[13px]">verified</span>
                    Intizom {discipline}%
                  </span>
                </div>
                <div className="text-xs text-outline mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <span className="material-symbols-outlined text-[14px]">call</span>
                    {debtor.customerPhone}
                  </span>
                  {debtor.customerAddress && (
                    <span className="inline-flex items-center gap-1">
                      <span className="material-symbols-outlined text-[14px]">location_on</span>
                      {debtor.customerAddress}
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  sendDebtReminder({
                    storeId: debtor.storeId,
                    debtorId: debtor.id,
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
                    storeId: debtor.storeId,
                    debtorId: debtor.id,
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
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="p-3.5 rounded-2xl bg-surface-container-low dark:bg-slate-800/80">
              <span className="text-[11px] font-semibold text-outline uppercase tracking-wider">
                Joriy qolgan qarz
              </span>
              <div className="text-xl font-extrabold text-on-surface dark:text-white mt-1 tabular-nums">
                {formatSum(remainingTotal)} so‘m
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-900/50">
              <span className="text-[11px] font-semibold text-error uppercase tracking-wider">
                Muddati o‘tgan qism
              </span>
              <div className="text-xl font-extrabold text-error mt-1 tabular-nums">
                {formatSum(overdueAmount)} so‘m
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50">
              <span className="text-[11px] font-semibold text-primary dark:text-emerald-400 uppercase tracking-wider">
                Jami qaytarilgan
              </span>
              <div className="text-xl font-extrabold text-primary dark:text-emerald-400 mt-1 tabular-nums">
                {formatSum(debtor.paidAmount)} so‘m
              </div>
            </div>
          </div>

          {/* Repayment Discipline Bar */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-on-surface-variant dark:text-slate-300">
                To‘lov intizomi darajasi
              </span>
              <span className="font-bold text-primary tabular-nums">{discipline}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-primary to-emerald-400"
                style={{ width: `${discipline}%` }}
              />
            </div>
          </div>
        </section>

        {/* Quick Actions Bar */}
        <section className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate('add-debt', { debtorId: debtor.id })}
            className="h-12 px-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px] text-primary">add_circle</span>
            <span>Qarz qo‘shish</span>
          </button>
          <button
            type="button"
            disabled={remainingTotal === 0}
            onClick={() => navigate('repay-debt', { debtorId: debtor.id })}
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
              { id: 'all', label: `Barcha amallar (${docs.length})` },
              { id: 'active', label: 'Faol qarzlar' },
              { id: 'overdue', label: 'Kechikkanlar' },
              { id: 'closed', label: 'Qaytarilganlar' },
            ] as { id: TimelineFilter; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => switchFilter(tab.id)}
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
        {loadingFilter ? (
          <ListRowSkeleton rows={3} />
        ) : (
          <section className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
              Qarz hujjatlari tarixi
            </h3>

            {filteredDocs.length === 0 ? (
              <div className="p-6 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-center text-xs text-outline">
                Ushbu bo‘limda qarz hujjatlari mavjud emas
              </div>
            ) : (
              <div className="space-y-2.5">
                {filteredDocs.map((doc) => {
                  const rem = Math.max(0, doc.totalAmount - doc.paidAmount);
                  const badge = getDocStatusBadge(doc);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() =>
                        navigate('debt-detail', { debtorId: debtor.id, debtDocId: doc.id })
                      }
                      className="w-full text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 hover:border-primary/40 transition-all space-y-2.5 cursor-pointer"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-extrabold text-on-surface dark:text-white font-mono">
                              {doc.docNumber}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 mt-1 line-clamp-1">
                            {doc.title}
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                            {formatSum(rem)} so‘m
                          </div>
                          <div className="text-[11px] text-outline tabular-nums">
                            Jami: {formatSum(doc.totalAmount)} so‘m
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-outline pt-1 border-t border-surface-container dark:border-slate-800">
                        <span>Sana: {doc.issueDateLabel} · {doc.reason}</span>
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
          </section>
        )}

        {/* Recent Repayment Receipts */}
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
                      debtorId: debtor.id,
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
      </div>
    </AppShell>
  );
};
