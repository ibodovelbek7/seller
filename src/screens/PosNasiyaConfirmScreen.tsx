import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosDebtorProblem } from '../components/PosDebtorProblem';
import { PosStepBar } from '../components/PosStepBar';
import { useApp } from '../context/AppContext';
import { useSelectedDebtor } from '../hooks/useSelectedDebtor';
import { formatDateShort, formatSum } from '../data/seedData';
import { cartTotals } from '../utils/posCart';

export const PosNasiyaConfirmScreen: React.FC = () => {
  const {
    selectedStoreId,
    staffMembers,
    ownerProfile,
    posCart,
    posDiscount,
    posCurrentShift,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    completePosCheckoutSale,
    navigate,
  } = useApp();

  const [submitting, setSubmitting] = useState(false);

  const { total: finalTotal } = cartTotals(posCart, posDiscount);

  const initialPaid = Math.min(finalTotal, Math.max(0, posCheckoutDraft.initialPaid));
  const newDebtAmount = Math.max(0, finalTotal - initialPaid);

  const { debtor, loading: debtorLoading, error: debtorError, reload } = useSelectedDebtor();
  const customerName = posCheckoutDraft.newDebtor?.fullName ?? debtor?.full_name;
  const customerPhone = posCheckoutDraft.newDebtor?.phone ?? debtor?.phone;
  const previousDebt = Number(debtor?.total_debt ?? 0);
  const projectedTotalDebt = previousDebt + newDebtAmount;

  const activeCashier =
    posCurrentShift?.cashier_name ||
    staffMembers.find((st) => st.storeId === selectedStoreId && st.onShift)?.fullName ||
    ownerProfile.shortName;

  const handleConfirm = async () => {
    if (!customerName) return;
    updatePosCheckoutDraft({ paymentChannel: 'nasiya' });
    setSubmitting(true);
    const receipt = await completePosCheckoutSale({ debtorName: customerName });
    setSubmitting(false);
    if (receipt) {
      navigate('pos-receipt', { posTransactionId: receipt.id });
    }
  };

  return (
    <AppShell mode="stack" title="Nasiya savdosini tasdiqlash" useCloseIcon>
      <div className="max-w-xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={3} shiftOpen={Boolean(posCurrentShift?.is_open)} />

        {/* Step & Inventory Notice */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3">
          <span className="material-symbols-outlined text-[22px] text-amber-700 dark:text-amber-300 shrink-0 mt-0.5">
            info
          </span>
          <div className="text-xs text-amber-900 dark:text-amber-200 space-y-1">
            <div className="font-bold">2 / 2-qadam · Yakuniy tasdiqlash</div>
            <p className="opacity-90">
              Tasdiqlangach, POS cheki orqali mahsulotlar ombordan chiqariladi va mijoz hisobiga rasmiy qarz hujjati avtomatik ochiladi.
            </p>
          </div>
        </div>

        {/* Customer Summary */}
        {!customerName &&
          (debtorLoading || debtorError ? (
            <PosDebtorProblem loading={debtorLoading} error={debtorError} reload={reload} />
          ) : (
            <button
              type="button"
              onClick={() => navigate('pos-debtor-search')}
              className="p-4 rounded-2xl border border-dashed border-error text-error text-xs font-bold cursor-pointer"
            >
              Mijoz tanlanmagan. Tanlash uchun bosing
            </button>
          ))}
        {customerName && <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-full bg-secondary-container text-primary flex items-center justify-center font-extrabold text-sm shrink-0">
              {customerName.slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                {customerName}
              </div>
              <div className="text-xs text-outline">{customerPhone || '—'}</div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold shrink-0">
            {posCheckoutDraft.newDebtor ? 'Yangi mijoz' : 'Mavjud mijoz'}
          </span>
        </div>}

        {/* Complete Financial Math */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/70 dark:border-slate-800 space-y-2.5 text-xs">
          <div className="flex justify-between">
            <span className="text-outline">Savdo jami summasi</span>
            <span className="font-bold tabular-nums">{formatSum(finalTotal)} so‘m</span>
          </div>
          <div className="flex justify-between text-emerald-700 dark:text-emerald-400">
            <span>Hozir to‘langan ({posCheckoutDraft.initialPayMethod})</span>
            <span className="font-bold tabular-nums">-{formatSum(initialPaid)} so‘m</span>
          </div>
          <div className="h-px bg-surface-container dark:bg-slate-800 my-1" />
          <div className="flex justify-between text-sm font-bold">
            <span>Yangi rasmiylashtiriladigan qarz</span>
            <span className="text-amber-700 dark:text-amber-400 tabular-nums">
              +{formatSum(newDebtAmount)} so‘m
            </span>
          </div>
          <div className="flex justify-between text-outline">
            <span>Avvalgi qarz qoldig‘i</span>
            <span className="tabular-nums">{formatSum(previousDebt)} so‘m</span>
          </div>
          <div className="h-px bg-surface-container dark:bg-slate-800 my-1" />
          <div className="flex justify-between text-base font-extrabold text-on-surface dark:text-white">
            <span>Mijozning jami qarzi</span>
            <span className="text-primary dark:text-emerald-400 tabular-nums">
              {formatSum(projectedTotalDebt)} so‘m
            </span>
          </div>
        </div>

        {/* Metadata & SMS Toggle */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3 text-xs">
          <div className="flex justify-between">
            <span className="text-outline">To‘lov muddati</span>
            <span className="font-bold">
              {posCheckoutDraft.dueIsoDate ? formatDateShort(posCheckoutDraft.dueIsoDate) : 'Belgilanmagan'}
            </span>
          </div>
          {posCheckoutDraft.debtNote.trim() && (
            <div className="flex justify-between gap-3">
              <span className="text-outline">Izoh</span>
              <span className="font-bold text-right">{posCheckoutDraft.debtNote.trim()}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-outline">Mas’ul kassir</span>
            <span className="font-bold">{activeCashier}</span>
          </div>

          <div className="pt-2 border-t border-surface-container dark:border-slate-800 flex items-center justify-between gap-3">
            <div>
              <div className="font-bold text-on-surface dark:text-white">
                Mijozga SMS-chek yuborish
              </div>
              <div className="text-[11px] text-outline">
                Qarz summasi va qaytarish sanasi bilan SMS xabar
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={posCheckoutDraft.sendSms}
              onClick={() => updatePosCheckoutDraft({ sendSms: !posCheckoutDraft.sendSms })}
              className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
                posCheckoutDraft.sendSms
                  ? 'bg-primary'
                  : 'bg-surface-container-highest dark:bg-slate-700'
              }`}
            >
              <div
                className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                  posCheckoutDraft.sendSms ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            disabled={posCart.length === 0 || submitting || !customerName}
            onClick={() => void handleConfirm()}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">verified</span>
            <span>{submitting ? 'Tasdiqlanmoqda...' : 'Nasiya savdosini tasdiqlash'}</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
