import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { SettlementStatus } from '../types';

const PERIOD_LABELS = ['Dekabr 2024', 'Yanvar 2025', 'Fevral 2025', 'Mart 2025'];

const STATUS_BADGE: Record<SettlementStatus, { label: string; icon: string; cls: string }> = {
  paid: {
    label: 'To‘langan',
    icon: 'check_circle',
    cls: 'bg-primary-fixed text-on-primary-fixed dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  processing: {
    label: 'Jarayonda',
    icon: 'hourglass_top',
    cls: 'bg-secondary-container text-on-secondary-container',
  },
  pending: {
    label: 'Navbatda',
    icon: 'schedule',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
};

type SettlementFilterTab = 'all' | 'pending' | 'paid' | 'reports';

export const SettlementsScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    settlements,
    unsettledOrders,
    ownerProfile,
    requestSettlementPayout,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const storeSettlements = useMemo(
    () => settlements.filter((s) => s.storeId === store.id),
    [settlements, store.id]
  );

  const storeUnsettled = useMemo(
    () => unsettledOrders.filter((u) => u.storeId === store.id),
    [unsettledOrders, store.id]
  );

  const [periodIdx, setPeriodIdx] = useState(2);
  const [filterTab, setFilterTab] = useState<SettlementFilterTab>('all');
  const [payoutOpen, setPayoutOpen] = useState(false);
  const [payoutAmount, setPayoutAmount] = useState(String(store.pendingSettlement));
  const [bankAccount, setBankAccount] = useState(
    storeSettlements[0]?.bankAccount || `${ownerProfile.bankName.split(' ')[0]} ··· 1001`
  );

  const filteredSettlements = useMemo(() => {
    if (filterTab === 'pending') {
      return storeSettlements.filter((s) => s.status === 'pending' || s.status === 'processing');
    }
    if (filterTab === 'paid') {
      return storeSettlements.filter((s) => s.status === 'paid');
    }
    return storeSettlements;
  }, [storeSettlements, filterTab]);

  const totalPaid = storeSettlements
    .filter((s) => s.status === 'paid')
    .reduce((acc, s) => acc + s.netAmount, 0);

  const totalPending =
    storeSettlements
      .filter((s) => s.status !== 'paid')
      .reduce((acc, s) => acc + s.netAmount, 0) || store.pendingSettlement;

  const totalGross = storeSettlements.reduce((acc, s) => acc + s.grossAmount, 0) || 21700000;
  const totalCommission =
    storeSettlements.reduce((acc, s) => acc + s.commissionAmount, 0) || 2170000;
  const logisticsHold = Math.round(totalGross * 0.03);
  const voucherComp = Math.round(totalGross * 0.018);
  const netTurnover = totalGross - totalCommission - logisticsHold + voucherComp;

  const paidPercent =
    totalPaid + totalPending > 0
      ? Math.round((totalPaid / (totalPaid + totalPending)) * 100)
      : 75;

  const unsettledNetTotal =
    storeUnsettled.reduce((acc, o) => acc + o.netAmount, 0) || store.pendingSettlement;

  const handleRequestPayout = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(payoutAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0 || numeric > store.pendingSettlement) return;
    requestSettlementPayout(store.id, numeric, bankAccount);
    setPayoutOpen(false);
  };

  const handleDownloadAct = () => {
    const text = [
      `HISOB-KITOB AKTI (SVERKA) - ${PERIOD_LABELS[periodIdx]}`,
      `Filial: ${store.name}`,
      `Jami buyurtmalar GMV: ${formatSum(totalGross)} so'm`,
      `Komissiya: -${formatSum(totalCommission)} so'm`,
      `Sof tushum: ${formatSum(netTurnover)} so'm`,
      `To'langan: ${formatSum(totalPaid)} so'm`,
      `Navbatda: ${formatSum(store.pendingSettlement)} so'm`,
    ].join('\n');
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sverka-${store.slug}-${PERIOD_LABELS[periodIdx].replace(/\s+/g, '-')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Hisob-kitob akti (Sverka) yuklab olindi', 'assignment_turned_in');
  };

  return (
    <AppShell
      mode="stack"
      title="Platforma Hisob-kitoblari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          {store.branchId}
        </span>
      }
    >
      <div className="flex flex-col gap-5 pb-10 max-w-4xl mx-auto">
        {/* 1. Period Stepper & Filter Chips */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between bg-surface-container-lowest dark:bg-slate-900 p-1.5 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800">
            <button
              type="button"
              aria-label="Oldingi oy"
              disabled={periodIdx === 0}
              onClick={() => setPeriodIdx((i) => Math.max(0, i - 1))}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">chevron_left</span>
            </button>
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-container-low dark:bg-slate-800 rounded-xl">
              <span className="material-symbols-outlined text-primary text-[18px]">
                calendar_month
              </span>
              <span className="text-sm font-bold text-on-surface dark:text-white">
                {PERIOD_LABELS[periodIdx]}
              </span>
            </div>
            <button
              type="button"
              aria-label="Keyingi oy"
              disabled={periodIdx === PERIOD_LABELS.length - 1}
              onClick={() => setPeriodIdx((i) => Math.min(PERIOD_LABELS.length - 1, i + 1))}
              className="w-10 h-10 flex items-center justify-center rounded-xl text-on-surface-variant hover:bg-surface-container dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">chevron_right</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            <button
              type="button"
              onClick={() => setFilterTab('all')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                filterTab === 'all'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              Barchasi ({storeSettlements.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('pending')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
                filterTab === 'pending'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              <span>Kutilmoqda</span>
              <span className="px-1.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[10px]">
                {storeSettlements.filter((s) => s.status !== 'paid').length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setFilterTab('paid')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors flex items-center gap-1.5 ${
                filterTab === 'paid'
                  ? 'bg-primary text-on-primary shadow-sm'
                  : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              <span>To‘langan</span>
              <span className="px-1.5 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-700 text-[10px]">
                {storeSettlements.filter((s) => s.status === 'paid').length}
              </span>
            </button>
            <button
              type="button"
              onClick={handleDownloadAct}
              className="px-4 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container"
            >
              Hisobotlar (.txt)
            </button>
          </div>
        </div>

        {/* 2. Primary Payout & Settlement KPI Card */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-secondary-container via-surface-container-lowest to-surface-container-low dark:from-emerald-950/60 dark:via-slate-900 dark:to-slate-900 p-5 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="absolute -right-10 -bottom-10 w-44 h-44 rounded-full bg-primary/5 pointer-events-none blur-xl" />
          <div className="relative z-10 flex flex-col gap-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  account_balance
                </span>
                <span className="text-[11px] text-primary dark:text-emerald-400 uppercase font-bold tracking-wider">
                  PLATFORMA HISOB-KITOBLARI (OLIBKEL)
                </span>
              </div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-primary-fixed text-on-primary-fixed text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                Har dushanba
              </span>
            </div>

            <div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                {store.name} · Joriy to‘lanadigan kassa balansi:
              </span>
              <div className="text-3xl font-bold text-primary dark:text-emerald-400 tracking-tight mt-0.5 tabular-nums">
                {formatSum(store.pendingSettlement)}{' '}
                <span className="text-base font-medium text-secondary">so‘m</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-lowest/80 dark:bg-slate-800/90 backdrop-blur-md p-2.5 rounded-xl">
              <span className="material-symbols-outlined text-secondary text-[18px]">
                event_repeat
              </span>
              <span>
                Keyingi avtomatik to‘lov: <strong className="text-on-surface dark:text-white">Dushanba, 10:00</strong> •{' '}
                {ownerProfile.bankAccount.slice(-4)} hisobiga
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                disabled={store.pendingSettlement <= 0}
                onClick={() => {
                  setPayoutAmount(String(store.pendingSettlement));
                  setPayoutOpen(true);
                }}
                className="h-11 px-4 flex items-center justify-center gap-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">payments</span>
                <span>Pul yechib olish</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('owner-profile')}
                className="h-11 px-4 flex items-center justify-center gap-1.5 rounded-xl bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold hover:bg-surface-container-highest transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">credit_card</span>
                <span>Rekvizitlar</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadAct}
                className="h-11 px-4 flex items-center justify-center gap-1.5 rounded-xl bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white text-xs font-semibold hover:bg-surface-container-highest transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">assignment_turned_in</span>
                <span>Sverka akti</span>
              </button>
            </div>
          </div>
        </div>

        {/* 3. Financial Breakdown Card */}
        <div className="flex flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 gap-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              {PERIOD_LABELS[periodIdx]} platforma aylanmasi
            </h2>
            <span className="text-[11px] text-outline uppercase font-semibold">
              Oylik hisob-kitob
            </span>
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-on-surface-variant dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-primary" />
                <span>Jami onlayn buyurtmalar</span>
              </div>
              <span className="font-semibold text-on-surface dark:text-white tabular-nums">
                {formatSum(totalGross)} so‘m
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-on-surface-variant dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-error" />
                <span>Platforma komissiyasi (8–10%)</span>
              </div>
              <span className="font-semibold text-error tabular-nums">
                -{formatSum(totalCommission)} so‘m
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-on-surface-variant dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-outline" />
                <span>Yetkazib berish &amp; logistika ushlanmasi</span>
              </div>
              <span className="font-semibold text-error tabular-nums">
                -{formatSum(logisticsHold)} so‘m
              </span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-on-surface-variant dark:text-slate-400">
                <span className="w-2 h-2 rounded-full bg-secondary" />
                <span>Vaucher chegirmalari kompensatsiyasi</span>
              </div>
              <span className="font-semibold text-primary dark:text-emerald-400 tabular-nums">
                +{formatSum(voucherComp)} so‘m
              </span>
            </div>

            <div className="h-px bg-surface-container-high dark:bg-slate-800 my-1" />

            <div className="flex items-center justify-between bg-surface-container-low dark:bg-slate-800 p-3 rounded-xl">
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Do‘konga o‘tkazilishi lozim
                </div>
                <div className="text-[11px] text-outline">Sof tushum (Net Payout)</div>
              </div>
              <span className="text-lg font-bold text-primary dark:text-emerald-400 tabular-nums">
                {formatSum(netTurnover)} so‘m
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 pt-1">
            <div className="flex justify-between items-center text-xs">
              <span className="text-on-surface-variant dark:text-slate-400">
                To‘langan: <strong className="text-secondary">{formatSum(totalPaid)} so‘m ({paidPercent}%)</strong>
              </span>
              <span className="text-on-surface-variant dark:text-slate-400">
                Navbatda: <strong className="text-primary">{formatSum(totalPending)} so‘m ({100 - paidPercent}%)</strong>
              </span>
            </div>
            <div className="w-full h-2.5 bg-surface-container-high dark:bg-slate-800 rounded-full overflow-hidden flex">
              <div className="bg-secondary h-full" style={{ width: `${paidPercent}%` }} />
              <div className="bg-primary h-full" style={{ width: `${100 - paidPercent}%` }} />
            </div>
          </div>
        </div>

        {/* 4. Quick Access Sub-modules (Screens 79 & 80) */}
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => navigate('unsettled-orders', { storeId: store.id })}
            className="text-left flex flex-col justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-secondary-container flex items-center justify-center text-on-secondary-container">
                <span className="material-symbols-outlined text-[20px]">pending_actions</span>
              </div>
              <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-white">
                {storeUnsettled.length} ta
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-on-surface dark:text-white leading-tight">
                Kutilayotgan buyurtmalar
              </h3>
              <p className="text-xs text-primary dark:text-emerald-400 font-bold mt-1 tabular-nums">
                {formatSum(unsettledNetTotal)} so‘m
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => navigate('store-financials', { storeId: store.id })}
            className="text-left flex flex-col justify-between p-4 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl shadow-sm border border-surface-container/60 dark:border-slate-800 hover:bg-surface-container-low dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <div className="w-9 h-9 rounded-xl bg-surface-container-high dark:bg-slate-800 flex items-center justify-center text-primary">
                <span className="material-symbols-outlined text-[20px]">monitoring</span>
              </div>
              <span className="material-symbols-outlined text-outline text-[18px]">
                arrow_forward
              </span>
            </div>
            <div className="mt-3">
              <h3 className="text-sm font-bold text-on-surface dark:text-white leading-tight">
                Umumiy kassa tahlili
              </h3>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-1">
                Barcha tushum kanallari
              </p>
            </div>
          </button>
        </div>

        {/* 5. Recent Settlements List (O'tkazmalar Reyestri) */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                O‘tkazmalar reyestri
              </h2>
              <span className="px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface-variant text-xs font-semibold">
                {filteredSettlements.length} ta akt
              </span>
            </div>
          </div>

          <div className="space-y-2.5">
            {filteredSettlements.map((stl) => {
              const badge = STATUS_BADGE[stl.status];
              return (
                <div
                  key={stl.id}
                  className="flex flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 gap-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex flex-col">
                      <span className="text-sm font-bold text-on-surface dark:text-white font-mono">
                        #{stl.referenceCode}
                      </span>
                      <span className="text-xs text-outline">{stl.periodLabel}</span>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 ${badge.cls}`}
                    >
                      <span className="material-symbols-outlined text-[14px]">{badge.icon}</span>
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex items-center justify-between bg-surface-container-low dark:bg-slate-800 p-2.5 rounded-xl">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-primary text-[20px]">
                        receipt
                      </span>
                      <span className="text-xs text-on-surface-variant dark:text-slate-300">
                        {stl.dateLabel} • Komissiya: -{formatSum(stl.commissionAmount)}
                      </span>
                    </div>
                    <span className="text-sm font-bold text-primary dark:text-emerald-400 tabular-nums">
                      +{formatSum(stl.netAmount)} so‘m
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs pt-0.5">
                    <div className="flex items-center gap-1 text-on-surface-variant dark:text-slate-400">
                      <span className="material-symbols-outlined text-[16px]">account_balance</span>
                      <span>{stl.bankAccount}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        navigate('settlement-detail', { storeId: store.id, settlementId: stl.id })
                      }
                      className="text-xs text-primary dark:text-emerald-400 font-bold flex items-center hover:underline cursor-pointer"
                    >
                      <span>Tafsilotlar</span>
                      <span className="material-symbols-outlined text-[16px]">chevron_right</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 6. Regulatory & Banking Audit Notice */}
        <div className="flex items-start gap-3 p-4 bg-surface-container-low dark:bg-slate-800/80 rounded-2xl text-on-surface-variant dark:text-slate-400">
          <span className="material-symbols-outlined text-primary text-[22px] shrink-0 mt-0.5">
            verified_user
          </span>
          <div className="flex flex-col gap-1 text-xs">
            <span className="font-bold text-on-surface dark:text-white">
              Yuridik va fiskal kafolat
            </span>
            <p className="leading-relaxed">
              OlibKel Platformasi va &quot;{store.name}&quot; o‘rtasidagi barcha hisob-kitoblar
              O‘zbekiston Respublikasi elektron tijorat me’yorlari asosida amalga oshiriladi.
              Komissiya to‘lovlari bo‘yicha elektron hisob-faktura (EHF) soliq tizimiga avtomatik
              yuboriladi.
            </p>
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
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Hisob raqamga pul o‘tkazish
              </h3>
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
