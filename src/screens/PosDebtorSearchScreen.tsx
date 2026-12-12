import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { DebtorDto, debtsApi } from '../services/debtsApi';

export const PosDebtorSearchScreen: React.FC = () => {
  const {
    selectedStoreId,
    nasiyaRecords,
    posCart,
    posDiscount,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    navigate,
  } = useApp();

  const [query, setQuery] = useState('');
  const [serverDebtors, setServerDebtors] = useState<DebtorDto[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedStoreId) return;
    let cancelled = false;
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await debtsApi.getDebtors(selectedStoreId, {
          search: query.trim() || undefined,
          limit: 30,
        });
        if (!cancelled) setServerDebtors(res.items || []);
      } catch {
        if (!cancelled) setServerDebtors(null);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [selectedStoreId, query]);

  const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
  const finalTotal = Math.max(0, subtotal - effectiveDiscount);

  const isMixFlow = posCheckoutDraft.paymentChannel === 'mix';
  const paidAlready = isMixFlow
    ? (posCheckoutDraft.mixCashAmount || 0) + (posCheckoutDraft.mixCardAmount || 0)
    : posCheckoutDraft.initialPaid;
  const newSaleDebt = Math.max(0, finalTotal - Math.min(finalTotal, paidAlready));

  const debtors = useMemo(() => {
    if (serverDebtors !== null) {
      return serverDebtors.map((d) => ({
        id: String(d.id),
        customerName: d.full_name,
        customerPhone: d.phone || '—',
        remainingDebt: Number(d.total_debt ?? 0),
        overdueAmount: Number(d.overdue_amount ?? 0),
        creditLimit: d.credit_limit,
        status: d.status,
      }));
    }
    const q = query.trim().toLowerCase();
    return nasiyaRecords
      .filter((r) => {
        const storeMatch = r.storeId === selectedStoreId;
        if (!storeMatch) return false;
        if (!q) return true;
        return (
          r.customerName.toLowerCase().includes(q) ||
          r.customerPhone.toLowerCase().includes(q)
        );
      })
      .map((r) => ({
        id: r.id,
        customerName: r.customerName,
        customerPhone: r.customerPhone,
        remainingDebt: Math.max(0, r.totalDebt - r.paidAmount),
        overdueAmount: r.overdueAmount ?? 0,
        creditLimit: r.creditLimit ?? null,
        status: r.status === 'closed' ? 'paid' : r.status,
      }));
  }, [serverDebtors, nasiyaRecords, selectedStoreId, query]);

  const handleSelectDebtor = (debtorId: string) => {
    updatePosCheckoutDraft({ debtorId, newDebtor: null });
    navigate(isMixFlow ? 'pos-checkout' : 'pos-nasiya-setup');
  };

  return (
    <AppShell
      mode="stack"
      title="Mavjud qarzdor qidiruvi"
      rightAction={
        <button
          type="button"
          onClick={() => navigate('pos-new-debtor')}
          className="h-9 px-3 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
        >
          <span className="material-symbols-outlined text-[16px]">person_add</span>
          <span>Yangi</span>
        </button>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-10">
        {/* Search Input */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
            search
          </span>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Mijoz ismi yoki telefon raqami..."
            className="w-full h-12 pl-10 pr-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        {/* Create New Customer Banner */}
        <button
          type="button"
          onClick={() => navigate('pos-new-debtor')}
          className="w-full p-4 rounded-2xl bg-secondary-container/60 text-on-secondary-container flex items-center justify-between gap-3 hover:bg-secondary-container transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary text-on-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">person_add</span>
            </div>
            <div className="text-left">
              <div className="text-xs font-bold">Mijoz ro‘yxatda yo‘qmi?</div>
              <div className="text-[11px] opacity-80">
                Yangi qarzdor profili ochib nasiyani darhol biriktiring
              </div>
            </div>
          </div>
          <span className="material-symbols-outlined text-[20px]">chevron_right</span>
        </button>

        {/* Debtors List */}
        {loading ? (
          <ListRowSkeleton rows={4} />
        ) : debtors.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-dashed border-surface-container-highest dark:border-slate-700 space-y-2">
            <span className="material-symbols-outlined text-[34px] text-outline">person_off</span>
            <p className="text-sm font-bold text-on-surface dark:text-white">
              Qarzdor topilmadi
            </p>
            <p className="text-xs text-outline">
              Yuqoridagi “Yangi” tugmasi orqali yangi mijoz qo‘shing
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {debtors.map((d) => {
              const projectedTotal = d.remainingDebt + newSaleDebt;
              const isOverdue = d.status === 'overdue' || d.overdueAmount > 0;
              const exceedsLimit =
                d.creditLimit !== null && d.creditLimit > 0 && projectedTotal > d.creditLimit;

              return (
                <div
                  key={d.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {d.customerName}
                        </span>
                        {isOverdue && (
                          <span className="px-2 py-0.5 rounded-full bg-error-container text-error text-[10px] font-bold">
                            Muddati o‘tgan
                          </span>
                        )}
                        {exceedsLimit && (
                          <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 text-[10px] font-bold">
                            Limitdan oshadi
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-outline mt-0.5">
                        {d.customerPhone}
                        {d.creditLimit ? ` · Limit: ${formatSum(d.creditLimit)} so‘m` : ''}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-[11px] text-outline">Hozirgi qarz</div>
                      <div className="text-sm font-extrabold text-on-surface dark:text-white tabular-nums">
                        {formatSum(d.remainingDebt)} so‘m
                      </div>
                    </div>
                  </div>

                  <div className="px-3 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between text-xs">
                    <span className="text-outline">Ushbu xarid bilan jami qarz:</span>
                    <span className="font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                      {formatSum(projectedTotal)} so‘m
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('debtor-profile', { debtorId: d.id })}
                      className="h-9 px-3.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold text-on-surface-variant cursor-pointer"
                    >
                      Tarix
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectDebtor(d.id)}
                      className="flex-1 h-9 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">check</span>
                      <span>Tanlash</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
};
