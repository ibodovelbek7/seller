import React, { useRef, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { formatSum } from '../../data/seedData';
import { generateIdempotencyKey } from '../../services/apiClient';
import { formatMonthLabelUz } from '../../utils/expenseMeta';
import { ExpenseObligationItem, PayrollObligation } from '../../utils/reportNormalizers';
import { salaryAmountError } from '../../utils/safeSelection';

type PayMethod = 'cash' | 'card' | 'bank_transfer';

const METHODS: Array<{ key: PayMethod; label: string }> = [
  { key: 'cash', label: 'Naqd pul' },
  { key: 'card', label: 'Karta' },
  { key: 'bank_transfer', label: 'Hisob raqam' },
];

interface Props {
  payroll: PayrollObligation;
  month: string;
  onPaid: () => void;
}

/** Oyning barcha oyliklari bitta kartada: jami, to‘langan, qoldiq. */
export const PayrollObligationCard: React.FC<Props> = ({ payroll, month, onPaid }) => {
  const { navigate } = useApp();
  const [open, setOpen] = useState(false);

  return (
    <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-300">
            <span className="material-symbols-outlined text-[20px]">badge</span>
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">Ish haqi</h3>
            <p className="text-xs text-outline">
              {formatMonthLabelUz(month)} · {payroll.staffCount} ta xodim
              {payroll.notConfiguredCount > 0 &&
                ` · ${payroll.notConfiguredCount} tasiga maosh kiritilmagan`}
            </p>
          </div>
        </div>
        {payroll.canPay && payroll.remaining > 0 ? (
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            To‘lash
          </button>
        ) : (
          <button
            type="button"
            onClick={() => navigate('payroll')}
            className="h-9 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
          >
            Batafsil
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2 tabular-nums">
        {[
          ['Jami', payroll.amount, 'text-on-surface dark:text-white'],
          ['To‘langan', payroll.paid, 'text-emerald-700 dark:text-emerald-400'],
          ['Qoldiq', payroll.remaining, 'text-amber-700 dark:text-amber-400'],
        ].map(([label, value, tone]) => (
          <div key={label} className="rounded-xl bg-surface-container-low dark:bg-slate-800 p-2.5">
            <div className="text-[11px] text-outline">{label}</div>
            <div className={`text-sm font-extrabold ${tone}`}>{formatSum(value as number)} so‘m</div>
          </div>
        ))}
      </div>
      {open && (
        <PayrollPayModal
          payroll={payroll}
          month={month}
          onClose={() => setOpen(false)}
          onPaid={() => {
            setOpen(false);
            onPaid();
          }}
        />
      )}
    </section>
  );
};

const PayrollPayModal: React.FC<Props & { onClose: () => void }> = ({
  payroll,
  month,
  onClose,
  onPaid,
}) => {
  const { recordSalaryPayment } = useApp();
  const [chosen, setChosen] = useState<ExpenseObligationItem | null>(null);
  const [amountInput, setAmountInput] = useState('');
  const [method, setMethod] = useState<PayMethod>('cash');
  const [paying, setPaying] = useState(false);
  // Javob kelmay qayta bosilsa ham bitta to‘lov yozilsin; ma’lumot o‘zgarsa yangi kalit.
  const attempt = useRef({ body: '', key: '' });

  const amount = Number(amountInput) || 0;
  const error = chosen ? salaryAmountError(amount, chosen.remainingAmount) : null;

  const choose = (staff: ExpenseObligationItem) => {
    setChosen(staff);
    setAmountInput(String(staff.remainingAmount));
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chosen?.staffId || error) return;
    const body = `${chosen.staffId}:${amount}:${method}:${month}`;
    if (attempt.current.body !== body) attempt.current = { body, key: generateIdempotencyKey() };
    setPaying(true);
    try {
      const ok = await recordSalaryPayment({
        staffId: chosen.staffId,
        staffName: chosen.title,
        amount,
        method,
        period: month,
        note: `${formatMonthLabelUz(month)} oylik ish haqi to‘lovi`,
        idempotencyKey: attempt.current.key,
      });
      if (ok) onPaid();
    } finally {
      setPaying(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4">
      <form
        onSubmit={pay}
        role="dialog"
        aria-modal="true"
        className="w-full max-w-md max-h-[88vh] overflow-y-auto bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 border border-surface-container/60 dark:border-slate-800"
      >
        <div className="flex items-center justify-between">
          <div className="min-w-0 pr-2">
            <span className="text-[11px] font-bold text-primary uppercase tracking-wide">
              Ish haqi · {formatMonthLabelUz(month)}
            </span>
            <h3 className="text-base font-bold truncate mt-0.5">
              {chosen ? chosen.title : 'Xodimni tanlang'}
            </h3>
          </div>
          <button
            type="button"
            aria-label="Yopish"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">close</span>
          </button>
        </div>

        {!chosen ? (
          <div className="space-y-2">
            {payroll.staff.map((staff) => {
              const payable = staff.remainingAmount > 0;
              return (
                <button
                  key={staff.key}
                  type="button"
                  disabled={!payable}
                  onClick={() => choose(staff)}
                  className="w-full text-left p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between gap-3 cursor-pointer disabled:opacity-60 disabled:cursor-default"
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-bold truncate">{staff.title}</span>
                    <span className="block text-[11px] text-outline tabular-nums">
                      Jami {formatSum(staff.amount)} · To‘langan {formatSum(staff.paidAmount)}
                    </span>
                  </span>
                  <span className="text-xs font-bold text-right shrink-0 tabular-nums">
                    {payable ? `${formatSum(staff.remainingAmount)} so‘m` : staff.statusLabel}
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <>
            <div>
              <label htmlFor="payroll-pay-amount" className="text-xs font-semibold text-outline block mb-1">
                Summa (so‘m), qoldiq {formatSum(chosen.remainingAmount)}
              </label>
              <input
                id="payroll-pay-amount"
                type="text"
                inputMode="decimal"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value.replace(/[^\d.]/g, ''))}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-base font-bold tabular-nums outline-none focus:ring-2 focus:ring-primary/40"
              />
              {error && (
                <p role="alert" className="mt-1.5 text-xs font-semibold text-error">
                  {error}
                </p>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {METHODS.map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  aria-pressed={method === opt.key}
                  onClick={() => setMethod(opt.key)}
                  className={`h-10 rounded-xl text-xs font-semibold cursor-pointer ${
                    method === opt.key
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={paying}
                onClick={() => setChosen(null)}
                className="h-11 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Orqaga
              </button>
              <button
                type="submit"
                disabled={paying || Boolean(error)}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-60"
              >
                {paying ? 'Saqlanmoqda...' : 'To‘lash'}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
};
