import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosPaymentQrPanel } from '../components/PosPaymentQrPanel';
import { PosStepBar } from '../components/PosStepBar';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { cartTotals } from '../utils/posCart';

export const PosCardPaymentScreen: React.FC = () => {
  const {
    posCart,
    posDiscount,
    posCurrentShift,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    completePosCheckoutSale,
    navigate,
    showToast,
  } = useApp();

  const tab = posCheckoutDraft.cardSubTab || 'pos';
  const [qrReady, setQrReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { total: finalTotal } = cartTotals(posCart, posDiscount);

  const handleConfirm = async () => {
    updatePosCheckoutDraft({
      paymentChannel: tab === 'pos' ? 'card' : 'online',
    });
    setSubmitting(true);
    const receipt = await completePosCheckoutSale();
    setSubmitting(false);
    if (receipt) {
      navigate('pos-receipt', { posTransactionId: receipt.id });
    }
  };

  return (
    <AppShell mode="stack" title="Karta va Onlayn to‘lov">
      <div className="max-w-xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={3} shiftOpen={Boolean(posCurrentShift?.is_open)} />

        {/* Segmented Switcher */}
        <div className="bg-surface-container-high dark:bg-slate-800 p-1 rounded-2xl grid grid-cols-2">
          <button
            type="button"
            onClick={() =>
              updatePosCheckoutDraft({ paymentChannel: 'card', cardSubTab: 'pos' })
            }
            className={`h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'pos'
                ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                : 'text-on-surface-variant'
            }`}
          >
            Bank kartasi (POS)
          </button>
          <button
            type="button"
            onClick={() =>
              updatePosCheckoutDraft({ paymentChannel: 'online', cardSubTab: 'qr' })
            }
            className={`h-10 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              tab === 'qr'
                ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                : 'text-on-surface-variant'
            }`}
          >
            Onlayn (Click / Payme QR)
          </button>
        </div>

        {/* Amount Hero */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between">
          <div>
            <div className="text-xs text-outline">{tab === 'pos' ? 'Yechiladigan summa' : 'To‘lanadigan summa'}</div>
            <div className="text-2xl font-extrabold text-primary dark:text-emerald-400 tabular-nums">
              {formatSum(finalTotal)} so‘m
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
            {tab === 'pos' ? 'Bank terminali' : 'Do‘kon QR kodi'}
          </span>
        </div>

        {tab === 'pos' ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[26px]">contactless</span>
              </div>
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  Summani bank terminalida kiriting
                </div>
                <div className="text-xs text-outline">
                  Terminal kassaga ulanmagan, natijani kassir o‘zi tasdiqlaydi
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-on-surface dark:text-slate-200">
                <span className="material-symbols-outlined text-[16px] text-primary">
                  check_circle
                </span>
                <span>Terminalda “Muvaffaqiyatli” cheki chiqqanini tekshiring</span>
              </div>
              <div className="flex items-center gap-2 text-outline">
                <span className="material-symbols-outlined text-[16px]">receipt</span>
                <span>Chekda “Karta (terminal)” deb yoziladi, QR to‘lovlardan alohida hisoblanadi</span>
              </div>
            </div>
          </div>
        ) : (
          <PosPaymentQrPanel onReadyChange={setQrReady} />
        )}

        {tab === 'pos' && (
          <button
            type="button"
            onClick={() =>
              {
              showToast('Savdo saqlanmadi. Boshqa to‘lov turini tanlang', 'info');
              navigate('pos-checkout');
            }
            }
            className="h-10 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold text-error hover:bg-error-container/30 cursor-pointer"
          >
            To‘lov o‘tmadi (boshqa usul)
          </button>
        )}
      </div>

      {/* Bottom Sticky Confirm */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            disabled={posCart.length === 0 || submitting || (tab === 'qr' && !qrReady)}
            onClick={() => void handleConfirm()}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">check_circle</span>
            <span>
              {submitting
                ? 'Chek rasmiylashtirilmoqda...'
                : tab === 'qr'
                ? 'Pul tushdi, savdoni yakunlash'
                : 'Terminal to‘lovi o‘tdi, tasdiqlash'}
            </span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
