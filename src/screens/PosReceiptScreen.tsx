import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosStepBar } from '../components/PosStepBar';
import { ReceiptActions } from '../components/ReceiptActions';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import { lineAmount } from '../utils/posCart';
import { posApi, PosSaleDetailDto } from '../services/posApi';
import { mapPosCardChannelLabelUz, mapPosPaymentMethodLabelUz } from '../utils/posDebtsHelpers';
import { buildSaleReceipt } from '../utils/receiptDocument';

export const PosReceiptScreen: React.FC = () => {
  const {
    stores,
    posTransactions,
    posCurrentShift,
    selectedStoreId,
    selectedPosTransactionId,
    navigate,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  // A chosen sale never falls back to another one: this receipt gets printed and shared.
  const fallbackReceipt = selectedPosTransactionId
    ? posTransactions.find((t) => t.id === selectedPosTransactionId && t.storeId === store?.id)
    : posTransactions.find((t) => t.storeId === store?.id);

  const [detail, setDetail] = useState<PosSaleDetailDto | null>(null);
  const [loading, setLoading] = useState(true);

  const saleNumericId = Number(selectedPosTransactionId || fallbackReceipt?.id || 0);

  useEffect(() => {
    if (!store?.id || !Number.isFinite(saleNumericId) || saleNumericId <= 0) {
      setDetail(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setDetail(null);
    setLoading(true);
    posApi
      .getSaleDetail(store.id, saleNumericId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch(() => {
        if (!cancelled) setDetail(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [store?.id, saleNumericId]);

  if (!fallbackReceipt && !detail) {
    return (
      <AppShell mode="stack" title="Savdo cheki">
        <div className="max-w-md mx-auto py-12 text-center space-y-4">
          {loading ? (
            <ListRowSkeleton rows={4} />
          ) : (
            <>
              <p className="text-sm text-outline">Chek topilmadi</p>
              <button
                type="button"
                onClick={() => navigate('pos')}
                className="h-11 px-5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Kassaga qaytish
              </button>
            </>
          )}
        </div>
      </AppShell>
    );
  }

  const receiptNumber = detail?.receipt_number || fallbackReceipt?.receiptNumber || '#POS';
  const timeLabel = detail
    ? formatDateTime(detail.sold_at || detail.created_at)
    : fallbackReceipt?.timeLabel || '—';
  const cashierName =
    detail?.cashier?.name || fallbackReceipt?.cashierName || 'Kassir';
  const customerName =
    detail?.customer?.name || fallbackReceipt?.customerName || 'Zal mijozi';
  const customerPhone = detail?.customer?.phone || fallbackReceipt?.customerPhone;
  const paymentLabel = detail
    ? mapPosPaymentMethodLabelUz(detail.payment_method, detail.card_channel)
    : fallbackReceipt?.paymentMethod || 'Naqd';

  const items = detail?.items
    ? detail.items.map((it) => ({
        name: it.name,
        qty: Number(it.quantity),
        unitPrice: Number(it.unit_price),
        lineTotal: Number(it.total_price ?? it.quantity * it.unit_price),
        discount: Number(it.discount_amount ?? 0),
      }))
    : (fallbackReceipt?.items || []).map((it) => ({
        name: it.name,
        qty: it.qty,
        unitPrice: it.unitPrice,
        lineTotal: lineAmount(it.unitPrice, it.qty),
        discount: it.discountAmount ?? 0,
      }));

  const finalTotal = Number(detail?.final_amount ?? detail?.total_amount ?? fallbackReceipt?.totalAmount ?? 0);
  const refunded = Number(detail?.refunded_amount ?? fallbackReceipt?.refundedAmount ?? 0);
  const subtotal = Number(
    detail?.subtotal_amount ??
      fallbackReceipt?.subtotalAmount ??
      items.reduce((acc, it) => acc + lineAmount(it.unitPrice, it.qty), 0)
  );
  const discount = Number(
    detail?.discount_amount ?? fallbackReceipt?.discountAmount ?? Math.max(0, subtotal - finalTotal)
  );
  const cashAmount = Number(detail?.cash_amount ?? fallbackReceipt?.cashAmount ?? 0);
  const cardAmount = Number(detail?.card_amount ?? fallbackReceipt?.cardAmount ?? 0);
  const debtAmount = Number(detail?.debt_amount ?? fallbackReceipt?.debtAmount ?? 0);
  const paidAmount = detail?.paid_amount ?? fallbackReceipt?.cashReceived;
  const changeAmount = detail?.change_amount ?? fallbackReceipt?.changeGiven ?? 0;
  const dueDateLabel = detail
    ? detail.debt_due_date && formatDateShort(detail.debt_due_date)
    : fallbackReceipt?.nasiyaDueDateLabel;
  const debtNote = detail ? detail.debt_note : fallbackReceipt?.debtNote;
  const cardLabel = mapPosCardChannelLabelUz(detail?.card_channel);
  const shiftId = detail?.shift_id ?? fallbackReceipt?.shiftId;
  const offlineId = detail?.offline_id ?? fallbackReceipt?.offlineId;

  return (
    <AppShell mode="stack" title="Savdo muvaffaqiyati va Chek" useCloseIcon>
      <div className="max-w-lg mx-auto flex flex-col gap-5 pb-12">
        <PosStepBar currentStep={4} shiftOpen={Boolean(posCurrentShift?.is_open)} />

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
            <span>{formatSum(finalTotal)} so‘m</span>
            <span>•</span>
            <span>{paymentLabel}</span>
          </div>
        </div>

        {/* Thermal Paper Receipt Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 border border-surface-container dark:border-slate-800 shadow-sm space-y-4">
          <div className="text-center border-b border-dashed border-surface-container-highest dark:border-slate-700 pb-4 space-y-1">
            <div className="text-sm font-extrabold text-on-surface dark:text-white">
              {store.name}
            </div>
            <div className="text-[11px] text-outline">{store.address}</div>
            <div className="text-xs font-mono font-bold text-primary pt-1">{receiptNumber}</div>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs text-outline">
            <div>
              Sana: <span className="font-semibold text-on-surface dark:text-slate-200">{timeLabel}</span>
            </div>
            <div className="text-right">
              Kassir: <span className="font-semibold text-on-surface dark:text-slate-200">{cashierName}</span>
            </div>
            <div>
              Mijoz:{' '}
              <span className="font-semibold text-on-surface dark:text-slate-200">
                {customerName}
                {customerPhone ? ` (${customerPhone})` : ''}
              </span>
            </div>
            <div className="text-right">
              To‘lov: <span className="font-semibold text-on-surface dark:text-slate-200">{paymentLabel}</span>
            </div>
            {shiftId && (
              <div>
                Smena: <span className="font-semibold text-on-surface dark:text-slate-200">#{shiftId}</span>
              </div>
            )}
            {offlineId && (
              <div className="text-right truncate">
                ID: <span className="font-mono text-[10px]">{offlineId}</span>
              </div>
            )}
          </div>

          <div className="border-t border-b border-dashed border-surface-container-highest dark:border-slate-700 py-3 space-y-2 text-xs">
            {loading && items.length === 0 ? (
              <ListRowSkeleton rows={3} />
            ) : (
              items.map((it, idx) => (
                <div key={idx} className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="font-semibold text-on-surface dark:text-white">{it.name}</div>
                    <div className="text-[11px] text-outline tabular-nums">
                      {it.qty} × {formatSum(it.unitPrice)} so‘m
                      {it.discount > 0 ? ` · Chegirma: -${formatSum(it.discount)}` : ''}
                    </div>
                  </div>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatSum(it.lineTotal)} so‘m
                  </span>
                </div>
              ))
            )}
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
                {formatSum(finalTotal)} so‘m
              </span>
            </div>

            {refunded > 0 && (
              <>
                <div className="flex justify-between text-error">
                  <span>Qaytarilgan</span>
                  <span className="font-bold tabular-nums">-{formatSum(refunded)} so‘m</span>
                </div>
                <div className="flex justify-between text-base font-extrabold text-on-surface dark:text-white">
                  <span>Yakuniy summa</span>
                  <span className="tabular-nums">{formatSum(Math.max(0, finalTotal - refunded))} so‘m</span>
                </div>
              </>
            )}

            {(cashAmount > 0 || cardAmount > 0 || debtAmount > 0) && (
              <div className="pt-2 space-y-1 text-xs text-outline border-t border-surface-container dark:border-slate-800">
                {cashAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Naqd qism</span>
                    <span className="tabular-nums font-semibold">{formatSum(cashAmount)} so‘m</span>
                  </div>
                )}
                {cardAmount > 0 && (
                  <div className="flex justify-between">
                    <span>{cardLabel}</span>
                    <span className="tabular-nums font-semibold">{formatSum(cardAmount)} so‘m</span>
                  </div>
                )}
                {debtAmount > 0 && (
                  <div className="flex justify-between text-amber-700 dark:text-amber-300 font-bold">
                    <span>Nasiyaga yozilgan</span>
                    <span className="tabular-nums">{formatSum(debtAmount)} so‘m</span>
                  </div>
                )}
                {debtAmount > 0 && (
                  <div className="flex justify-between">
                    <span>To‘lash muddati</span>
                    <span className="font-semibold">{dueDateLabel || 'Belgilanmagan'}</span>
                  </div>
                )}
                {debtAmount > 0 && debtNote && (
                  <div className="flex justify-between gap-3">
                    <span>Qarz izohi</span>
                    <span className="font-semibold text-right">{debtNote}</span>
                  </div>
                )}
              </div>
            )}

            {paidAmount !== null && paidAmount !== undefined && (
              <div className="pt-2 space-y-1 text-xs text-outline border-t border-surface-container dark:border-slate-800">
                <div className="flex justify-between">
                  <span>Qabul qilindi</span>
                  <span className="tabular-nums font-semibold">
                    {formatSum(paidAmount)} so‘m
                  </span>
                </div>
                {changeAmount > 0 && (
                  <div className="flex justify-between">
                    <span>Qaytim</span>
                    <span className="tabular-nums font-semibold">
                      {formatSum(changeAmount)} so‘m
                    </span>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>

        <ReceiptActions
          key={saleNumericId}
          receipt={buildSaleReceipt(store, detail, fallbackReceipt)}
          sale={saleNumericId > 0 ? { storeId: store.id, saleId: saleNumericId } : undefined}
        />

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
            onClick={() =>
              navigate('pos-transaction-detail', {
                posTransactionId: String(detail?.id || fallbackReceipt?.id || ''),
              })
            }
            className="w-full h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white cursor-pointer"
          >
            Chek tafsilotlari va Vozvrat
          </button>
        </div>
      </div>
    </AppShell>
  );
};
