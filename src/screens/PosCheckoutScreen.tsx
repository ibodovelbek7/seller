import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { PosCheckoutDraft } from '../types';

export const PosCheckoutScreen: React.FC = () => {
  const {
    posCart,
    posDiscount,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    navigate,
  } = useApp();

  const [showItems, setShowItems] = useState(false);

  const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
  const finalTotal = Math.max(0, subtotal - effectiveDiscount);
  const totalQty = posCart.reduce((acc, item) => acc + item.qty, 0);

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
      subtitle: 'Universal QR kod orqali tezkor o‘tkazma',
      icon: 'qr_code_2',
      toneClass: 'bg-purple-50 dark:bg-purple-950/50 text-purple-700 dark:text-purple-400',
    },
    {
      id: 'nasiya',
      title: 'Nasiya (Qarzga savdo)',
      subtitle: 'Mijoz nomiga qarz hujjati va muddat biriktirish',
      icon: 'receipt_long',
      toneClass: 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400',
    },
  ];

  const handleContinue = () => {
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
    } else {
      navigate('pos-nasiya-setup');
    }
  };

  return (
    <AppShell mode="stack" title="To‘lov turini tanlang">
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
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
              {totalQty} dona mahsulot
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
                onClick={() => updatePosCheckoutDraft({ paymentChannel: opt.id })}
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
                    {formatSum(it.qty * it.unitPrice)} so‘m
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
            disabled={posCart.length === 0}
            onClick={handleContinue}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span>Davom etish</span>
            <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
