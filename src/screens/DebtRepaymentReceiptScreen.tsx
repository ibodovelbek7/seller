import React, { useMemo } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const DebtRepaymentReceiptScreen: React.FC = () => {
  const {
    repaymentReceipts,
    selectedRepaymentReceiptId,
    stores,
    selectedStoreId,
    navigate,
    showToast,
  } = useApp();

  const receipt = useMemo(
    () =>
      repaymentReceipts.find((r) => r.id === selectedRepaymentReceiptId) ||
      repaymentReceipts[0],
    [repaymentReceipts, selectedRepaymentReceiptId]
  );

  const store = stores.find((s) => s.id === (receipt?.storeId || selectedStoreId)) || stores[0];

  if (!receipt) {
    return (
      <AppShell mode="stack" title="To‘lov Cheki">
        <div className="p-8 text-center space-y-3">
          <div className="text-sm text-outline">Chek ma’lumoti topilmadi</div>
          <button
            type="button"
            onClick={() => navigate('nasiya')}
            className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
          >
            Qarzdorlarga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Qarz Qaytarildi"
      useCloseIcon
      rightAction={
        <button
          type="button"
          onClick={() =>
            showToast(`Chek ${receipt.receiptNumber} ulashish uchun nusxalandi`, 'share')
          }
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">share</span>
          <span className="hidden sm:inline">Ulashish</span>
        </button>
      }
    >
      <div className="max-w-lg mx-auto flex flex-col gap-5 pb-12">
        {/* Success Header */}
        <section className="text-center space-y-2 pt-2">
          <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 mx-auto flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[36px]">check_circle</span>
          </div>
          <h2 className="text-xl font-extrabold text-on-surface dark:text-white">
            To‘lov Muvaffaqiyatli Qabul Qilindi
          </h2>
          <p className="text-xs text-outline">
            {receipt.customerName} qarzdorligi yangilandi
          </p>
          <div className="inline-flex items-baseline gap-1.5 px-4 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900">
            <span className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              +{formatSum(receipt.amountPaid)}
            </span>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">so‘m</span>
          </div>
        </section>

        {/* Thermal Receipt Card */}
        <section className="rounded-3xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-5 shadow-md space-y-4">
          <div className="text-center border-b border-dashed border-surface-container-highest dark:border-slate-700 pb-3">
            <div className="text-sm font-extrabold text-on-surface dark:text-white">
              {store.name}
            </div>
            <div className="text-[11px] text-outline mt-0.5">
              Nasiya to‘lovi kvitansiyasi · {receipt.receiptNumber}
            </div>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-outline">Sana va vaqt</span>
              <span className="font-semibold tabular-nums">{receipt.dateLabel}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-outline">Kassir</span>
              <span className="font-semibold">{receipt.cashierName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-outline">Mijoz</span>
              <span className="font-bold">
                {receipt.customerName}
                {receipt.customerPhone && receipt.customerPhone !== '—'
                  ? ` (${receipt.customerPhone})`
                  : ''}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-outline">To‘lov usuli</span>
              <span className="px-2 py-0.5 rounded-md bg-secondary-container text-on-secondary-container font-bold text-[11px]">
                {receipt.method}
              </span>
            </div>
            {receipt.note && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-outline shrink-0">Izoh</span>
                <span className="font-medium text-right truncate">{receipt.note}</span>
              </div>
            )}
          </div>

          {receipt.allocatedDocs.length > 0 && (
            <div className="border-t border-dashed border-surface-container-highest dark:border-slate-700 pt-3 space-y-2 text-xs">
              <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 space-y-1">
                <div className="text-[10px] font-bold uppercase text-outline">
                  Taqsimlangan hujjatlar ({receipt.allocatedDocs.length})
                </div>
                {receipt.allocatedDocs.map((d, idx) => (
                  <div key={idx} className="flex items-center justify-between text-[11px]">
                    <span className="font-mono font-semibold">{d.docNumber}</span>
                    <span className="font-bold tabular-nums">{formatSum(d.appliedAmount)} so‘m</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="border-t border-dashed border-surface-container-highest dark:border-slate-700 pt-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-outline">Avvalgi jami qarz</span>
              <span className="font-semibold tabular-nums">{formatSum(receipt.previousDebt)} so‘m</span>
            </div>
            <div className="flex items-center justify-between text-sm font-extrabold">
              <span>Qolgan qarz balansi</span>
              <span
                className={`tabular-nums ${
                  receipt.remainingDebt === 0 ? 'text-emerald-600' : 'text-error'
                }`}
              >
                {formatSum(receipt.remainingDebt)} so‘m
              </span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-outline">Mijozga SMS chek</span>
              <span className="font-bold text-primary">
                {receipt.smsSent ? 'Yuborildi' : 'Yuborilmadi'}
              </span>
            </div>
          </div>

          {/* Crisp SVG Barcode */}
          <div className="pt-2 flex flex-col items-center gap-1 border-t border-dashed border-surface-container-highest dark:border-slate-700">
            <svg width="210" height="36" viewBox="0 0 210 36" className="text-on-surface dark:text-slate-200">
              {[4, 8, 15, 19, 25, 32, 37, 45, 51, 56, 64, 71, 79, 84, 92, 99, 108, 114, 121, 130, 136, 145, 152, 160, 168, 174, 183, 191, 198].map((x, idx) => (
                <rect
                  key={x}
                  x={x}
                  y={2}
                  width={idx % 3 === 0 ? 3 : idx % 2 === 0 ? 2 : 1.5}
                  height={28}
                  fill="currentColor"
                />
              ))}
            </svg>
            <span className="text-[10px] font-mono text-outline">{receipt.receiptNumber}</span>
          </div>
        </section>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => showToast(`Chek ${receipt.receiptNumber} termal printerga yuborildi`, 'print')}
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Chop etish</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('debtor-profile', { debtorId: receipt.debtorId })}
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">person</span>
            <span>Mijoz profili</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigate('nasiya')}
          className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[19px]">list_alt</span>
          <span>Qarzdorlar ro‘yxatiga qaytish</span>
        </button>
      </div>
    </AppShell>
  );
};
