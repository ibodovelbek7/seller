import React, { useEffect, useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { StaffMember } from '../../types';
import { salaryAmountError } from '../../utils/safeSelection';
import { formatMonthLabelUz, stepMonthKey } from '../../utils/staffHelpers';

interface StaffPaymentPanelProps {
  member: StaffMember;
  onPaid?: () => void;
}

type PayMethod = 'cash' | 'card' | 'bank_transfer';

export const StaffPaymentPanel: React.FC<StaffPaymentPanelProps> = ({ member, onPaid }) => {
  const {
    payrollMonth,
    setPayrollMonth,
    payrollRecords,
    payrollLoading,
    recordSalaryPayment,
    navigate,
    showToast,
  } = useApp();

  const record = useMemo(
    () => payrollRecords.find((r) => r.staffId === member.id),
    [payrollRecords, member.id]
  );

  const accrued = record?.baseSalary ?? member.monthlySalary ?? 0;
  const paid = record?.paidAmount ?? 0;
  const remaining = record?.remainingAmount ?? Math.max(0, accrued - paid);
  const periodLabel = formatMonthLabelUz(payrollMonth);

  const [amountInput, setAmountInput] = useState<string>(remaining > 0 ? String(remaining) : '');
  const [method, setMethod] = useState<PayMethod>('cash');
  const [note, setNote] = useState<string>(`${periodLabel} oylik ish haqi to‘lovi`);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setAmountInput(remaining > 0 ? String(remaining) : '');
    setNote(`${formatMonthLabelUz(payrollMonth)} oylik ish haqi to‘lovi`);
  }, [member.id, payrollMonth, remaining, accrued]);

  const numericAmount = Number(amountInput.replace(/\D/g, '')) || 0;
  // Jadval yuklanmagan bo‘lsa qoldiq taxmin, unga qarab to‘lanmaydi.
  const amountError = record ? salaryAmountError(numericAmount, remaining) : 'Bu oy jadvali yuklanmagan';
  const paidPct = accrued > 0 ? Math.min(100, Math.round((paid / accrued) * 100)) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amountError) {
      showToast(amountError, 'error');
      return;
    }
    const staffIdNum = Number(member.id);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) {
      showToast('Xodim identifikatori noto‘g‘ri', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const ok = await recordSalaryPayment({
        staffId: staffIdNum,
        amount: numericAmount,
        method,
        period: payrollMonth,
        note: note.trim() || `${periodLabel} oylik ish haqi to‘lovi`,
      });
      if (ok) {
        onPaid?.();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Month Switcher + Live Balance Summary */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h4 className="text-sm font-bold text-on-surface dark:text-white">
            Ish haqi to‘lovi ({periodLabel})
          </h4>
          <p className="text-xs text-outline dark:text-slate-400 mt-0.5">
            Tasdiqlangan to‘lov avtomatik ravishda filial xarajatlariga yoziladi.
          </p>
          <button
            type="button"
            onClick={() => navigate('salary-payment-history', { storeId: member.storeId, staffId: member.id })}
            className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]" aria-hidden="true">history</span>
            To‘lovlar tarixi
          </button>
        </div>

        <div className="inline-flex items-center gap-1 rounded-lg border border-surface-container dark:border-slate-700 bg-surface-container-low dark:bg-slate-800 p-1">
          <button
            type="button"
            aria-label="Oldingi oy"
            onClick={() => setPayrollMonth(stepMonthKey(payrollMonth, -1))}
            className="w-7 h-7 rounded-md hover:bg-surface-container-lowest dark:hover:bg-slate-700 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_left</span>
          </button>
          <span className="px-2 text-xs font-bold text-on-surface dark:text-white tabular-nums whitespace-nowrap">
            {periodLabel}
          </span>
          <button
            type="button"
            aria-label="Keyingi oy"
            onClick={() => setPayrollMonth(stepMonthKey(payrollMonth, 1))}
            className="w-7 h-7 rounded-md hover:bg-surface-container-lowest dark:hover:bg-slate-700 flex items-center justify-center text-on-surface dark:text-white cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">chevron_right</span>
          </button>
        </div>
      </div>

      {/* 3-Column Balance Summary */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-3">
          <div className="text-[11px] text-outline dark:text-slate-400">Hisoblangan</div>
          <div className="text-sm sm:text-base font-bold text-on-surface dark:text-white tabular-nums mt-0.5">
            {payrollLoading && !record ? '—' : `${formatSum(accrued)} so‘m`}
          </div>
          {record && (
            <div className="text-[11px] text-outline dark:text-slate-400 mt-0.5 tabular-nums">
              Fiks {formatSum(record.fixedPart)} · Bonus{record.bonusMonth ? ` (${record.bonusMonth} savdosidan)` : ''} {formatSum(record.bonusPart)}
            </div>
          )}
        </div>

        <div className="rounded-xl bg-emerald-50/80 dark:bg-emerald-950/30 p-3">
          <div className="text-[11px] text-emerald-800 dark:text-emerald-300">To‘langan</div>
          <div className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-300 tabular-nums mt-0.5">
            {formatSum(paid)} so‘m
          </div>
          <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400/80 mt-0.5 tabular-nums">
            {paidPct}% bajarildi
          </div>
        </div>

        <div className="rounded-xl bg-amber-50/80 dark:bg-amber-950/30 p-3">
          <div className="text-[11px] text-amber-800 dark:text-amber-300">Qolgan qarz</div>
          <div className="text-sm sm:text-base font-bold text-amber-800 dark:text-amber-300 tabular-nums mt-0.5">
            {formatSum(remaining)} so‘m
          </div>
          <div className="text-[11px] text-amber-800/80 dark:text-amber-400/80 mt-0.5">
            {remaining <= 0 && accrued > 0 ? 'To‘liq yopilgan' : 'To‘lov kutilmoqda'}
          </div>
        </div>
      </div>

      {/* Payment Progress Line */}
      <div className="h-1.5 w-full rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${paidPct}%` }}
        />
      </div>

      {record && !record.salaryConfigured && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/60 dark:bg-amber-950/20 p-3 text-xs text-amber-900 dark:text-amber-200">
          Bu xodim uchun maosh stavkasi hali sozlanmagan. Avval “Sozlamalar” bo‘limidan maoshni kiriting, so‘ng to‘lov qiling.
        </div>
      )}

      {/* Payment Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <div className="flex items-center justify-between gap-2 mb-1">
            <label className="text-xs font-semibold text-outline dark:text-slate-400">
              To‘lov summasi (so‘m)
            </label>
            <div className="flex items-center gap-1.5">
              {remaining > 0 && (
                <>
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(remaining))}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    Qoldiq (100%)
                  </button>
                  <span className="text-outline">·</span>
                  <button
                    type="button"
                    onClick={() => setAmountInput(String(Math.round(remaining / 2)))}
                    className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
                  >
                    50%
                  </button>
                </>
              )}
              {remaining > 500000 && (
                <button
                  type="button"
                  onClick={() => setAmountInput('500000')}
                  className="text-[11px] font-semibold text-outline hover:text-primary cursor-pointer"
                >
                  500 000
                </button>
              )}
            </div>
          </div>
          <input
            type="text"
            inputMode="numeric"
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
            placeholder="Summani kiriting"
            className="w-full h-11 px-3.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-base font-bold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
          {amountError && !payrollLoading && (numericAmount > 0 || remaining <= 0) && (
            <p role="alert" className="mt-1.5 text-xs font-semibold text-error">{amountError}</p>
          )}
        </div>

        {/* Payment Method */}
        <div>
          <label className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1.5">
            To‘lov usuli
          </label>
          <div className="grid grid-cols-3 gap-2">
            {(
              [
                { key: 'cash', label: 'Naqd pul', icon: 'payments' },
                { key: 'card', label: 'Karta', icon: 'credit_card' },
                { key: 'bank_transfer', label: 'Hisob raqam', icon: 'account_balance' },
              ] as const
            ).map((opt) => {
              const active = method === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setMethod(opt.key)}
                  className={`h-10 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary border-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 border-surface-container dark:border-slate-700 text-on-surface dark:text-slate-200 hover:border-primary/40'
                  }`}
                >
                  <span className="material-symbols-outlined text-[17px]">{opt.icon}</span>
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="staff-payment-note" className="text-xs font-semibold text-outline dark:text-slate-400 block mb-1">
            To‘lov sababi
          </label>
          <input
            id="staff-payment-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Masalan: Oylik avans yoki yakuniy hisob-kitob"
            className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/40"
          />
        </div>

        <div className="flex items-center justify-end pt-1">
          <button
            type="submit"
            disabled={submitting || Boolean(amountError)}
            className="h-10 px-5 rounded-lg bg-primary hover:bg-primary-container disabled:opacity-50 text-on-primary text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">
              {submitting ? 'progress_activity' : 'check_circle'}
            </span>
            <span>
              {submitting
                ? 'Yuborilmoqda...'
                : `To‘lovni tasdiqlash (${formatSum(numericAmount)} so‘m)`}
            </span>
          </button>
        </div>
      </form>
    </div>
  );
};
