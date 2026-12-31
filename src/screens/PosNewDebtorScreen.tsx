import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { cartTotals } from '../utils/posCart';

export const PosNewDebtorScreen: React.FC = () => {
  const {
    posCart,
    posDiscount,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    navigate,
    showToast,
  } = useApp();

  const [fullName, setFullName] = useState(posCheckoutDraft.newDebtor?.fullName || '');
  const [phone, setPhone] = useState(posCheckoutDraft.newDebtor?.phone || '+998 ');
  const [creditLimitStr, setCreditLimitStr] = useState(
    posCheckoutDraft.newDebtor?.creditLimit ? String(posCheckoutDraft.newDebtor.creditLimit) : ''
  );
  const [address, setAddress] = useState(posCheckoutDraft.newDebtor?.address || '');
  const [note, setNote] = useState(posCheckoutDraft.newDebtor?.note || '');

  const { total: finalTotal } = cartTotals(posCart, posDiscount);

  const isMixFlow = posCheckoutDraft.paymentChannel === 'mix';
  const paidAlready = isMixFlow
    ? (posCheckoutDraft.mixCashAmount || 0) + (posCheckoutDraft.mixCardAmount || 0)
    : posCheckoutDraft.initialPaid;
  const newDebt = Math.max(0, finalTotal - Math.min(finalTotal, paidAlready));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2 || phone.replace(/\D/g, '').length < 9) {
      showToast('Ism-familiya va telefon raqamni to‘liq kiriting', 'warning');
      return;
    }
    const parsedLimit = Number(creditLimitStr.replace(/\D/g, '') || 0);
    updatePosCheckoutDraft({
      paymentChannel: isMixFlow ? 'mix' : 'nasiya',
      debtorId: null,
      debtorStoreId: null,
      newDebtor: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        creditLimit: parsedLimit > 0 ? parsedLimit : null,
        address: address.trim() || undefined,
        note: note.trim() || undefined,
      },
    });
    navigate(isMixFlow ? 'pos-checkout' : 'pos-nasiya-confirm');
  };

  return (
    <AppShell mode="stack" title="Yangi qarzdor yaratish">
      <form onSubmit={handleSave} className="max-w-xl mx-auto flex flex-col gap-4 pb-28">
        {/* Associated Sale Context Card */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-amber-800 dark:text-amber-300 uppercase">
              Biriktirilayotgan nasiya qarzi
            </div>
            <div className="text-lg font-extrabold text-amber-900 dark:text-amber-200 tabular-nums">
              {formatSum(newDebt)} so‘m
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-white/80 dark:bg-slate-900/70 text-xs font-bold text-amber-900 dark:text-amber-200">
            {posCheckoutDraft.dueIsoDate
              ? `${formatDateShort(posCheckoutDraft.dueIsoDate)} gacha`
              : 'Muddatsiz'}
          </span>
        </div>

        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              To‘liq ism-familiya *
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Masalan: Jasurbek Alimov"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Telefon raqami *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998901234567"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Kredit limiti (ixtiyoriy, so‘m)
            </label>
            <input
              type="text"
              inputMode="numeric"
              value={creditLimitStr}
              onChange={(e) => setCreditLimitStr(e.target.value.replace(/\D/g, ''))}
              placeholder="Masalan: 1500000"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Manzil (ixtiyoriy, izohga saqlanadi)
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Toshkent sh., Yunusobod tumani"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Izoh (ixtiyoriy)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Doimiy mijoz yoki qo‘shimcha eslatma..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>
        </div>

        {/* Sticky Submit */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
          <div className="max-w-xl mx-auto">
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <span>
                {isMixFlow
                  ? 'Saqlash va To‘lovga qaytish'
                  : 'Saqlash va tasdiqlashga o‘tish'}
              </span>
              <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
