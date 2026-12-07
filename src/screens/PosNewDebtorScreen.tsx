import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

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
  const [secondaryPhone, setSecondaryPhone] = useState(
    posCheckoutDraft.newDebtor?.secondaryPhone || ''
  );
  const [address, setAddress] = useState(posCheckoutDraft.newDebtor?.address || '');
  const [note, setNote] = useState(posCheckoutDraft.newDebtor?.note || '');

  const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
  const finalTotal = Math.max(0, subtotal - effectiveDiscount);
  const newDebt = Math.max(0, finalTotal - Math.min(finalTotal, posCheckoutDraft.initialPaid));

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3 || phone.replace(/\D/g, '').length < 9) {
      showToast('Ism-familiya va telefon raqamni to‘liq kiriting', 'warning');
      return;
    }
    updatePosCheckoutDraft({
      paymentChannel: 'nasiya',
      debtorId: null,
      newDebtor: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        secondaryPhone: secondaryPhone.trim() || undefined,
        address: address.trim() || undefined,
        note: note.trim() || undefined,
      },
    });
    navigate('pos-nasiya-confirm');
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
            {posCheckoutDraft.dueDateLabel}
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
              Asosiy telefon raqami *
            </label>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+998 90 123 45 67"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Qo‘shimcha telefon (ixtiyoriy)
            </label>
            <input
              type="tel"
              value={secondaryPhone}
              onChange={(e) => setSecondaryPhone(e.target.value)}
              placeholder="+998 91 ..."
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-on-surface dark:text-white">
              Manzil (ixtiyoriy)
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
              <span>Saqlash va tasdiqlashga o‘tish</span>
              <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
