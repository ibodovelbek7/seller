import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosStepBar } from '../components/PosStepBar';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const PosCashPaymentScreen: React.FC = () => {
  const { posCart, posDiscount, posCurrentShift, completePosCheckoutSale, navigate, showToast } =
    useApp();

  const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
  const finalTotal = Math.max(0, subtotal - effectiveDiscount);

  const [receivedStr, setReceivedStr] = useState<string>(
    finalTotal > 0 ? String(finalTotal) : '0'
  );
  const [submitting, setSubmitting] = useState(false);

  const receivedAmount = Number(receivedStr || 0);
  const diff = receivedAmount - finalTotal;
  const isEnough = receivedAmount >= finalTotal && finalTotal > 0;

  const quickNotes = useMemo(() => {
    const candidates = [finalTotal, 50000, 100000, 150000, 200000];
    return Array.from(new Set(candidates.filter((n) => n >= finalTotal || n === finalTotal))).slice(
      0,
      4
    );
  }, [finalTotal]);

  const handleKeyPress = (key: string) => {
    if (key === 'backspace') {
      setReceivedStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    setReceivedStr((prev) => {
      const cleaned = prev === '0' ? '' : prev;
      const next = `${cleaned}${key}`;
      return next.length > 10 ? prev : next || '0';
    });
  };

  const handleConfirm = async () => {
    if (!isEnough) {
      showToast('Kiritilgan summa jami to‘lovdan kam', 'warning');
      return;
    }
    setSubmitting(true);
    const receipt = await completePosCheckoutSale({ cashReceived: receivedAmount });
    setSubmitting(false);
    if (receipt) {
      navigate('pos-receipt', { posTransactionId: receipt.id });
    }
  };

  return (
    <AppShell mode="stack" title="Naqd pul to‘lovi">
      <div className="max-w-xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={3} shiftOpen={Boolean(posCurrentShift?.is_open)} />

        {/* Bill Summary */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-xs text-outline">To‘lanishi kerak</div>
            <div className="text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(finalTotal)} so‘m
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-outline">Qabul qilingan naqd</div>
            <div className="text-xl font-extrabold text-primary dark:text-emerald-400 tabular-nums">
              {formatSum(receivedAmount)} so‘m
            </div>
          </div>
        </div>

        {/* Live Change / Shortage Banner */}
        <div
          className={`rounded-2xl p-4 border flex items-center justify-between ${
            isEnough
              ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
              : 'bg-error-container/50 border-error/30 text-error'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <span className="material-symbols-outlined text-[22px]">
              {isEnough ? 'savings' : 'warning'}
            </span>
            <span className="text-xs font-bold">
              {isEnough ? 'Mijozga qaytariladigan qaytim' : 'Yetishmayotgan summa'}
            </span>
          </div>
          <span className="text-lg font-extrabold tabular-nums">
            {formatSum(Math.abs(diff))} so‘m
          </span>
        </div>

        {/* Quick Banknote Chips */}
        <div className="flex flex-wrap gap-2">
          {quickNotes.map((amt, idx) => (
            <button
              key={amt}
              type="button"
              onClick={() => setReceivedStr(String(amt))}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold tabular-nums cursor-pointer transition-colors ${
                receivedAmount === amt
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface dark:text-slate-200'
              }`}
            >
              {idx === 0 && amt === finalTotal ? `Aniq (${formatSum(amt)})` : `${formatSum(amt)} so‘m`}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setReceivedStr('0')}
            className="h-9 px-3 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold text-outline cursor-pointer"
          >
            Tozalash
          </button>
        </div>

        {/* Direct Input for Desktop Keyboards */}
        <input
          type="text"
          inputMode="numeric"
          aria-label="Qabul qilingan naqd summa"
          value={receivedStr}
          onChange={(e) => setReceivedStr(e.target.value.replace(/\D/g, '') || '0')}
          className="w-full h-11 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
        />

        {/* Interactive 3x4 Touch Keypad */}
        <div className="grid grid-cols-3 gap-2.5">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'backspace'].map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => handleKeyPress(k)}
              className="h-14 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/80 dark:border-slate-800 hover:bg-surface-container-low active:scale-[0.97] text-lg font-bold text-on-surface dark:text-white flex items-center justify-center shadow-2xs transition-all cursor-pointer tabular-nums"
            >
              {k === 'backspace' ? (
                <span className="material-symbols-outlined text-[22px] text-error">backspace</span>
              ) : (
                k
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Sticky Confirm */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            disabled={!isEnough || submitting}
            onClick={() => void handleConfirm()}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">receipt_long</span>
            <span>{submitting ? 'Chek rasmiylashtirilmoqda...' : 'To‘lovni tasdiqlash va Chek'}</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
