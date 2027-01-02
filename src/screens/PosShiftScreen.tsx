import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { OpenShiftsPanel } from '../components/OpenShiftsPanel';
import { PosStepBar } from '../components/PosStepBar';
import { ShiftCashierSelect } from '../components/ShiftCashierSelect';
import { useApp } from '../context/AppContext';
import { formatDateTime, formatSum } from '../data/seedData';
import { useServerData } from '../hooks/useServerData';
import { posApi } from '../services/posApi';
import { shiftNetTurnover } from '../utils/shiftReport';

export const PosShiftScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    posCurrentShift,
    lastClosedShift,
    zReports,
    openPosShift,
    closePosShiftWithZReport,
    refreshPosState,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isOpen = Boolean(posCurrentShift?.is_open);

  const openingCash = Number(posCurrentShift?.opening_cash ?? 0);
  const cashRevenue = Number(posCurrentShift?.cash_revenue ?? 0);
  const cardRevenue = Number(posCurrentShift?.card_revenue ?? 0);
  const cashRefunds = Number(posCurrentShift?.cash_refunds ?? 0);
  const cardRefunds = Number(posCurrentShift?.card_refunds ?? 0);
  const expectedCash = Number(posCurrentShift?.expected_cash ?? 0);
  const salesCount = Number(posCurrentShift?.sales_count ?? 0);
  const netTurnover = shiftNetTurnover(posCurrentShift);

  const [countedCashStr, setCountedCashStr] = useState<string>('');
  const [closeNote, setCloseNote] = useState<string>('');
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [openModalOpen, setOpenModalOpen] = useState(false);
  const [openingCashInput, setOpeningCashInput] = useState('300000');
  const [cashierId, setCashierId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (store?.id) {
      void refreshPosState(store.id);
    }
  }, [store?.id, refreshPosState]);

  useEffect(() => {
    setCountedCashStr('');
  }, [posCurrentShift?.id]);

  // `posCurrentShift` also changes after a sale or a close, so the list follows it.
  const openShifts = useServerData(
    store?.id ? `open-shifts|${store.id}|${posCurrentShift?.id ?? 0}|${posCurrentShift?.sales_count ?? 0}` : null,
    (signal) => posApi.getShifts(store.id, { status: 'open', limit: 50 }, signal),
    { scope: store?.id }
  );
  const reloadShifts = openShifts.reload;
  const openItems = openShifts.data?.items ?? [];
  const hasOthers = openItems.some((s) => s.id !== posCurrentShift?.id);
  const isForeign = isOpen && posCurrentShift?.is_mine === false;

  const isCounted = countedCashStr.trim() !== '';
  const countedCash = Math.max(0, Number(countedCashStr.replace(/[^\d.]/g, '')) || 0);
  // Another cashier may sell in this shift while its cash is being counted.
  useEffect(() => {
    if (!isOpen || !isCounted || !store?.id) return;
    const timer = window.setInterval(() => void refreshPosState(store.id), 5000);
    return () => window.clearInterval(timer);
  }, [isOpen, isCounted, store?.id, refreshPosState]);
  const discrepancy = Math.round((countedCash - expectedCash) * 100) / 100;
  const storeZReports = zReports.filter((z) => z.storeId === store.id);

  const handleOpenShift = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      const amount = Math.max(0, Number(openingCashInput.replace(/\D/g, '')) || 0);
      const res = await openPosShift(store.id, amount, cashierId);
      if (res) {
        setOpenModalOpen(false);
        reloadShifts();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseShift = async () => {
    if (submitting || !posCurrentShift?.is_open || !isCounted) return;
    setSubmitting(true);
    try {
      const report = await closePosShiftWithZReport({
        storeId: store.id,
        actualCash: countedCash,
        expectedCash,
        note: closeNote.trim() || undefined,
      });
      if (report) {
        setConfirmCloseOpen(false);
        setCloseNote('');
        reloadShifts();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Smenasi & Z-Hisobot"
      headerBadge={
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            isOpen
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-error-container text-error'
          }`}
        >
          {openItems.length > 1
            ? `${openItems.length} ta smena ochiq`
            : isOpen
            ? `Smena #${posCurrentShift?.id} ochiq`
            : 'Smena yopiq'}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => {
            void refreshPosState(store.id);
            reloadShifts();
          }}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">refresh</span>
          <span className="hidden sm:inline">Yangilash</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-28 lg:pb-12">
        <PosStepBar currentStep={1} shiftOpen={isOpen} />

        {/* Active Shift Banner */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                isOpen
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-100 text-error dark:bg-rose-950/60'
              }`}
            >
              <span className="material-symbols-outlined text-[26px]">
                {isOpen ? 'point_of_sale' : 'lock'}
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-on-surface dark:text-white">
                {isOpen
                  ? `${store.name} · Smena #${posCurrentShift?.id}`
                  : `${store.name} · ${openItems.length > 0 ? 'Sizning smenangiz ochilmagan' : 'Smena yopiq'}`}
              </div>
              <div className="text-xs text-outline mt-0.5">
                {isOpen && posCurrentShift
                  ? `Ochildi: ${formatDateTime(posCurrentShift.opened_at)} · Kassir: ${
                      posCurrentShift.cashier_name || 'Kassir'
                    }`
                  : 'Savdo qilishdan avval yangi kassa smenasini oching'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!isOpen ? (
              <button
                type="button"
                onClick={() => {
                  setCashierId(null);
                  setOpenModalOpen(true);
                }}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">lock_open</span>
                <span>Yangi smena ochish</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('pos')}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
                <span>Kassaga o‘tish</span>
              </button>
            )}
            {isOpen && (
              <button
                type="button"
                onClick={() => {
                  setCashierId(null);
                  setOpenModalOpen(true);
                }}
                className="h-10 px-3.5 rounded-xl bg-secondary-container text-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">add</span>
                <span>Yana smena ochish</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('pos-history')}
              className="h-10 px-3.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              Cheklar ({salesCount})
            </button>
            <button
              type="button"
              onClick={() => navigate('pos-shifts')}
              className="h-10 px-3.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              Smenalar tarixi
            </button>
          </div>
        </section>

        {isForeign && (
          <p className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs">
            Bu {posCurrentShift?.cashier_name || 'boshqa kassir'}ning smenasi: siz sotgan naqd pul ham shu kassaga
            yoziladi. Alohida kassada ishlasangiz, «Yana smena ochish» orqali o‘z smenangizni oching.
          </p>
        )}

        {hasOthers && (
          <OpenShiftsPanel storeId={store.id} shifts={openItems} onClosed={reloadShifts} />
        )}

        {isOpen && posCurrentShift && (
          <>
            {/* Server Cash Drawer Reconciliation Matrix */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-extrabold text-on-surface dark:text-white">
                    Kassa qutisi naqd pul hisobi
                  </h3>
                  <p className="text-xs text-outline">
                    Boshlang‘ich naqd + naqd tushum - naqd qaytarishlar
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-surface-container dark:bg-slate-800 text-[11px] font-bold tabular-nums">
                  {salesCount} ta savdo
                </span>
              </div>

              <div className="divide-y divide-surface-container dark:divide-slate-800 text-xs">
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-outline">Boshlang‘ich qoldiq</span>
                  <span className="font-bold tabular-nums">{formatSum(openingCash)} so‘m</span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-outline">Naqd savdo tushumi</span>
                  <span className="font-bold text-emerald-600 tabular-nums">
                    +{formatSum(cashRevenue)} so‘m
                  </span>
                </div>
                <div className="py-2.5 flex items-center justify-between">
                  <span className="text-outline">Naqd qaytarishlar</span>
                  <span className="font-bold text-error tabular-nums">
                    -{formatSum(cashRefunds)} so‘m
                  </span>
                </div>
                <div className="pt-3 flex items-center justify-between text-sm font-extrabold">
                  <span>Kutilayotgan naqd qoldiq</span>
                  <span className="text-primary text-lg tabular-nums">
                    {formatSum(expectedCash)} so‘m
                  </span>
                </div>
              </div>
            </section>

            {/* Live Actual Cash Count & Note */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-outline">
                  Sanalgan haqiqiy naqd pul (so‘m)
                </label>
              </div>
              <input
                type="number"
                min={0}
                value={countedCashStr}
                placeholder="Kassadagi pulni sanab kiriting"
                onChange={(e) => setCountedCashStr(e.target.value)}
                className="w-full h-13 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xl font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />

              {isCounted ? (
              <div
                className={`p-3.5 rounded-xl flex items-center justify-between text-xs font-bold ${
                  discrepancy === 0
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                    : discrepancy > 0
                    ? 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                    : 'bg-rose-50 dark:bg-rose-950/40 text-error dark:text-rose-300'
                }`}
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[18px]">
                    {discrepancy === 0 ? 'verified' : 'warning'}
                  </span>
                  <span>
                    {discrepancy === 0
                      ? 'Aniq muvozanat (Farq yo‘q)'
                      : discrepancy > 0
                      ? 'Kassada ortiqcha pul aniqlandi'
                      : 'Kassada kamomad aniqlandi'}
                  </span>
                </span>
                <span className="text-sm font-extrabold tabular-nums">
                  {discrepancy > 0 ? `+${formatSum(discrepancy)}` : formatSum(discrepancy)} so‘m
                </span>
              </div>
              ) : (
                <p className="text-xs text-outline">Farq pul sanab kiritilgandan keyin chiqadi.</p>
              )}

              <div>
                <label className="text-xs font-semibold block mb-1 text-outline">
                  Smena yopish izohi (ixtiyoriy)
                </label>
                <input
                  type="text"
                  value={closeNote}
                  onChange={(e) => setCloseNote(e.target.value)}
                  placeholder="Masalan: Kassa muvozanatda, inkassatsiya topshirildi"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </section>

            {/* Card & Total Turnover Breakdown */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold">Sof savdo (qaytarilgan pul ayirilgan)</h3>
                <span className="text-base font-extrabold text-primary tabular-nums">
                  {formatSum(netTurnover)} so‘m
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Naqd savdo</span>
                  <strong className="text-sm tabular-nums mt-0.5 block">
                    {formatSum(cashRevenue)} so‘m
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
                  <span className="text-outline block">Karta va QR savdo</span>
                  <strong className="text-sm tabular-nums mt-0.5 block">
                    {formatSum(cardRevenue)} so‘m
                  </strong>
                  {cardRevenue > 0 && (
                    <span className="text-[11px] text-outline tabular-nums block mt-0.5">
                      Terminal {formatSum(posCurrentShift?.card_terminal_amount ?? 0)} · QR{' '}
                      {formatSum(posCurrentShift?.card_qr_amount ?? 0)}
                      {(posCurrentShift?.card_unspecified_amount ?? 0) > 0 &&
                        ` · kanali yozilmagan ${formatSum(posCurrentShift?.card_unspecified_amount ?? 0)}`}
                    </span>
                  )}
                </div>
                <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
                  <span className="text-error block font-semibold">Naqd qaytarishlar</span>
                  <strong className="text-sm text-error tabular-nums mt-0.5 block">
                    -{formatSum(cashRefunds)} so‘m
                  </strong>
                </div>
                <div className="p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/30">
                  <span className="text-error block font-semibold">Karta qaytarishlar</span>
                  <strong className="text-sm text-error tabular-nums mt-0.5 block">
                    -{formatSum(cardRefunds)} so‘m
                  </strong>
                </div>
              </div>
            </section>
          </>
        )}

        {/* Last Closed Shift Summary */}
        {lastClosedShift && (
          <section className="rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50 p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[20px] text-primary">
                  assignment_turned_in
                </span>
                <h3 className="text-sm font-extrabold">
                  Oxirgi yopilgan smena (#{lastClosedShift.id})
                </h3>
              </div>
              <span className="text-[11px] text-outline">
                {lastClosedShift.closed_at ? formatDateTime(lastClosedShift.closed_at) : '—'}
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60">
                <span className="text-outline block">Kutilgan naqd</span>
                <strong className="tabular-nums">{formatSum(lastClosedShift.expected_cash)} so‘m</strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60">
                <span className="text-outline block">Sanalgan naqd</span>
                <strong className="tabular-nums">
                  {formatSum(lastClosedShift.actual_cash ?? 0)} so‘m
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60">
                <span className="text-outline block">Farq</span>
                <strong
                  className={`tabular-nums ${
                    (lastClosedShift.difference ?? 0) === 0 ? 'text-primary' : 'text-error'
                  }`}
                >
                  {formatSum(lastClosedShift.difference ?? 0)} so‘m
                </strong>
              </div>
              <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/60">
                <span className="text-outline block">Savdolar / Karta</span>
                <strong className="tabular-nums">
                  {lastClosedShift.sales_count} ta ·{' '}
                  {formatSum(lastClosedShift.card_revenue - (lastClosedShift.card_refunds ?? 0))}
                </strong>
              </div>
            </div>
            {lastClosedShift.note && (
              <div className="text-xs text-outline bg-white/60 dark:bg-slate-900/40 px-3 py-2 rounded-xl">
                Izoh: {lastClosedShift.note}
              </div>
            )}
          </section>
        )}

        {/* Saved Z-Reports */}
        {storeZReports.length > 0 && (
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
              Sessiyadagi Z-Hisobotlar ({storeZReports.length})
            </h3>
            <div className="space-y-2">
              {storeZReports.map((z) => (
                <div
                  key={z.id}
                  className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between text-xs"
                >
                  <div>
                    <div className="font-bold font-mono">
                      {z.reportNumber} · Smena #{z.shiftNumber}
                    </div>
                    <div className="text-[11px] text-outline">
                      {z.closedAtLabel} · {z.closedBy} · {z.receiptCount} chek
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-extrabold text-primary tabular-nums">
                      {formatSum(z.totalRevenue)} so‘m
                    </div>
                    <div className="text-[10px] text-outline tabular-nums">
                      Farq: {formatSum(z.discrepancy)} so‘m
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Bottom Sticky Close Shift CTA */}
      {isOpen && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-3xl mx-auto">
            <button
              type="button"
              disabled={!isCounted}
              onClick={() => setConfirmCloseOpen(true)}
              className="disabled:opacity-60 w-full h-12 rounded-xl bg-error text-on-error text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">lock</span>
              <span>{isCounted ? 'Smenani yopish va Z-hisobot chiqarish' : 'Avval naqd pulni sanab kiriting'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Open Shift Modal */}
      {openModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleOpenShift}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Yangi smena ochish</h3>
              <button
                type="button"
                onClick={() => setOpenModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">
                Kassadagi boshlang‘ich naqd pul (so‘m)
              </label>
              <input
                type="number"
                min={0}
                required
                value={openingCashInput}
                onChange={(e) => setOpeningCashInput(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-lg font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <ShiftCashierSelect storeId={store.id} value={cashierId} onChange={setCashierId} />
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setOpenModalOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Ochilmoqda...' : 'Smenani ochish'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Close Shift Modal */}
      {confirmCloseOpen && posCurrentShift && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold">Smenani yopishni tasdiqlang</h3>
            <p className="text-xs text-outline leading-relaxed">
              Smena #{posCurrentShift.id} yopiladi. Sanalgan naqd:{' '}
              <strong>{formatSum(countedCash)} so‘m</strong> (Farq:{' '}
              <strong>{formatSum(discrepancy)} so‘m</strong>).
            </p>
            {closeNote.trim() && (
              <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs">
                Izoh: {closeNote.trim()}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmCloseOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Qaytish
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleCloseShift}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Yopilmoqda...' : 'Z-Hisobot yopish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
