import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

const REFUND_REASONS = [
  'Mijoz fikridan qaytdi',
  'Mahsulot sifati yoki muddati muammosi',
  'Kassir xatoligi (noto‘g‘ri urilgan)',
  'Boshqa sabab',
];

export const PosTransactionDetailScreen: React.FC = () => {
  const {
    stores,
    posTransactions,
    selectedPosTransactionId,
    refundPosTransaction,
    navigate,
    showToast,
  } = useApp();

  const tx = useMemo(
    () =>
      posTransactions.find((t) => t.id === selectedPosTransactionId) ||
      posTransactions[0],
    [posTransactions, selectedPosTransactionId]
  );

  const store = stores.find((s) => s.id === tx?.storeId) || stores[0];
  const alreadyRefundedIds = useMemo(
    () => new Set(tx?.refundedProductIds || []),
    [tx?.refundedProductIds]
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [reason, setReason] = useState(REFUND_REASONS[0]);
  const [confirmOpen, setConfirmOpen] = useState(false);

  if (!tx) {
    return (
      <AppShell mode="stack" title="Tranzaksiya Tafsilotlari">
        <div className="p-8 text-center text-sm text-outline">Chek topilmadi</div>
      </AppShell>
    );
  }

  const refundableItems = tx.items.filter((it) => !alreadyRefundedIds.has(it.productId));
  const selectedRefundTotal = tx.items
    .filter((it) => selectedIds.includes(it.productId) && !alreadyRefundedIds.has(it.productId))
    .reduce((acc, it) => acc + it.qty * it.unitPrice, 0);

  const toggleItem = (productId: string) => {
    if (alreadyRefundedIds.has(productId)) return;
    setSelectedIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === refundableItems.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(refundableItems.map((i) => i.productId));
    }
  };

  const handleConfirmRefund = async () => {
    if (selectedIds.length === 0) return;
    const refundItems = tx.items
      .filter((it) => selectedIds.includes(it.productId) && !alreadyRefundedIds.has(it.productId))
      .map((it) => ({
        product_id: Number(it.productId) || 0,
        quantity: it.qty,
      }));
    await refundPosTransaction({
      transactionId: tx.id,
      reason,
      refundMethod: tx.paymentMethod === 'Naqd' ? 'cash' : 'card',
      items: refundItems,
    });
    setSelectedIds([]);
    setConfirmOpen(false);
  };

  const isFullyRefunded = tx.status === 'refunded' || refundableItems.length === 0;

  return (
    <AppShell
      mode="stack"
      title={`Chek ${tx.receiptNumber}`}
      headerBadge={
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            tx.status === 'refunded'
              ? 'bg-error-container text-error'
              : tx.status === 'partial_refund'
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              : 'bg-secondary-container text-on-secondary-container'
          }`}
        >
          {tx.status === 'refunded'
            ? 'To‘liq qaytarilgan'
            : tx.status === 'partial_refund'
            ? 'Qisman qaytarilgan'
            : 'Muvaffaqiyatli'}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => showToast(`Chek ${tx.receiptNumber} nusxasi ulashildi`, 'share')}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">share</span>
          <span className="hidden sm:inline">Ulashish</span>
        </button>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-5 pb-28 lg:pb-12">
        {/* Summary Hero Card */}
        <section className="rounded-2xl bg-gradient-to-br from-[#004127] to-[#006B42] text-white p-5 shadow-md space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold">
                Chek umumiy summasi
              </span>
              <div className="text-3xl font-extrabold mt-1 tabular-nums">
                {formatSum(tx.totalAmount)} <span className="text-sm font-normal">so‘m</span>
              </div>
              <div className="text-xs text-emerald-100 mt-1">
                {tx.timeLabel} · To‘lov usuli: <strong>{tx.paymentMethod}</strong>
              </div>
            </div>
            {tx.refundedAmount ? (
              <div className="px-3 py-1.5 rounded-xl bg-rose-500/30 text-rose-100 text-xs font-bold tabular-nums">
                Qaytarilgan: -{formatSum(tx.refundedAmount)} so‘m
              </div>
            ) : null}
          </div>

          {tx.cashReceived !== undefined && (
            <div className="grid grid-cols-2 gap-2.5 pt-3 border-t border-white/15 text-xs">
              <div>
                <span className="text-emerald-200 block">Mijoz bergan naqd</span>
                <strong className="tabular-nums">{formatSum(tx.cashReceived)} so‘m</strong>
              </div>
              <div className="text-right">
                <span className="text-emerald-200 block">Qaytim berildi</span>
                <strong className="tabular-nums">{formatSum(tx.changeGiven || 0)} so‘m</strong>
              </div>
            </div>
          )}
        </section>

        {/* Cashier & Branch Info */}
        <section className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            <span className="text-[11px] text-outline block">Kassir</span>
            <strong className="text-xs sm:text-sm font-bold block mt-0.5">{tx.cashierName}</strong>
            <span className="text-[11px] text-outline">{tx.cashierCode || '#04'}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800">
            <span className="text-[11px] text-outline block">Filial & Mijoz</span>
            <strong className="text-xs sm:text-sm font-bold block mt-0.5 truncate">
              {store.name}
            </strong>
            <span className="text-[11px] text-outline">{tx.customerName}</span>
          </div>
        </section>

        {/* Selectable Items for Refund */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-extrabold">Chek tarkibidagi tovarlar</h3>
              <p className="text-[11px] text-outline">
                Qaytarish (Refund) uchun kerakli pozitsiyalarni belgilang
              </p>
            </div>
            {refundableItems.length > 0 && (
              <button
                type="button"
                onClick={toggleSelectAll}
                className="text-xs font-bold text-primary cursor-pointer"
              >
                {selectedIds.length === refundableItems.length
                  ? 'Bekor qilish'
                  : 'Barchasini tanlash'}
              </button>
            )}
          </div>

          <div className="space-y-2">
            {tx.items.map((item) => {
              const isReturned = alreadyRefundedIds.has(item.productId);
              const checked = selectedIds.includes(item.productId);
              return (
                <div
                  key={item.productId}
                  onClick={() => toggleItem(item.productId)}
                  className={`p-3 rounded-xl border flex items-center justify-between gap-3 ${
                    isReturned
                      ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40 opacity-65'
                      : checked
                      ? 'bg-primary/10 border-primary cursor-pointer'
                      : 'bg-surface-container-low dark:bg-slate-800 border-transparent cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      disabled={isReturned}
                      checked={isReturned ? false : checked}
                      onChange={() => {}}
                      className="w-4 h-4 accent-primary shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold truncate">{item.name}</div>
                      <div className="text-[11px] text-outline tabular-nums">
                        {item.qty} × {formatSum(item.unitPrice)} so‘m
                        {isReturned ? ' · Qaytarilgan' : ''}
                      </div>
                    </div>
                  </div>
                  <span className="text-xs font-extrabold tabular-nums shrink-0">
                    {formatSum(item.qty * item.unitPrice)} so‘m
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Refund Reason Selector */}
        {!isFullyRefunded && selectedIds.length > 0 && (
          <section className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-error uppercase tracking-wider">
                Qaytarish sababi ({selectedIds.length} ta tovar)
              </span>
              <span className="text-sm font-extrabold text-error tabular-nums">
                -{formatSum(selectedRefundTotal)} so‘m
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REFUND_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`p-2.5 rounded-xl text-left text-xs font-semibold border cursor-pointer ${
                    reason === r
                      ? 'bg-white dark:bg-slate-900 border-error text-error'
                      : 'bg-white/60 dark:bg-slate-900/50 border-transparent text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-outline">
              Tasdiqlangach tovarlar ombor qoldig‘iga qaytariladi va{' '}
              {tx.paymentMethod === 'Naqd' ? 'kassa qutisidan naqd chiqim' : 'karta/tizim qaytarilishi'}{' '}
              qayd etiladi.
            </p>
          </section>
        )}

        {/* Fiscal Soliq.uz Metadata & QR */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 flex items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="font-extrabold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[17px] text-primary">verified</span>
              <span>Soliq.uz Fiskal Chek</span>
            </div>
            <div className="text-outline font-mono">
              FM: {tx.fiscalModule || 'FM-8840129'}
            </div>
            <div className="text-outline font-mono">
              Fiskal belgi: {tx.fiscalSign || 'UZ-FM-99210482'}
            </div>
          </div>

          <svg
            width="64"
            height="64"
            viewBox="0 0 21 21"
            className="text-on-surface dark:text-slate-200 shrink-0 rounded-lg bg-surface-container-low dark:bg-slate-800 p-1.5"
          >
            <path
              fill="currentColor"
              d="M1 1h7v7H1V1zm2 2v3h3V3H3zm10-2h7v7h-7V1zm2 2v3h3V3h-3zM1 13h7v7H1v-7zm2 2v3h3v-3H3zm7-12h2v2h-2V3zm0 4h2v2h-2V7zm2 2h2v2h-2V9zm-4 2h2v2H8v-2zm4 2h3v2h-3v-2zm4-2h2v3h-2v-3zm-2 4h4v2h-4v-2zm0 3h2v2h-2v-2zm4-1h2v3h-2v-3z"
            />
          </svg>
        </section>

        {/* Utility Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() =>
              showToast(`Chek ${tx.receiptNumber} qayta chop etishga yuborildi`, 'print')
            }
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
            <span>Qayta chop etish</span>
          </button>
          <button
            type="button"
            onClick={() => showToast('Mijozga SMS chek nusxasi yuborildi', 'sms')}
            className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">sms</span>
            <span>SMS nusxa yuborish</span>
          </button>
        </div>

        {tx.linkedNasiyaId && (
          <button
            type="button"
            onClick={() => navigate('debtor-profile', { debtorId: tx.linkedNasiyaId })}
            className="h-11 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">person</span>
            <span>Bog‘langan Nasiya mijoz profilini ochish</span>
          </button>
        )}
      </div>

      {/* Bottom Sticky Refund CTA */}
      {!isFullyRefunded && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => setConfirmOpen(true)}
              className="w-full h-12 rounded-xl bg-error disabled:opacity-40 text-on-error text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">undo</span>
              <span>
                {selectedIds.length === 0
                  ? 'Qaytarish uchun tovar tanlang'
                  : `Savdoni qaytarish (-${formatSum(selectedRefundTotal)} so‘m)`}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Refund Confirmation Modal */}
      {confirmOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-extrabold text-error">Refundni tasdiqlaysizmi?</h3>
            <p className="text-xs text-outline leading-relaxed">
              Chek <strong>{tx.receiptNumber}</strong> bo‘yicha {selectedIds.length} xil tovar
              ombor qoldig‘iga qaytariladi va{' '}
              <strong>{formatSum(selectedRefundTotal)} so‘m</strong> qaytarish rasmiylashtiriladi.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmRefund}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
