import React from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const PosReceiptScreen: React.FC = () => {
  const {
    stores,
    posTransactions,
    selectedStoreId,
    selectedPosTransactionId,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const receipt =
    posTransactions.find((t) => t.id === selectedPosTransactionId) ||
    posTransactions.find((t) => t.storeId === store.id) ||
    posTransactions[0];

  if (!receipt) {
    return (
      <AppShell mode="stack" title="Savdo cheki">
        <div className="max-w-md mx-auto py-12 text-center space-y-4">
          <p className="text-sm text-outline">Chek topilmadi</p>
          <button
            type="button"
            onClick={() => navigate('pos')}
            className="h-11 px-5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
          >
            Kassaga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  const subtotal = receipt.items.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
  const discount = receipt.discountAmount ?? Math.max(0, subtotal - receipt.totalAmount);

  return (
    <AppShell mode="stack" title="Savdo muvaffaqiyati va Chek" useCloseIcon>
      <div className="max-w-lg mx-auto flex flex-col gap-5 pb-12">
        {/* Celebration Banner */}
        <div className="text-center space-y-2 pt-2">
          <div className="w-16 h-16 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center shadow-sm">
            <span className="material-symbols-outlined text-[36px] material-symbols-filled">
              check_circle
            </span>
          </div>
          <h2 className="text-xl font-extrabold text-on-surface dark:text-white">
            Savdo muvaffaqiyatli yakunlandi!
          </h2>
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 text-sm font-extrabold tabular-nums">
            <span>{formatSum(receipt.totalAmount)} so‘m</span>
            <span>•</span>
            <span>{receipt.paymentMethod}</span>
          </div>
        </div>

        {/* Thermal Paper Receipt Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 border border-surface-container dark:border-slate-800 shadow-sm space-y-4">
          <div className="text-center border-b border-dashed border-surface-container-highest dark:border-slate-700 pb-4 space-y-1">
            <div className="text-sm font-extrabold text-on-surface dark:text-white">
              {store.name}
            </div>
            <div className="text-[11px] text-outline">{store.address}</div>
            <div className="text-xs font-mono font-bold text-primary pt-1">
              {receipt.receiptNumber}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-outline">
            <div>
              Sana: <span className="font-semibold text-on-surface dark:text-slate-200">{receipt.timeLabel}</span>
            </div>
            <div className="text-right">
              Kassir: <span className="font-semibold text-on-surface dark:text-slate-200">{receipt.cashierName}</span>
            </div>
            <div>
              Mijoz: <span className="font-semibold text-on-surface dark:text-slate-200">{receipt.customerName}</span>
            </div>
            <div className="text-right">
              To‘lov: <span className="font-semibold text-on-surface dark:text-slate-200">{receipt.paymentMethod}</span>
            </div>
          </div>

          <div className="border-t border-b border-dashed border-surface-container-highest dark:border-slate-700 py-3 space-y-2 text-xs">
            {receipt.items.map((it, idx) => (
              <div key={idx} className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-on-surface dark:text-white">{it.name}</div>
                  <div className="text-[11px] text-outline tabular-nums">
                    {it.qty} × {formatSum(it.unitPrice)} so‘m
                  </div>
                </div>
                <span className="font-bold tabular-nums shrink-0">
                  {formatSum(it.qty * it.unitPrice)} so‘m
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-outline">
              <span>Jami (chegirmasiz)</span>
              <span className="tabular-nums">{formatSum(subtotal)} so‘m</span>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
                <span>Chegirma</span>
                <span className="font-bold tabular-nums">-{formatSum(discount)} so‘m</span>
              </div>
            )}
            <div className="flex justify-between text-base font-extrabold text-on-surface dark:text-white pt-1">
              <span>Jami to‘lov</span>
              <span className="tabular-nums text-primary dark:text-emerald-400">
                {formatSum(receipt.totalAmount)} so‘m
              </span>
            </div>

            {receipt.paymentMethod === 'Naqd' && receipt.cashReceived !== undefined && (
              <div className="pt-2 space-y-1 text-xs text-outline border-t border-surface-container dark:border-slate-800">
                <div className="flex justify-between">
                  <span>Naqd olindi</span>
                  <span className="tabular-nums font-semibold">
                    {formatSum(receipt.cashReceived)} so‘m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Qaytim</span>
                  <span className="tabular-nums font-semibold">
                    {formatSum(receipt.changeGiven ?? 0)} so‘m
                  </span>
                </div>
              </div>
            )}

            {receipt.terminalRrn && (
              <div className="pt-2 text-[11px] text-outline flex justify-between border-t border-surface-container dark:border-slate-800">
                <span>{receipt.terminalCardMask}</span>
                <span className="font-mono">{receipt.terminalRrn}</span>
              </div>
            )}

            {receipt.paymentMethod === 'Nasiya' && (
              <div className="pt-2 space-y-1 text-xs bg-amber-50 dark:bg-amber-950/40 p-3 rounded-xl text-amber-900 dark:text-amber-200">
                <div className="flex justify-between">
                  <span>Boshlang‘ich to‘lov</span>
                  <span className="font-bold tabular-nums">
                    {formatSum(receipt.initialPaidAmount ?? 0)} so‘m
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Qolgan nasiya qarzi</span>
                  <span className="font-extrabold tabular-nums">
                    {formatSum(receipt.nasiyaRemainingAmount ?? receipt.totalAmount)} so‘m
                  </span>
                </div>
                {receipt.nasiyaDueDateLabel && (
                  <div className="flex justify-between">
                    <span>To‘lov muddati</span>
                    <span className="font-bold">{receipt.nasiyaDueDateLabel}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Fiscal Barcode */}
          <div className="pt-2 text-center space-y-1">
            <div className="h-9 flex items-center justify-center gap-0.5 opacity-80">
              {[2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 2, 1, 3, 1, 2, 1, 2, 3, 1, 2, 1].map(
                (w, idx) => (
                  <span
                    key={idx}
                    className="bg-on-surface dark:bg-slate-200 h-full inline-block"
                    style={{ width: `${w * 2}px` }}
                  />
                )
              )}
            </div>
            <div className="text-[10px] font-mono text-outline">
              FM: {receipt.fiscalModule || 'FM-8840129'} · {receipt.fiscalSign || 'UZ-FM-VERIFIED'}
            </div>
          </div>
        </div>

        {/* Utility Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => showToast('Chek printerga yuborildi', 'print')}
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">print</span>
            <span>Chop etish</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Elektron chek ulashishga tayyor', 'share')}
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">share</span>
            <span>Ulashish</span>
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => navigate('pos')}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">add_shopping_cart</span>
            <span>Yangi savdo boshlash (Kassa)</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('pos-history')}
            className="w-full h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white cursor-pointer"
          >
            Savdolar tarixida ko‘rish
          </button>
        </div>
      </div>
    </AppShell>
  );
};
