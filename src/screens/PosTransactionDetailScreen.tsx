import { useLatestRequest } from '../hooks/useLatestRequest';
import React, { useCallback, useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ReceiptActions } from '../components/ReceiptActions';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import {
  posApi,
  PosRefundResponseDto,
  PosSaleDetailDto,
  type PosRefundMethod,
} from '../services/posApi';
import {
  buildRefundPayload,
  mapPosCardChannelLabelUz,
  mapPosPaymentMethodLabelUz,
} from '../utils/posDebtsHelpers';
import { roundQty } from '../utils/posCart';
import { buildSaleReceipt } from '../utils/receiptDocument';

const REFUND_REASONS = [
  'Mijoz fikridan qaytdi',
  'Mahsulot sifati yoki muddati muammosi',
  'Kassir xatoligi (noto‘g‘ri urilgan)',
  'Boshqa sabab',
];

export const PosTransactionDetailScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    posTransactions,
    selectedPosTransactionId,
    refundPosTransaction,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  // Tanlangan chek topilmasa boshqa chek yoki boshqa do‘kon cheki ko‘rsatilmaydi.
  const fallbackTx = posTransactions.find((t) =>
    selectedPosTransactionId
      ? t.id === selectedPosTransactionId && t.storeId === store?.id
      : t.storeId === store?.id
  );

  const saleNumericId = Number(selectedPosTransactionId || fallbackTx?.id || 0);
  const [detail, setDetail] = useState<PosSaleDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [refundQuantities, setRefundQuantities] = useState<Record<number, number>>({});
  const [reasonPreset, setReasonPreset] = useState(REFUND_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [refundMethod, setRefundMethod] = useState<PosRefundMethod>('original');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refundResult, setRefundResult] = useState<PosRefundResponseDto | null>(null);

  const requests = useLatestRequest();
  const loadDetail = useCallback(async () => {
    if (!store?.id || !Number.isFinite(saleNumericId) || saleNumericId <= 0) {
      setLoading(false);
      requests.cancel();
      return;
    }
    const { isLatest } = requests.start();
    setLoading(true);
    setError(null);
    try {
      const res = await posApi.getSaleDetail(store.id, saleNumericId);
      if (!isLatest()) return;
      setDetail(res);
      setRefundMethod('original');
    } catch (err) {
      if (!isLatest()) return;
      setError(err instanceof Error ? err.message : 'Chek tafsilotlarini yuklab bo‘lmadi');
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [store?.id, saleNumericId]);

  useEffect(() => {
    setDetail(null);
    void loadDetail();
  }, [loadDetail]);

  if (!loading && !detail && !fallbackTx) {
    return (
      <AppShell mode="stack" title="Tranzaksiya Tafsilotlari">
        <div className="p-8 text-center text-sm text-outline">Chek topilmadi</div>
      </AppShell>
    );
  }

  const items = detail?.items || [];
  const receiptNumber = detail?.receipt_number || fallbackTx?.receiptNumber || '#POS';
  const status = detail?.status || (fallbackTx?.status === 'partial_refund' ? 'partially_refunded' : fallbackTx?.status) || 'completed';
  const paymentLabel = detail
    ? mapPosPaymentMethodLabelUz(detail.payment_method, detail.card_channel)
    : fallbackTx?.paymentMethod || 'Naqd';
  const soldAtLabel = detail
    ? formatDateTime(detail.sold_at || detail.created_at)
    : fallbackTx?.timeLabel || '—';

  const finalAmount = Number(detail?.final_amount ?? detail?.total_amount ?? fallbackTx?.totalAmount ?? 0);
  const subtotalAmount = Number(detail?.subtotal_amount ?? fallbackTx?.subtotalAmount ?? finalAmount);
  const discountAmount = Number(detail?.discount_amount ?? fallbackTx?.discountAmount ?? 0);
  const paidAmount = detail?.paid_amount ?? fallbackTx?.cashReceived;
  const changeAmount = Number(detail?.change_amount ?? fallbackTx?.changeGiven ?? 0);
  const cashAmount = Number(detail?.cash_amount ?? fallbackTx?.cashAmount ?? 0);
  const cardAmount = Number(detail?.card_amount ?? fallbackTx?.cardAmount ?? 0);
  const debtAmount = Number(detail?.debt_amount ?? fallbackTx?.debtAmount ?? 0);
  const refundedAmount = Number(detail?.refunded_amount ?? fallbackTx?.refundedAmount ?? 0);
  const netAmount = Number(detail?.net_amount ?? Math.max(0, finalAmount - refundedAmount));
  const unallocatedAmount = Number(detail?.unallocated_amount ?? 0);

  const refundableLines = items.map((it) => {
    const key = it.sale_item_id || it.id;
    const maxRefundableQty = Math.max(0, roundQty(Number(it.quantity) - Number(it.refunded_qty || 0)));
    const requestedQty = Math.min(maxRefundableQty, Math.max(0, refundQuantities[key] || 0));
    const unitEffective =
      it.quantity > 0 ? Number(it.final_price ?? it.total_price ?? it.unit_price * it.quantity) / it.quantity : Number(it.unit_price);
    return {
      item: it,
      key,
      maxRefundableQty,
      requestedQty,
      unitEffective,
    };
  });

  const selectedLines = refundableLines.filter((l) => l.requestedQty > 0);
  const hasAnyRefundable = refundableLines.some((l) => l.maxRefundableQty > 0);
  const selectedRefundTotal = Math.round(
    selectedLines.reduce((acc, l) => acc + l.requestedQty * l.unitEffective, 0)
  );
  // Nasiyasi bor chekda avval qarz kamayadi, shuning uchun naqd va karta ulushini server aytadi.
  const originalCash = Math.min(selectedRefundTotal, Number(detail?.refundable_cash ?? 0));
  const originalCard = Math.min(selectedRefundTotal - originalCash, Number(detail?.refundable_card ?? 0));
  const refundSplitLabel =
    refundMethod === 'cash'
      ? 'hammasi naqd'
      : refundMethod === 'card'
      ? 'hammasi kartaga'
      : debtAmount > 0
      ? 'avval nasiya qarzidan, qolgani to‘langan usulda'
      : [
          originalCash > 0 && `naqd ${formatSum(originalCash)} so‘m`,
          originalCard > 0 && `kartaga ${formatSum(originalCard)} so‘m`,
        ]
          .filter(Boolean)
          .join(', ') || 'to‘langan usulda';
  const effectiveReason =
    reasonPreset === 'Boshqa sabab' ? customReason.trim() : reasonPreset;

  const setItemRefundQty = (key: number, qty: number, maxQty: number) => {
    const clamped = Math.max(0, Math.min(maxQty, roundQty(qty || 0)));
    setRefundQuantities((prev) => ({ ...prev, [key]: clamped }));
  };

  const toggleSelectAll = () => {
    if (selectedLines.length > 0) {
      setRefundQuantities({});
    } else {
      const next: Record<number, number> = {};
      refundableLines.forEach((l) => {
        if (l.maxRefundableQty > 0) {
          next[l.key] = l.maxRefundableQty;
        }
      });
      setRefundQuantities(next);
    }
  };

  const handleConfirmRefund = async () => {
    if (submitting || !detail) return;
    let payload: ReturnType<typeof buildRefundPayload>;
    try {
      payload = buildRefundPayload({
        reason: effectiveReason,
        refundMethod,
        lines: refundableLines.map((l) => ({
          saleItemId: l.item.sale_item_id || l.item.id,
          productId: l.item.product_id,
          maxRefundableQty: l.maxRefundableQty,
          requestedQty: l.requestedQty,
        })),
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Vozvrat ma’lumotlari noto‘g‘ri', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const res = await refundPosTransaction({
        transactionId: String(detail.id),
        reason: payload.reason,
        refundMethod: payload.refund_method,
        items: payload.items,
      });
      if (res) {
        setRefundResult(res);
        setRefundQuantities({});
        setConfirmOpen(false);
        await loadDetail();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isFullyRefunded = status === 'refunded' || (detail ? !hasAnyRefundable : false);

  return (
    <AppShell
      mode="stack"
      title={`Chek ${receiptNumber}`}
      headerBadge={
        <span
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
            status === 'refunded'
              ? 'bg-error-container text-error'
              : status === 'partially_refunded'
              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
              : 'bg-secondary-container text-on-secondary-container'
          }`}
        >
          {status === 'refunded'
            ? 'To‘liq qaytarilgan'
            : status === 'partially_refunded'
            ? 'Qisman qaytarilgan'
            : 'Muvaffaqiyatli'}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => void loadDetail()}
          className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">refresh</span>
          <span className="hidden sm:inline">Yangilash</span>
        </button>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-5 pb-28 lg:pb-12">
        {loading && !detail ? (
          <ListRowSkeleton rows={5} />
        ) : (
          <>
            {error && (
              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-error">
                {error}
              </div>
            )}

            {/* Server Refund Confirmation Card */}
            {refundResult && (
              <section className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-4 space-y-2 text-xs">
                <div className="flex items-center justify-between font-extrabold text-emerald-800 dark:text-emerald-300">
                  <span className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px]">check_circle</span>
                    Vozvrat #{refundResult.refund_id} tasdiqlandi
                  </span>
                  <span className="tabular-nums">-{formatSum(refundResult.total_refund)} so‘m</span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-[11px] text-outline">
                  <span>
                    {refundResult.refund_method === 'mix'
                      ? `Naqd ${formatSum(refundResult.cash_amount ?? 0)}, karta ${formatSum(refundResult.card_amount ?? 0)} so‘m`
                      : `Usul: ${refundResult.refund_method === 'card' ? 'Karta' : 'Naqd'}`}
                  </span>
                  <span className="text-right">
                    Bekor qilingan nasiya: {formatSum(refundResult.debt_cancelled)} so‘m
                  </span>
                  <span>Smena #{refundResult.shift_id}</span>
                  <span className="text-right">{formatDateTime(refundResult.refunded_at)}</span>
                </div>
              </section>
            )}

            {/* Summary Hero Card */}
            <section className="rounded-2xl bg-gradient-to-br from-[#004127] to-[#006B42] text-white p-5 shadow-md space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] uppercase tracking-wider text-emerald-200 font-bold">
                    Yakuniy summa
                  </span>
                  <div className="text-3xl font-extrabold mt-1 tabular-nums">
                    {formatSum(netAmount)} <span className="text-sm font-normal">so‘m</span>
                  </div>
                  <div className="text-xs text-emerald-100 mt-1">
                    {soldAtLabel} · To‘lov usuli: <strong>{paymentLabel}</strong>
                  </div>
                </div>
                {refundedAmount > 0 && (
                  <div className="px-3 py-1.5 rounded-xl bg-rose-500/30 text-rose-100 text-xs font-bold tabular-nums text-right">
                    <div className="text-[10px] text-emerald-100">Sotilgan: {formatSum(finalAmount)} so‘m</div>
                    <div>Qaytarilgan: -{formatSum(refundedAmount)} so‘m</div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-3 border-t border-white/15 text-xs">
                {refundedAmount > 0 && (
                  <div className="col-span-full text-[11px] text-emerald-200">Sotuv paytida to‘langan:</div>
                )}
                <div>
                  <span className="text-emerald-200 block">Naqd</span>
                  <strong className="tabular-nums">{formatSum(cashAmount)} so‘m</strong>
                </div>
                <div>
                  <span className="text-emerald-200 block">
                    {detail?.card_channel ? mapPosCardChannelLabelUz(detail.card_channel) : 'Karta'}
                  </span>
                  <strong className="tabular-nums">{formatSum(cardAmount)} so‘m</strong>
                </div>
                <div>
                  <span className="text-emerald-200 block">Nasiya</span>
                  <strong className="tabular-nums">{formatSum(debtAmount)} so‘m</strong>
                </div>
                <div className="text-right">
                  <span className="text-emerald-200 block">Qaytim</span>
                  <strong className="tabular-nums">{formatSum(changeAmount)} so‘m</strong>
                </div>
              </div>
            </section>

            {/* Alerts for incomplete / reconciliation */}
            {(detail?.totals_reconciliation_required ||
              (detail && !detail.payment_data_complete)) && (
              <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                {detail.totals_reconciliation_required && (
                  <div>⚠ Chek yig‘indisi qayta solishtirishni talab qiladi.</div>
                )}
                {!detail.payment_data_complete && (
                  <div>
                    ⚠ To‘lov ma’lumoti to‘liq emas (Taqsimlanmagan:{' '}
                    <strong>{formatSum(unallocatedAmount)} so‘m</strong>).
                  </div>
                )}
              </div>
            )}

            {/* Metadata Grid */}
            <section className="grid grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 space-y-1">
                <span className="text-[11px] text-outline block">Kassir & Smena</span>
                <strong className="text-sm font-bold block">
                  {detail?.cashier?.name || fallbackTx?.cashierName || 'Kassir'}
                </strong>
                <span className="text-[11px] text-outline block">
                  Smena #{detail?.shift_id ?? fallbackTx?.shiftId ?? '—'}
                </span>
              </div>
              <div className="p-3.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 space-y-1">
                <span className="text-[11px] text-outline block">Mijoz & Chegirma</span>
                <strong className="text-sm font-bold block truncate">
                  {detail?.customer?.name || fallbackTx?.customerName || 'Zal mijozi'}
                </strong>
                <span className="text-[11px] text-outline block">
                  {detail?.customer?.phone ||
                    `Subtotal: ${formatSum(subtotalAmount)} · Chegirma: ${formatSum(discountAmount)}`}
                </span>
              </div>
              {debtAmount > 0 && (
                <div className="col-span-2 px-3.5 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span>Nasiya to‘lov muddati</span>
                    <strong className="tabular-nums">
                      {detail?.debt_due_date ? formatDateShort(detail.debt_due_date) : 'Belgilanmagan'}
                    </strong>
                  </div>
                  {detail?.debt_note && <div>Izoh: {detail.debt_note}</div>}
                </div>
              )}
              {detail?.card_amount && detail.card_confirmation === 'manual' ? (
                <div className="col-span-2 px-3.5 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 text-[11px] text-outline">
                  Karta yoki QR to‘lovini kassir qo‘lda tasdiqlagan, terminal bilan aloqa yo‘q.
                </div>
              ) : null}
              {detail?.offline_id && (
                <div className="col-span-2 px-3.5 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 text-[11px] text-outline flex items-center justify-between">
                  <span>Offline ID</span>
                  <span className="font-mono">{detail.offline_id}</span>
                </div>
              )}
              {paidAmount !== null && paidAmount !== undefined && (
                <div className="col-span-2 px-3.5 py-2 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs flex items-center justify-between">
                  <span className="text-outline">Mijozdan qabul qilingan</span>
                  <strong className="tabular-nums">{formatSum(paidAmount)} so‘m</strong>
                </div>
              )}
            </section>

            {/* Selectable Items with Partial Qty Stepper */}
            <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-extrabold">Chek tarkibidagi tovarlar ({items.length})</h3>
                  <p className="text-[11px] text-outline">
                    Qisman yoki to‘liq qaytarish (Vozvrat) uchun miqdorni tanlang
                  </p>
                </div>
                {hasAnyRefundable && (
                  <button
                    type="button"
                    onClick={toggleSelectAll}
                    className="text-xs font-bold text-primary cursor-pointer"
                  >
                    {selectedLines.length > 0 ? 'Tozalash' : 'Barchasini tanlash'}
                  </button>
                )}
              </div>

              <div className="space-y-2">
                {refundableLines.map(({ item, key, maxRefundableQty, requestedQty }) => {
                  const isFullyReturned = maxRefundableQty === 0;
                  const checked = requestedQty > 0;
                  return (
                    <div
                      key={key}
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        isFullyReturned
                          ? 'bg-rose-50/50 dark:bg-rose-950/20 border-rose-200/60 dark:border-rose-900/40 opacity-65'
                          : checked
                          ? 'bg-primary/10 border-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                      }`}
                    >
                      <button
                        type="button"
                        disabled={isFullyReturned}
                        onClick={() =>
                          setItemRefundQty(key, checked ? 0 : maxRefundableQty, maxRefundableQty)
                        }
                        className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer disabled:cursor-default"
                      >
                        <input
                          type="checkbox"
                          disabled={isFullyReturned}
                          checked={checked}
                          readOnly
                          className="w-4 h-4 accent-primary shrink-0 pointer-events-none"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold truncate">{item.name}</div>
                          <div className="text-[11px] text-outline tabular-nums">
                            {item.quantity} × {formatSum(item.unit_price)} so‘m
                            {item.discount_amount ? ` · Chegirma: -${formatSum(item.discount_amount)}` : ''}
                            {item.refunded_qty > 0 ? ` · Qaytarilgan: ${item.refunded_qty}` : ''}
                          </div>
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        {!isFullyReturned && (
                          <div className="flex items-center gap-1 bg-surface-container-lowest dark:bg-slate-900 rounded-lg p-0.5 border border-surface-container dark:border-slate-700">
                            <button
                              type="button"
                              onClick={() => setItemRefundQty(key, requestedQty - 1, maxRefundableQty)}
                              disabled={requestedQty <= 0}
                              className="w-7 h-7 rounded-md bg-surface-container dark:bg-slate-800 text-xs font-bold disabled:opacity-30 cursor-pointer"
                            >
                              -
                            </button>
                            <input
                              type="number"
                              min={0}
                              max={maxRefundableQty}
                              step="any"
                              aria-label={`${item.name}: qaytariladigan miqdor`}
                              value={requestedQty}
                              onFocus={(e) => e.target.select()}
                              onChange={(e) => setItemRefundQty(key, Number(e.target.value), maxRefundableQty)}
                              className="w-12 text-center text-xs font-extrabold tabular-nums bg-transparent focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setItemRefundQty(key, requestedQty + 1, maxRefundableQty)}
                              disabled={requestedQty >= maxRefundableQty}
                              className="w-7 h-7 rounded-md bg-primary/15 text-primary text-xs font-bold disabled:opacity-30 cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        )}
                        <span className="text-xs font-extrabold tabular-nums">
                          {formatSum(item.final_price ?? item.total_price)} so‘m
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Refund Method & Reason Selector */}
            {!isFullyRefunded && selectedLines.length > 0 && (
              <section className="rounded-2xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200 dark:border-rose-900/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-error uppercase tracking-wider">
                    Vozvrat sozlamalari ({selectedLines.length} xil tovar)
                  </span>
                  <span className="text-sm font-extrabold text-error tabular-nums">
                    -{formatSum(selectedRefundTotal)} so‘m
                  </span>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-outline block mb-1.5">
                    Pul qaytarish usuli
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'original', label: 'To‘langanidek' },
                        { id: 'cash', label: 'Hammasi naqd' },
                        { id: 'card', label: 'Hammasi kartaga' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setRefundMethod(m.id)}
                        className={`h-10 rounded-xl border text-xs font-bold cursor-pointer ${
                          refundMethod === m.id
                            ? 'bg-white dark:bg-slate-900 border-error text-error'
                            : 'bg-white/60 dark:bg-slate-900/50 border-transparent text-on-surface-variant dark:text-slate-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-outline mt-1.5">
                    Mijozga beriladi: <strong>{refundSplitLabel}</strong>. Kassadagi naqd pul shunga qarab kamayadi.
                  </p>
                </div>

                <div>
                  <span className="text-[11px] font-semibold text-outline block mb-1.5">
                    Qaytarish sababi
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {REFUND_REASONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setReasonPreset(r)}
                        className={`p-2.5 rounded-xl text-left text-xs font-semibold border cursor-pointer ${
                          reasonPreset === r
                            ? 'bg-white dark:bg-slate-900 border-error text-error'
                            : 'bg-white/60 dark:bg-slate-900/50 border-transparent text-on-surface-variant dark:text-slate-300'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  {reasonPreset === 'Boshqa sabab' && (
                    <input
                      type="text"
                      value={customReason}
                      onChange={(e) => setCustomReason(e.target.value)}
                      placeholder="Qaytarish sababini yozing..."
                      className="mt-2 w-full h-10 px-3 rounded-xl bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-error"
                    />
                  )}
                </div>
              </section>
            )}

            {/* Utility Actions */}
            <ReceiptActions
              key={saleNumericId}
              receipt={buildSaleReceipt(store, detail)}
              sale={{ storeId: store.id, saleId: saleNumericId }}
              printLabel="Qayta chop etish"
            >
              <button
                type="button"
                onClick={() => navigate('pos-receipt', { posTransactionId: String(detail?.id || fallbackTx?.id || '') })}
                className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">receipt_long</span>
                <span>Kassa cheki</span>
              </button>
            </ReceiptActions>

            {detail?.customer?.id && (
              <button
                type="button"
                onClick={() => navigate('debtor-profile', { debtorId: String(detail.customer!.id) })}
                className="h-11 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">person</span>
                <span>Bog‘langan Nasiya mijoz profilini ochish</span>
              </button>
            )}
          </>
        )}
      </div>

      {/* Bottom Sticky Refund CTA */}
      {!isFullyRefunded && !loading && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-2xl mx-auto">
            <button
              type="button"
              disabled={selectedLines.length === 0 || !effectiveReason}
              onClick={() => setConfirmOpen(true)}
              className="w-full h-12 rounded-xl bg-error disabled:opacity-40 text-on-error text-sm font-bold shadow-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">undo</span>
              <span>
                {selectedLines.length === 0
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
            <h3 className="text-base font-extrabold text-error">Vozvratni tasdiqlaysizmi?</h3>
            <p className="text-xs text-outline leading-relaxed">
              Chek <strong>{receiptNumber}</strong> bo‘yicha {selectedLines.length} xil tovar
              ombor qoldig‘iga qaytariladi va{' '}
              <strong>{formatSum(selectedRefundTotal)} so‘m</strong> ({refundSplitLabel}) qaytariladi.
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
                disabled={submitting}
                onClick={handleConfirmRefund}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {submitting ? 'Yuborilmoqda...' : 'Tasdiqlash'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
