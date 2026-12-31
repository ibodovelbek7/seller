import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosCardChannelPicker } from '../components/PosCardChannelPicker';
import { PosDebtorProblem } from '../components/PosDebtorProblem';
import { PosStepBar } from '../components/PosStepBar';
import { useApp } from '../context/AppContext';
import { useSelectedDebtor } from '../hooks/useSelectedDebtor';
import { formatSum } from '../data/seedData';
import { cartTotals, lineAmount } from '../utils/posCart';
import { roundQuantity } from '../utils/orderItems';
import { PosCheckoutDraft } from '../types';
import { getTashkentTodayIso } from '../utils/expenseMeta';

export const PosCheckoutScreen: React.FC = () => {
  const {
    posCart,
    posDiscount,
    posCheckoutDraft,
    posCurrentShift,
    updatePosCheckoutDraft,
    completePosCheckoutSale,
    navigate,
    showToast,
  } = useApp();

  const [showItems, setShowItems] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { discount: effectiveDiscount, total: finalTotal } = cartTotals(posCart, posDiscount);
  const totalQty = roundQuantity(posCart.reduce((acc, item) => acc + item.qty, 0));

  const mixCash = Math.max(0, posCheckoutDraft.mixCashAmount || 0);
  const mixCard = Math.max(0, posCheckoutDraft.mixCardAmount || 0);
  const mixPaid = mixCash + mixCard;
  const mixDebtDiff = Math.max(0, finalTotal - mixPaid);
  const mixChange = Math.max(0, mixPaid - finalTotal);

  const { debtor: selectedDebtor, loading: debtorLoading, error: debtorError, reload } = useSelectedDebtor();
  const hasDebtorForPartialMix = Boolean(posCheckoutDraft.newDebtor || selectedDebtor);

  const options: {
    id: PosCheckoutDraft['paymentChannel'];
    title: string;
    subtitle: string;
    icon: string;
    toneClass: string;
  }[] = [
    {
      id: 'cash',
      title: 'Naqd pul',
      subtitle: 'Qaytim hisoblash va kassa qutisi bilan',
      icon: 'payments',
      toneClass: 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400',
    },
    {
      id: 'card',
      title: 'Bank kartasi (POS Terminal)',
      subtitle: 'Uzcard, Humo, Visa / Mastercard terminali',
      icon: 'credit_card',
      toneClass: 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400',
    },
    {
      id: 'online',
      title: 'Onlayn to‘lov (Click / Payme QR)',
      subtitle: 'Do‘koningiz QR kodi mijozga ko‘rsatiladi',
      icon: 'qr_code_2',
      toneClass: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-400',
    },
    {
      id: 'mix',
      title: 'Aralash to‘lov (Naqd + Karta)',
      subtitle: 'Bir qismi naqd, bir qismi karta (yoki qoldiq nasiya)',
      icon: 'splitscreen',
      toneClass: 'bg-teal-50 dark:bg-teal-950/50 text-teal-700 dark:text-teal-400',
    },
    {
      id: 'nasiya',
      title: 'Nasiya (Qarzga savdo)',
      subtitle: 'Mijoz nomiga qarz hujjati va muddat biriktirish',
      icon: 'receipt_long',
      toneClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
    },
  ];

  const handleSelectChannel = (id: PosCheckoutDraft['paymentChannel']) => {
    if (id === 'mix' && posCheckoutDraft.mixCashAmount === 0 && posCheckoutDraft.mixCardAmount === 0) {
      const half = Math.round(finalTotal / 2);
      updatePosCheckoutDraft({
        paymentChannel: 'mix',
        mixCashAmount: half,
        mixCardAmount: Math.max(0, finalTotal - half),
      });
      return;
    }
    updatePosCheckoutDraft({ paymentChannel: id });
  };

  const handleContinue = async () => {
    if (posCart.length === 0) {
      navigate('pos');
      return;
    }
    const ch = posCheckoutDraft.paymentChannel;
    if (ch === 'cash') {
      navigate('pos-cash');
    } else if (ch === 'card') {
      updatePosCheckoutDraft({ cardSubTab: 'pos' });
      navigate('pos-card-payment');
    } else if (ch === 'online') {
      updatePosCheckoutDraft({ cardSubTab: 'qr' });
      navigate('pos-card-payment');
    } else if (ch === 'mix') {
      if (mixPaid <= 0) {
        showToast('Naqd yoki karta summasini kiriting', 'warning');
        return;
      }
      if (mixDebtDiff > 0 && !hasDebtorForPartialMix) {
        navigate('pos-debtor-search');
        return;
      }
      setSubmitting(true);
      const receipt = await completePosCheckoutSale({
        cashAmount: mixCash,
        cardAmount: mixCard,
        debtorName: selectedDebtor?.full_name,
      });
      setSubmitting(false);
      if (receipt) {
        navigate('pos-receipt', { posTransactionId: receipt.id });
      }
    } else {
      navigate('pos-nasiya-setup');
    }
  };

  const isMix = posCheckoutDraft.paymentChannel === 'mix';

  return (
    <AppShell mode="stack" title="To‘lov turini tanlang">
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar
          currentStep={3}
          shiftOpen={Boolean(posCurrentShift?.is_open)}
          cartCount={totalQty}
        />

        {/* Total Summary Hero */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 border border-surface-container/70 dark:border-slate-800 shadow-xs space-y-3">
          <div className="text-xs font-semibold text-outline uppercase tracking-wider">
            To‘lanadigan jami summa
          </div>
          <div className="text-3xl font-extrabold text-primary dark:text-emerald-400 tabular-nums">
            {formatSum(finalTotal)} so‘m
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 font-semibold text-on-surface dark:text-slate-200 tabular-nums">
              {posCart.length} xil mahsulot
            </span>
            {effectiveDiscount > 0 && (
              <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 font-semibold tabular-nums">
                Chegirma: -{formatSum(effectiveDiscount)} so‘m
              </span>
            )}
          </div>
        </div>

        {/* Selectable Payment Method Cards */}
        <div className="space-y-2.5">
          {options.map((opt) => {
            const selected = posCheckoutDraft.paymentChannel === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectChannel(opt.id)}
                className={`w-full text-left p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                  selected
                    ? 'border-primary ring-2 ring-primary/15 shadow-sm'
                    : 'border-surface-container/70 dark:border-slate-800 hover:border-primary/30'
                }`}
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div
                    className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${opt.toneClass}`}
                  >
                    <span className="material-symbols-outlined text-[24px]">{opt.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-on-surface dark:text-white">
                      {opt.title}
                    </div>
                    <div className="text-xs text-outline mt-0.5">{opt.subtitle}</div>
                  </div>
                </div>
                <div
                  className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                    selected
                      ? 'border-primary bg-primary text-on-primary'
                      : 'border-outline/40'
                  }`}
                >
                  {selected && (
                    <span className="material-symbols-outlined text-[15px]">check</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* Mixed Payment Split Panel */}
        {isMix && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-primary/30 space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-primary">
                Aralash to‘lov taqsimoti
              </span>
              <button
                type="button"
                onClick={() => {
                  const half = Math.round(finalTotal / 2);
                  updatePosCheckoutDraft({
                    mixCashAmount: half,
                    mixCardAmount: Math.max(0, finalTotal - half),
                  });
                }}
                className="text-xs font-bold text-primary cursor-pointer"
              >
                50% / 50% bo‘lish
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold block mb-1">Naqd summa (so‘m)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={mixCash ? String(mixCash) : ''}
                  onChange={(e) => {
                    const v = Number(e.target.value.replace(/\D/g, '') || 0);
                    updatePosCheckoutDraft({ mixCashAmount: v });
                  }}
                  placeholder="0"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-bold block mb-1">Karta summa (so‘m)</label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={mixCard ? String(mixCard) : ''}
                  onChange={(e) => {
                    const v = Number(e.target.value.replace(/\D/g, '') || 0);
                    updatePosCheckoutDraft({ mixCardAmount: v });
                  }}
                  placeholder="0"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-extrabold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            {mixCard > 0 && <PosCardChannelPicker />}

            {mixDebtDiff > 0 ? (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 space-y-2 text-xs">
                <div className="flex items-center justify-between font-bold text-amber-900 dark:text-amber-200">
                  <span>Nasiyaga qoladigan qism:</span>
                  <span className="tabular-nums">{formatSum(mixDebtDiff)} so‘m</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-amber-800 dark:text-amber-300 truncate">
                    {posCheckoutDraft.newDebtor
                      ? `Yangi mijoz: ${posCheckoutDraft.newDebtor.fullName}`
                      : selectedDebtor
                      ? `Mijoz: ${selectedDebtor.full_name}`
                      : 'Yetmagan qism uchun qarzdor tanlang'}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('pos-debtor-search')}
                    className="px-2.5 py-1 rounded-lg bg-primary text-on-primary text-[11px] font-bold shrink-0 cursor-pointer"
                  >
                    {hasDebtorForPartialMix ? 'Almashtirish' : 'Mijoz tanlash'}
                  </button>
                </div>
                <PosDebtorProblem loading={debtorLoading} error={debtorError} reload={reload} />
                <label className="flex items-center justify-between gap-2 text-amber-900 dark:text-amber-200 font-bold">
                  <span>Qaytarish sanasi</span>
                  <input
                    type="date"
                    min={getTashkentTodayIso()}
                    value={posCheckoutDraft.dueIsoDate}
                    onChange={(e) => updatePosCheckoutDraft({ dueIsoDate: e.target.value, dueDateLabel: '' })}
                    className="h-9 px-2 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
                  />
                </label>
                <input
                  type="text"
                  value={posCheckoutDraft.debtNote}
                  onChange={(e) => updatePosCheckoutDraft({ debtNote: e.target.value })}
                  placeholder="Qarz bo‘yicha izoh (ixtiyoriy)"
                  className="w-full h-9 px-3 rounded-lg bg-surface-container-lowest dark:bg-slate-900 text-xs"
                />
                <label className="flex items-center gap-2 text-amber-900 dark:text-amber-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={posCheckoutDraft.sendSms}
                    onChange={(e) => updatePosCheckoutDraft({ sendSms: e.target.checked })}
                  />
                  <span>Mijozga SMS yuborish</span>
                </label>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 flex items-center justify-between text-xs font-bold text-emerald-800 dark:text-emerald-200">
                <span>To‘liq qoplandi {mixChange > 0 ? '(Qaytim mavjud)' : ''}</span>
                <span className="tabular-nums">
                  {mixChange > 0
                    ? `Qaytim: ${formatSum(mixChange)} so‘m`
                    : `${formatSum(mixPaid)} so‘m`}
                </span>
              </div>
            )}
          </div>
        )}

        {/* Collapsible Items Accordion */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl border border-surface-container/70 dark:border-slate-800 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowItems((v) => !v)}
            className="w-full px-4 py-3.5 flex items-center justify-between text-xs font-bold text-on-surface dark:text-white cursor-pointer"
          >
            <span>Savatcha tarkibi ({posCart.length} xil mahsulot)</span>
            <span className="material-symbols-outlined text-[20px] text-outline">
              {showItems ? 'expand_less' : 'expand_more'}
            </span>
          </button>
          {showItems && (
            <div className="px-4 pb-3.5 pt-1 border-t border-surface-container dark:border-slate-800 space-y-2 text-xs">
              {posCart.map((it) => (
                <div key={it.productId} className="flex items-center justify-between gap-2">
                  <span className="truncate text-on-surface-variant dark:text-slate-300">
                    {it.qty}× {it.name}
                  </span>
                  <span className="font-bold tabular-nums shrink-0">
                    {formatSum(lineAmount(it.unitPrice, it.qty))} so‘m
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Sticky Bottom CTA */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            disabled={posCart.length === 0 || submitting || (isMix && mixDebtDiff > 0 && debtorLoading)}
            onClick={() => void handleContinue()}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span>
              {submitting
                ? 'Chek yaratilmoqda...'
                : isMix
                ? mixDebtDiff > 0 && !hasDebtorForPartialMix
                  ? 'Qarzdor tanlashga o‘tish'
                  : 'Aralash to‘lovni tasdiqlash'
                : 'Davom etish'}
            </span>
            <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
