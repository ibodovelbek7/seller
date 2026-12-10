import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { computeShiftReconciliation } from '../store/nasiyaPosStore';

export const PosShiftScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    posShiftOpen,
    posShifts,
    posTransactions,
    zReports,
    togglePosShift,
    addPosCashMovement,
    closePosShiftWithZReport,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isOpen = posShiftOpen[store.id] ?? true;
  const shift = posShifts[store.id] || {
    storeId: store.id,
    shiftNumber: 1,
    registerName: 'Kassa #01',
    openedAtLabel: 'Bugun, 09:00',
    openedBy: 'Kassir',
    openingFloat: 300000,
    movements: [],
  };

  const todayTx = useMemo(
    () =>
      posTransactions.filter(
        (t) => t.storeId === store.id && (t.dateBucket ?? 'today') === 'today'
      ),
    [posTransactions, store.id]
  );

  const recon = useMemo(
    () => computeShiftReconciliation(shift, todayTx),
    [shift, todayTx]
  );

  const [countedCashStr, setCountedCashStr] = useState(String(recon.expectedCashInDrawer));
  const [movementModal, setMovementModal] = useState<'cash_in' | 'encashment' | null>(null);
  const [movAmount, setMovAmount] = useState('');
  const [movReason, setMovReason] = useState('');
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const countedCash = Number(countedCashStr.replace(/\D/g, '')) || 0;
  const discrepancy = countedCash - recon.expectedCashInDrawer;
  const storeZReports = zReports.filter((z) => z.storeId === store.id);

  const handleSaveMovement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!movementModal) return;
    const numeric = Number(movAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    addPosCashMovement({
      storeId: store.id,
      type: movementModal,
      amount: numeric,
      reason: movReason,
    });
    setMovementModal(null);
    setMovAmount('');
    setMovReason('');
  };

  const handleCloseShift = async () => {
    await closePosShiftWithZReport({
      storeId: store.id,
      actualCash: countedCash,
    });
    setConfirmCloseOpen(false);
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Navbatchiligi & Z-Hisobot"
      headerBadge={
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            isOpen
              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-error-container text-error'
          }`}
        >
          {isOpen ? `Smena #${shift.shiftNumber} ochiq` : 'Smena yopiq'}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() =>
            showToast(`X-Hisobot (#${shift.shiftNumber}) printerga chiqarildi`, 'print')
          }
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px] text-primary">receipt</span>
          <span className="hidden sm:inline">X-Hisobot</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-24 lg:pb-12">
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
              <span className="material-symbols-outlined text-[26px]">point_of_sale</span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-on-surface dark:text-white">
                {shift.registerName} · Smena #{shift.shiftNumber}
              </div>
              <div className="text-xs text-outline mt-0.5">
                Ochildi: {shift.openedAtLabel} · Operator: {shift.openedBy}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isOpen && (
              <button
                type="button"
                onClick={() => togglePosShift(store.id)}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Yangi smenani ochish
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('pos-history')}
              className="h-10 px-3.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
            >
              Cheklar ({recon.receiptCount})
            </button>
          </div>
        </section>

        {/* Cash Drawer Reconciliation Matrix */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-on-surface dark:text-white">
                Kassa qutisi naqd pul balansi
              </h3>
              <p className="text-xs text-outline">Boshlang‘ich qoldiq + tushumlar - chiqimlar</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={!isOpen}
                onClick={() => setMovementModal('cash_in')}
                className="h-9 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                + Pul kiritish
              </button>
              <button
                type="button"
                disabled={!isOpen}
                onClick={() => setMovementModal('encashment')}
                className="h-9 px-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold disabled:opacity-40 cursor-pointer"
              >
                - Inkassatsiya
              </button>
            </div>
          </div>

          <div className="divide-y divide-surface-container dark:divide-slate-800 text-xs">
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Boshlang‘ich qoldiq (Razmen)</span>
              <span className="font-bold tabular-nums">{formatSum(recon.openingFloat)} so‘m</span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Kunlik naqd savdolar</span>
              <span className="font-bold text-emerald-600 tabular-nums">
                +{formatSum(recon.cashSalesTotal)} so‘m
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Nasiya qarz qaytarishlari (Naqd)</span>
              <span className="font-bold text-emerald-600 tabular-nums">
                +{formatSum(recon.nasiyaCashRepaymentTotal)} so‘m
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Kassaga qo‘lda kiritilgan pul</span>
              <span className="font-bold text-emerald-600 tabular-nums">
                +{formatSum(recon.cashInTotal)} so‘m
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Oraliq inkassatsiya (Seyfga olingan)</span>
              <span className="font-bold text-error tabular-nums">
                -{formatSum(recon.encashmentTotal)} so‘m
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="text-outline">Naqd qaytarilgan cheklar (Refund)</span>
              <span className="font-bold text-error tabular-nums">
                -{formatSum(recon.refundCashOutTotal)} so‘m
              </span>
            </div>
            <div className="pt-3 flex items-center justify-between text-sm font-extrabold">
              <span>Kutilayotgan naqd qoldiq (Tizim bo‘yicha)</span>
              <span className="text-primary text-lg tabular-nums">
                {formatSum(recon.expectedCashInDrawer)} so‘m
              </span>
            </div>
          </div>
        </section>

        {/* Live Actual Cash Count & Discrepancy Detector */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-outline">
              Sanalgan haqiqiy naqd pul (so‘m)
            </label>
            <button
              type="button"
              onClick={() => setCountedCashStr(String(recon.expectedCashInDrawer))}
              className="text-xs font-bold text-primary cursor-pointer"
            >
              Tizim summasini qo‘yish
            </button>
          </div>
          <input
            type="number"
            value={countedCashStr}
            onChange={(e) => setCountedCashStr(e.target.value)}
            className="w-full h-13 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xl font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
          />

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
                  ? 'Aniq muvozanat (Kamomad/Ortiqcha yo‘q)'
                  : discrepancy > 0
                  ? 'Kassada ortiqcha pul aniqlandi'
                  : 'Kassada kamomad aniqlandi'}
              </span>
            </span>
            <span className="text-sm font-extrabold tabular-nums">
              {discrepancy > 0 ? `+${formatSum(discrepancy)}` : formatSum(discrepancy)} so‘m
            </span>
          </div>
        </section>

        {/* Non-cash & Total Turnover Breakdown */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold">Jami smena aylanmasi</h3>
            <span className="text-base font-extrabold text-primary tabular-nums">
              {formatSum(recon.totalTurnover)} so‘m
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <span className="text-outline block">Terminal (Uzcard/Humo)</span>
              <strong className="text-sm tabular-nums mt-0.5 block">
                {formatSum(recon.cardSalesTotal)} so‘m
              </strong>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800">
              <span className="text-outline block">Onlayn (Click/Payme)</span>
              <strong className="text-sm tabular-nums mt-0.5 block">
                {formatSum(recon.onlineSalesTotal)} so‘m
              </strong>
            </div>
            <button
              type="button"
              onClick={() => navigate('nasiya')}
              className="text-left p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/40 cursor-pointer"
            >
              <span className="text-amber-700 dark:text-amber-300 block font-semibold">
                Nasiya savdo →
              </span>
              <strong className="text-sm tabular-nums mt-0.5 block">
                {formatSum(recon.nasiyaSalesTotal)} so‘m
              </strong>
            </button>
          </div>
        </section>

        {/* Recent Cash Drawer Movements */}
        {shift.movements.length > 0 && (
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
              Smena ichidagi kassa harakatlari ({shift.movements.length})
            </h3>
            <div className="divide-y divide-surface-container dark:divide-slate-800 text-xs">
              {shift.movements.map((m) => {
                const isIn = m.type === 'cash_in' || m.type === 'nasiya_cash_in';
                return (
                  <div key={m.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold truncate">{m.reason}</div>
                      <div className="text-[11px] text-outline">
                        {m.timeLabel} · {m.actorName}
                      </div>
                    </div>
                    <span
                      className={`font-extrabold tabular-nums shrink-0 ${
                        isIn ? 'text-emerald-600' : 'text-error'
                      }`}
                    >
                      {isIn ? '+' : '-'}
                      {formatSum(m.amount)} so‘m
                    </span>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Previous Z-Reports */}
        {storeZReports.length > 0 && (
          <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-outline">
              Saqlangan Z-Hisobotlar ({storeZReports.length})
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
              onClick={() => setConfirmCloseOpen(true)}
              className="w-full h-12 rounded-xl bg-error text-on-error text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">lock</span>
              <span>Smenani yopish va Z-Hisobot chiqarish</span>
            </button>
          </div>
        </div>
      )}

      {/* Cash In / Encashment Modal */}
      {movementModal && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSaveMovement}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {movementModal === 'cash_in'
                  ? 'Kassaga pul kiritish'
                  : 'Kassadan inkassatsiya olish'}
              </h3>
              <button
                type="button"
                onClick={() => setMovementModal(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Summa (so‘m) *</label>
              <input
                type="number"
                required
                min={1000}
                value={movAmount}
                onChange={(e) => setMovAmount(e.target.value)}
                placeholder="200000"
                className="w-full h-12 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div>
              <label className="text-xs font-semibold block mb-1">Sabab / Izoh</label>
              <input
                type="text"
                value={movReason}
                onChange={(e) => setMovReason(e.target.value)}
                placeholder={
                  movementModal === 'cash_in'
                    ? 'Masalan: Qaytim uchun mayda pul'
                    : 'Masalan: Seyfga topshirildi'
                }
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setMovementModal(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Close Shift Modal */}
      {confirmCloseOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold">Smenani yopishni tasdiqlang</h3>
            <p className="text-xs text-outline leading-relaxed">
              Smena #{shift.shiftNumber} yopiladi va Z-Hisobot fiskal xotiraga muhrlanadi.
              Sanalgan naqd: <strong>{formatSum(countedCash)} so‘m</strong> (Farq:{' '}
              <strong>{formatSum(discrepancy)} so‘m</strong>).
            </p>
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
                onClick={handleCloseShift}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Z-Hisobot yopish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
