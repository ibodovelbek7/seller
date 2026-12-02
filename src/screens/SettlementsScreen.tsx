import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SettlementStatus } from '../types';

const STATUS_BADGE: Record<SettlementStatus, { label: string; cls: string }> = {
  paid: {
    label: 'O‘tkazildi ✓',
    cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  processing: {
    label: 'Jarayonda',
    cls: 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300',
  },
  pending: {
    label: 'Yechishga tayyor',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
};

export const SettlementsScreen: React.FC = () => {
  const { stores, selectedStoreId, settlements, requestSettlementPayout } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const storeSettlements = useMemo(
    () => settlements.filter((s) => s.storeId === store.id),
    [settlements, store.id]
  );

  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState(String(store.pendingSettlement));
  const [bankAccount, setBankAccount] = useState(
    storeSettlements[0]?.bankAccount || 'Kapitalbank ··· 4481'
  );

  const totalPaid = storeSettlements
    .filter((s) => s.status === 'paid')
    .reduce((acc, s) => acc + s.netAmount, 0);

  const handleRequestPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(payoutAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0 || numeric > store.pendingSettlement) return;
    requestSettlementPayout(store.id, numeric, bankAccount);
    setPayoutOpen(false);
  };

  return (
    <AppShell
      mode="stack"
      title="Platforma To‘lovlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Hero Balance Card */}
        <div className="rounded-2xl bg-gradient-to-br from-primary via-primary-container to-secondary text-on-primary p-5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-on-primary/80">
              {store.name} · Yechib olishga tayyor balans
            </span>
            <div className="text-3xl font-bold tabular-nums">
              {formatSum(store.pendingSettlement)}{' '}
              <span className="text-base font-medium">so‘m</span>
            </div>
            <div className="text-xs text-on-primary/80">
              Hisob raqami: {bankAccount} · Platforma komissiyasi: 8%
            </div>
          </div>

          <button
            type="button"
            disabled={store.pendingSettlement <= 0}
            onClick={() => {
              setPayoutAmount(String(store.pendingSettlement));
              setPayoutOpen(true);
            }}
            className="h-12 px-5 rounded-xl bg-surface-container-lowest text-primary font-bold text-sm shadow-sm disabled:opacity-50 flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">account_balance</span>
            <span>Pul yechib olish</span>
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Jami o‘tkazilgan mablag‘</span>
            <div className="text-xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
              {formatSum(totalPaid)} <span className="text-xs font-normal">so‘m</span>
            </div>
          </div>
          <div className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <span className="text-xs text-outline">Keyingi avtomatik to‘lov</span>
            <div className="text-xl font-bold text-primary dark:text-emerald-400 mt-1">
              Dushanba, 10:00
            </div>
          </div>
        </div>

        {/* Settlement History */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 lg:p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
          <h3 className="text-base font-bold text-on-surface dark:text-white">
            Hisob-kitoblar tarixi
          </h3>

          <div className="space-y-2.5">
            {storeSettlements.map((stl) => {
              const badge = STATUS_BADGE[stl.status];
              return (
                <div
                  key={stl.id}
                  className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-on-surface dark:text-white font-mono">
                        {stl.referenceCode}
                      </span>
                      <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </div>
                    <div className="text-xs text-outline">
                      Davr: {stl.periodLabel} · {stl.bankAccount} · {stl.dateLabel}
                    </div>
                  </div>

                  <div className="sm:text-right space-y-0.5">
                    <div className="text-base font-bold text-primary dark:text-emerald-400 tabular-nums">
                      +{formatSum(stl.netAmount)} so‘m
                    </div>
                    <div className="text-[11px] text-outline tabular-nums">
                      Yalpi: {formatSum(stl.grossAmount)} · Komissiya: -{formatSum(stl.commissionAmount)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Payout Modal */}
      {payoutOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleRequestPayout}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Hisob raqamga pul o‘tkazish</h3>
              <button
                type="button"
                onClick={() => setPayoutOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Yechib olinadigan summa (maks: {formatSum(store.pendingSettlement)} so‘m)
                </label>
                <input
                  type="number"
                  required
                  max={store.pendingSettlement}
                  min={10000}
                  value={payoutAmount}
                  onChange={(e) => setPayoutAmount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Qabul qiluvchi bank hisobi</label>
                <select
                  value={bankAccount}
                  onChange={(e) => setBankAccount(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="Kapitalbank ··· 4481">Kapitalbank ··· 4481</option>
                  <option value="Ipak Yo‘li Bank ··· 9012">Ipak Yo‘li Bank ··· 9012</option>
                  <option value="Hamkorbank ··· 1104">Hamkorbank ··· 1104</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPayoutOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                So‘rov yuborish
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
