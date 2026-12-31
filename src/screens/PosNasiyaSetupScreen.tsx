import { getTashkentTodayIso } from '../utils/expenseMeta';
import React from 'react';
import { AppShell } from '../components/AppShell';
import { PosCardChannelPicker } from '../components/PosCardChannelPicker';
import { PosDebtorProblem } from '../components/PosDebtorProblem';
import { PosStepBar } from '../components/PosStepBar';
import { useApp } from '../context/AppContext';
import { useSelectedDebtor } from '../hooks/useSelectedDebtor';
import { formatSum } from '../data/seedData';
import { cartTotals } from '../utils/posCart';

export const PosNasiyaSetupScreen: React.FC = () => {
  const {
    posCart,
    posDiscount,
    posCurrentShift,
    posCheckoutDraft,
    updatePosCheckoutDraft,
    navigate,
    showToast,
  } = useApp();

  const { total: finalTotal } = cartTotals(posCart, posDiscount);

  const initialPaid = Math.min(finalTotal, Math.max(0, posCheckoutDraft.initialPaid));
  const remainingDebt = Math.max(0, finalTotal - initialPaid);

  const { debtor: selectedDebtor, loading: debtorLoading, error: debtorError, reload } = useSelectedDebtor();
  const previousDebt = Number(selectedDebtor?.total_debt ?? 0);
  const projectedTotalDebt = previousDebt + remainingDebt;
  const creditLimit = posCheckoutDraft.newDebtor
    ? posCheckoutDraft.newDebtor.creditLimit ?? null
    : selectedDebtor?.credit_limit ?? null;
  const exceedsLimit = Boolean(creditLimit && creditLimit > 0 && projectedTotalDebt > creditLimit);

  const duePresets = [
    { label: '7 kun ichida', days: 7 },
    { label: '15 kun ichida', days: 15 },
    { label: '30 kun ichida', days: 30 },
  ];

  const handleDuePreset = (label: string, days: number) => {
    const iso = getTashkentTodayIso(new Date(Date.now() + days * 86400000));
    updatePosCheckoutDraft({ dueDateLabel: label, dueIsoDate: iso });
  };

  const handleNext = () => {
    if (!posCheckoutDraft.newDebtor && !selectedDebtor) {
      showToast('Iltimos, mijozni tanlang yoki yangi qarzdor qo‘shing', 'person_search');
      return;
    }
    if (exceedsLimit) {
      showToast('Mijozning nasiya limiti yetmaydi', 'warning');
      return;
    }
    updatePosCheckoutDraft({ paymentChannel: 'nasiya' });
    navigate('pos-nasiya-confirm');
  };

  return (
    <AppShell mode="stack" title="Nasiya rasmiylashtirish">
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={3} shiftOpen={Boolean(posCurrentShift?.is_open)} />

        {/* Step Indicator */}
        <div className="bg-secondary-container/60 text-on-secondary-container rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs font-bold">
          <span>1 / 2-qadam · Mijoz va boshlang‘ich to‘lov</span>
          <span>Nasiya POS</span>
        </div>

        {/* Sale & Debt Split Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-outline">Savdo summasi</span>
            <span className="text-lg font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(finalTotal)} so‘m
            </span>
          </div>

          <div className="space-y-2 pt-2 border-t border-surface-container dark:border-slate-800">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-on-surface dark:text-white">
                Hozir to‘langan boshlang‘ich summa
              </label>
              <div className="flex items-center gap-1 bg-surface-container-low dark:bg-slate-800 p-0.5 rounded-lg">
                {(['Naqd', 'Karta'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => updatePosCheckoutDraft({ initialPayMethod: m })}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer ${
                      posCheckoutDraft.initialPayMethod === m
                        ? 'bg-primary text-on-primary'
                        : 'text-outline'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <input
              type="text"
              inputMode="numeric"
              value={initialPaid ? String(initialPaid) : ''}
              onChange={(e) => {
                const v = Number(e.target.value.replace(/\D/g, '') || 0);
                updatePosCheckoutDraft({ initialPaid: Math.min(finalTotal, v) });
              }}
              placeholder="0 so‘m (to‘liq nasiyaga qolsa bo‘sh qoldiring)"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />

            <div className="flex flex-wrap gap-2">
              {[
                { label: '0 so‘m', val: 0 },
                { label: '10 000', val: 10000 },
                { label: '20 000', val: 20000 },
                { label: '50%', val: Math.round(finalTotal * 0.5) },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() =>
                    updatePosCheckoutDraft({ initialPaid: Math.min(finalTotal, p.val) })
                  }
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                    initialPaid === Math.min(finalTotal, p.val)
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          {initialPaid > 0 && posCheckoutDraft.initialPayMethod === 'Karta' && <PosCardChannelPicker />}

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between">
            <span className="text-xs font-bold text-amber-900 dark:text-amber-200">
              Nasiyaga yoziladigan qarz
            </span>
            <span className="text-lg font-extrabold text-amber-800 dark:text-amber-300 tabular-nums">
              {formatSum(remainingDebt)} so‘m
            </span>
          </div>
        </div>

        {/* Customer Selection Card */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-on-surface dark:text-white">
              Qarzdor mijoz
            </span>
            <button
              type="button"
              onClick={() => navigate('pos-new-debtor')}
              className="text-xs font-bold text-primary hover:underline cursor-pointer"
            >
              + Yangi mijoz
            </button>
          </div>

          {posCheckoutDraft.newDebtor ? (
            <div className="p-3.5 rounded-xl bg-secondary-container/50 flex items-center justify-between gap-3">
              <div>
                <div className="text-sm font-bold text-on-surface dark:text-white">
                  {posCheckoutDraft.newDebtor.fullName}
                </div>
                <div className="text-xs text-outline">{posCheckoutDraft.newDebtor.phone}</div>
                {posCheckoutDraft.newDebtor.creditLimit ? (
                  <div className="text-[11px] font-semibold text-primary tabular-nums mt-0.5">
                    Limit: {formatSum(posCheckoutDraft.newDebtor.creditLimit)} so‘m
                  </div>
                ) : null}
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold">
                Yangi mijoz
              </span>
            </div>
          ) : selectedDebtor ? (
            <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                  {selectedDebtor.full_name}
                </div>
                <div className="text-xs text-outline">{selectedDebtor.phone || '—'}</div>
                <div className="text-[11px] font-semibold text-amber-700 dark:text-amber-400 tabular-nums mt-0.5">
                  Avvalgi qarz: {formatSum(previousDebt)} so‘m
                  {selectedDebtor.credit_limit
                    ? ` · Limit: ${formatSum(selectedDebtor.credit_limit)} so‘m`
                    : ''}
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 text-[11px] font-bold shrink-0">
                Tanlangan
              </span>
            </div>
          ) : debtorLoading || debtorError ? (
            <PosDebtorProblem loading={debtorLoading} error={debtorError} reload={reload} />
          ) : (
            <div className="p-4 rounded-xl border border-dashed border-surface-container-highest text-xs text-outline text-center">
              Mijoz tanlanmagan
            </div>
          )}

          {exceedsLimit && creditLimit && (
            <div className="p-3 rounded-xl bg-error-container/60 border border-error/30 text-error text-xs font-bold flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px]">warning</span>
              <span>
                Jami qarz ({formatSum(projectedTotalDebt)} so‘m) belgilangan limitdan (
                {formatSum(creditLimit)} so‘m) oshmoqda!
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => navigate('pos-debtor-search')}
            className="w-full h-10 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px] text-primary">
              person_search
            </span>
            <span>Boshqa mijozni tanlash / Qidirish</span>
          </button>
        </div>

        {/* Due Date Selector */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="text-xs font-bold text-on-surface dark:text-white">
            Qaytarish muddati
          </div>
          <div className="flex flex-wrap gap-2">
            {duePresets.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => handleDuePreset(p.label, p.days)}
                className={`h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                  posCheckoutDraft.dueDateLabel === p.label
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
          <input
            type="date"
            aria-label="Qaytarish sanasi"
            min={getTashkentTodayIso()}
            value={posCheckoutDraft.dueIsoDate}
            onChange={(e) =>
              updatePosCheckoutDraft({
                dueIsoDate: e.target.value,
                dueDateLabel: '',
              })
            }
            className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
          />

          <textarea
            rows={2}
            value={posCheckoutDraft.debtNote}
            onChange={(e) => updatePosCheckoutDraft({ debtNote: e.target.value })}
            placeholder="Qarz bo‘yicha izoh (ixtiyoriy)..."
            className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>
      </div>

      {/* Bottom Sticky CTA */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-2xl mx-auto">
          <button
            type="button"
            disabled={posCart.length === 0 || debtorLoading || Boolean(debtorError)}
            onClick={handleNext}
            className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <span>Nasiyani tasdiqlashga o‘tish</span>
            <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
