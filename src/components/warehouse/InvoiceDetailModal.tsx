import { useLatestRequest } from '../../hooks/useLatestRequest';
import React, { useCallback, useEffect, useState } from 'react';
import { formatDateTime, formatSum } from '../../data/seedData';
import { useApp } from '../../context/AppContext';
import { getReadableErrorMessage } from '../../services/apiClient';
import { warehouseApi, WarehouseInvoiceDetailDto } from '../../services/warehouseApi';
import {
  formatPaymentMethodLabel,
  getInvoiceStatusMeta,
  PAYMENT_METHOD_OPTIONS,
  WarehousePaymentMethod,
} from '../../utils/warehouseHelpers';
import { ErrorRetryBanner } from '../ApiStateNotice';
import { ListRowSkeleton } from '../Skeleton';

interface InvoiceDetailModalProps {
  storeId: string;
  invoiceId: number | null;
  onClose: () => void;
  onPaymentSuccess?: () => void;
}

export const InvoiceDetailModal: React.FC<InvoiceDetailModalProps> = ({
  storeId,
  invoiceId,
  onClose,
  onPaymentSuccess,
}) => {
  const { paySupplierInvoice } = useApp();
  const [detail, setDetail] = useState<WarehouseInvoiceDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<WarehousePaymentMethod>('cash');
  const [payNote, setPayNote] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  const requests = useLatestRequest();
  const loadDetail = useCallback(async () => {
    if (!invoiceId || !storeId) return;
    const { isLatest } = requests.start();
    setLoading(true);
    setError(null);
    try {
      const res = await warehouseApi.getInvoiceDetail(storeId, invoiceId);
      if (!isLatest()) return;
      setDetail(res);
      if (res.remaining_debt > 0) {
        setPayAmount(String(res.remaining_debt));
      } else {
        setPayAmount('');
      }
    } catch (err) {
      if (!isLatest()) return;
      setError(getReadableErrorMessage(err, 'Nakladnoy ma’lumotlarini yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [invoiceId, storeId]);

  useEffect(() => {
    setDetail(null);
    if (invoiceId) {
      void loadDetail();
    } else {
      setError(null);
    }
  }, [invoiceId, loadDetail]);

  if (!invoiceId) return null;

  const statusMeta = detail
    ? getInvoiceStatusMeta(detail.payment_status, detail.remaining_debt)
    : null;

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail) return;
    const numAmount = Number(payAmount);
    if (!Number.isFinite(numAmount) || numAmount <= 0) return;

    setSubmittingPay(true);
    try {
      await paySupplierInvoice(detail.id, numAmount, payMethod, payNote.trim() || undefined);
      setPayNote('');
      await loadDetail();
      onPaymentSuccess?.();
    } catch {
      // toast handled by AppContext
    } finally {
      setSubmittingPay(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Nakladnoy tafsilotlari"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-2xl border border-outline-variant/40 dark:border-slate-800 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-outline-variant/40 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-on-surface dark:text-white truncate">
              {detail ? `Nakladnoy ${detail.invoice_number}` : `Nakladnoy #${invoiceId}`}
            </h2>
            {detail && (
              <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400">
                <span>{formatDateTime(detail.received_at)}</span>
                {detail.received_by && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Qabul qildi: {detail.received_by}</span>
                  </>
                )}
                {detail.payment_method && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{formatPaymentMethodLabel(detail.payment_method)}</span>
                  </>
                )}
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="w-10 h-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 flex items-center justify-center hover:bg-surface-container cursor-pointer shrink-0"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {error && <ErrorRetryBanner message={error} onRetry={loadDetail} />}

          {loading && !detail ? (
            <ListRowSkeleton rows={4} />
          ) : detail ? (
            <>
              {detail.reconciliation_required && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
                  <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0">
                    warning
                  </span>
                  <span>
                    Ushbu nakladnoyda to‘langan summa va yozilgan to‘lovlar o‘rtasida farq mavjud.
                    Qayta solishtirish tavsiya etiladi.
                  </span>
                </div>
              )}

              {/* Supplier & Status Row */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-outline-variant/40 dark:border-slate-800">
                <div className="min-w-0">
                  <div className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                    Ta’minotchi
                  </div>
                  <div className="text-sm font-bold text-on-surface dark:text-white mt-0.5">
                    {detail.supplier?.name || 'Ko‘rsatilmagan'}
                  </div>
                  {detail.supplier?.phone && (
                    <a
                      href={`tel:${detail.supplier.phone.replace(/\s+/g, '')}`}
                      className="text-xs text-primary hover:underline tabular-nums"
                    >
                      {detail.supplier.phone}
                    </a>
                  )}
                </div>

                {statusMeta && (
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                      statusMeta.key === 'paid'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : statusMeta.key === 'partially_paid'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-error'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[17px]">{statusMeta.icon}</span>
                    <span>{statusMeta.label}</span>
                  </div>
                )}
              </div>

              {/* Financial Summary Row */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/70 border border-outline-variant/30 dark:border-slate-700/60">
                  <div className="text-[11px] font-medium text-on-surface-variant dark:text-slate-400">
                    Jami summa
                  </div>
                  <div className="mt-1 text-sm sm:text-base font-bold text-on-surface dark:text-white tabular-nums">
                    {formatSum(detail.total_amount)} so‘m
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/70 border border-outline-variant/30 dark:border-slate-700/60">
                  <div className="text-[11px] font-medium text-on-surface-variant dark:text-slate-400">
                    To‘langan
                  </div>
                  <div className="mt-1 text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                    {formatSum(detail.paid_amount)} so‘m
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-surface-container-low/70 dark:bg-slate-800/70 border border-outline-variant/30 dark:border-slate-700/60">
                  <div className="text-[11px] font-medium text-on-surface-variant dark:text-slate-400">
                    Qoldiq qarz
                  </div>
                  <div
                    className={`mt-1 text-sm sm:text-base font-bold tabular-nums ${
                      detail.remaining_debt > 0
                        ? 'text-error'
                        : 'text-on-surface dark:text-white'
                    }`}
                  >
                    {formatSum(detail.remaining_debt)} so‘m
                  </div>
                </div>
              </div>

              {detail.note && (
                <div className="text-xs text-on-surface-variant dark:text-slate-300 bg-surface-container-low/50 dark:bg-slate-800/50 rounded-xl px-3.5 py-2.5 border border-outline-variant/30 dark:border-slate-800">
                  <span className="font-semibold text-on-surface dark:text-white">Izoh: </span>
                  {detail.note}
                </div>
              )}

              {/* Items Table / List */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-on-surface-variant dark:text-slate-300">
                  Tovarlar ro‘yxati ({detail.items.length} ta pozitsiya)
                </h3>
                <div className="rounded-xl border border-outline-variant/40 dark:border-slate-800 divide-y divide-outline-variant/30 dark:divide-slate-800 overflow-hidden">
                  {detail.items.length === 0 ? (
                    <div className="p-4 text-xs text-outline text-center">
                      Tovar qatorlari topilmadi
                    </div>
                  ) : (
                    detail.items.map((item, idx) => (
                      <div
                        key={`${item.warehouse_item_id}-${item.product_id ?? idx}`}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-surface-container-lowest dark:bg-slate-900"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                            {item.name || `Mahsulot #${item.product_id ?? item.warehouse_item_id}`}
                          </div>
                          <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums mt-0.5">
                            {item.quantity} × {formatSum(item.cost_price)} so‘m
                            {item.selling_price
                              ? ` · Sotuv: ${formatSum(item.selling_price)} so‘m`
                              : ''}
                          </div>
                        </div>
                        <div className="text-sm font-bold text-on-surface dark:text-white tabular-nums shrink-0">
                          {formatSum(item.total)} so‘m
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </section>

              {/* Payment History */}
              <section className="space-y-2.5">
                <h3 className="text-xs font-bold text-on-surface-variant dark:text-slate-300">
                  To‘lovlar tarixi ({detail.payments.length} ta)
                </h3>
                {detail.payments.length === 0 ? (
                  <p className="text-xs text-on-surface-variant dark:text-slate-400">
                    Hozircha qo‘shimcha to‘lovlar kiritilmagan.
                  </p>
                ) : (
                  <div className="rounded-xl border border-outline-variant/40 dark:border-slate-800 divide-y divide-outline-variant/30 dark:divide-slate-800">
                    {detail.payments.map((p) => (
                      <div
                        key={p.id}
                        className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-on-surface dark:text-white">
                            {formatPaymentMethodLabel(p.payment_method)}
                            {p.note ? ` · ${p.note}` : ''}
                          </div>
                          <div className="text-[11px] text-on-surface-variant dark:text-slate-400 tabular-nums">
                            {formatDateTime(p.paid_at)}
                          </div>
                        </div>
                        <div className="text-xs font-bold text-emerald-700 dark:text-emerald-400 tabular-nums shrink-0">
                          +{formatSum(p.amount)} so‘m
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Inline Pay Remaining Debt Form */}
              {detail.remaining_debt > 0 && (
                <form
                  onSubmit={handlePaySubmit}
                  className="pt-4 border-t border-outline-variant/50 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-on-surface dark:text-white">
                      Nakladnoy qarzini to‘lash
                    </h3>
                    <button
                      type="button"
                      onClick={() => setPayAmount(String(detail.remaining_debt))}
                      className="text-xs font-semibold text-primary hover:underline cursor-pointer"
                    >
                      To‘liq ({formatSum(detail.remaining_debt)} so‘m)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1">
                        To‘lov summasi (so‘m) *
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        max={detail.remaining_debt}
                        step="any"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-bold tabular-nums focus:outline-none focus:border-primary"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1">
                        To‘lov usuli *
                      </label>
                      <select
                        value={payMethod}
                        onChange={(e) => setPayMethod(e.target.value as WarehousePaymentMethod)}
                        className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
                      >
                        {PAYMENT_METHOD_OPTIONS.map((opt) => (
                          <option key={opt.key} value={opt.key}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1">
                      Izoh (ixtiyoriy)
                    </label>
                    <input
                      type="text"
                      value={payNote}
                      onChange={(e) => setPayNote(e.target.value)}
                      placeholder="Masalan: Kassa orqali to‘landi"
                      className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm focus:outline-none focus:border-primary"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submittingPay || !payAmount || Number(payAmount) <= 0}
                    className="w-full h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">payments</span>
                    <span>
                      {submittingPay ? 'To‘lov yuborilmoqda...' : 'To‘lovni tasdiqlash'}
                    </span>
                  </button>
                </form>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
