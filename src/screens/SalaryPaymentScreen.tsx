import React, { useEffect, useMemo, useRef, useState } from 'react';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { generateIdempotencyKey, getReadableErrorMessage } from '../services/apiClient';
import { staffApi } from '../services/staffApi';
import { pickById, salaryAmountError } from '../utils/safeSelection';

const MAX_RECEIPT_MB = 10;

type PaymentMethodType = 'Naqd' | 'Karta' | 'Hisob raqam';

export const SalaryPaymentScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    payrollRecords,
    payrollLoading,
    selectedPayrollId,
    recordSalaryPayment,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const candidateRecords = useMemo(
    () =>
      payrollRecords.filter(
        (r) => r.storeId === store.id && r.status !== 'paid' && !r.isNewHire
      ),
    [payrollRecords, store.id]
  );

  // Xodim va davr faqat aniq tanlangan yozuvdan olinadi, boshqasi bilan almashtirilmaydi.
  const found = pickById(payrollRecords, selectedPayrollId);
  const record = found && found.storeId === store?.id ? found : null;

  const remaining = record
    ? record.remainingAmount ?? Math.max(0, record.baseSalary - record.paidAmount)
    : 0;

  const [amountInput, setAmountInput] = useState<string>(remaining > 0 ? String(remaining) : '');
  const [method, setMethod] = useState<PaymentMethodType>('Naqd');
  const [voucherNumber, setVoucherNumber] = useState<string>('');
  const [note, setNote] = useState<string>(
    record ? `${record.periodLabel} oylik ish haqi to‘lovi` : 'Oylik ish haqi to‘lovi'
  );
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  // Yuklangan fayl qayta urinishda yana yuklanmaydi.
  const uploaded = useRef<{ file: File; url: string } | null>(null);
  const attempt = useRef<{ body: string; key: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!record) return;
    const rem = record.remainingAmount ?? Math.max(0, record.baseSalary - record.paidAmount);
    setAmountInput(rem > 0 ? String(rem) : '');
    setNote(`${record.periodLabel} oylik ish haqi to‘lovi`);
    setVoucherNumber('');
    setReceiptFile(null);
  }, [record?.id]);

  if (!record || !store) {
    return (
      <AppShell mode="stack" title="Ish Haqini To‘lash" subtitle={store?.name}>
        <EmptyStateCard
          icon="account_balance_wallet"
          title={payrollLoading ? 'Yuklanmoqda...' : 'To‘lov uchun yozuv topilmadi'}
          description={
            payrollLoading ? undefined : 'Xodim va oyni ish haqi jadvalidan qayta tanlang.'
          }
          actionLabel="Ish haqi jadvali"
          onAction={() => navigate('payroll', { storeId: store?.id })}
        />
      </AppShell>
    );
  }

  const numericAmount = Number(amountInput.replace(/\D/g, '')) || 0;
  const amountError = salaryAmountError(numericAmount, remaining);
  const initials = (record.staffName || 'X')
    .split(' ')
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleReceiptPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      showToast('Rasm yoki PDF fayl tanlang', 'error');
      return;
    }
    if (file.size > MAX_RECEIPT_MB * 1024 * 1024) {
      showToast(`Fayl ${MAX_RECEIPT_MB} MB dan katta bo‘lmasin`, 'error');
      return;
    }
    setReceiptFile(file);
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amountError) {
      showToast(amountError, 'error');
      return;
    }
    const serverMethod: 'cash' | 'card' | 'bank_transfer' =
      method === 'Karta' ? 'card' : method === 'Hisob raqam' ? 'bank_transfer' : 'cash';
    setSubmitting(true);
    try {
      let receiptUrl: string | undefined;
      if (receiptFile) {
        if (uploaded.current?.file !== receiptFile) {
          try {
            const { url } = await staffApi.uploadPayrollReceipt(store.id, receiptFile);
            uploaded.current = { file: receiptFile, url };
          } catch (err) {
            // To‘lov kvitansiyasiz yozilib ketmasin: foydalanuvchi faylni almashtiradi yoki olib tashlaydi.
            showToast(
              `To‘lov yozilmadi. ${getReadableErrorMessage(err, 'Kvitansiyani yuklab bo‘lmadi')}`,
              'error'
            );
            return;
          }
        }
        receiptUrl = uploaded.current!.url;
      }
      const payment = {
        staffId: Number(record.staffId),
        amount: numericAmount,
        method: serverMethod,
        period: record.periodKey,
        note: note.trim() || `${record.periodLabel} oylik ish haqi to‘lovi`,
        voucherNumber: voucherNumber.trim() || undefined,
        receiptUrl,
      };
      const body = JSON.stringify(payment);
      if (attempt.current?.body !== body) {
        attempt.current = { body, key: generateIdempotencyKey() };
      }
      const ok = await recordSalaryPayment({ ...payment, idempotencyKey: attempt.current.key });
      if (ok) {
        goBack();
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Ish Haqini To‘lash"
      headerBadge={
        <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-semibold">
          {record.periodLabel}
        </span>
      }
    >
      <form onSubmit={handleConfirm} className="flex flex-col gap-4 pb-24 max-w-3xl mx-auto">
        {/* Select Employee Switcher if multiple unpaid */}
        {candidateRecords.length > 1 && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {candidateRecords.map((cand) => {
              const active = cand.id === record.id;
              return (
                <button
                  key={cand.id}
                  type="button"
                  onClick={() => navigate('salary-payment', { payrollId: cand.id })}
                  className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                  }`}
                >
                  {cand.staffName}
                </button>
              );
            })}
          </div>
        )}

        {/* Employee Payroll Summary Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-2xl bg-secondary-container text-primary font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-bold text-on-surface dark:text-white truncate">
                  {record.staffName}
                </h2>
                <p className="text-xs text-outline dark:text-slate-400">
                  {record.staffRoleLabel} · {record.employeeCode}
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-semibold text-outline">
              {store.name}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 bg-surface-container-low/75 dark:bg-slate-800/60 rounded-xl p-3">
            <div>
              <div className="text-[11px] text-outline dark:text-slate-400">Oylik maosh</div>
              <div className="text-xs sm:text-sm font-bold text-on-surface dark:text-white mt-0.5 tabular-nums">
                {formatSum(record.baseSalary)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-outline dark:text-slate-400">To‘langan / Avans</div>
              <div className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-0.5 tabular-nums">
                {formatSum(record.paidAmount)}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-outline dark:text-slate-400">Qolgan qoldiq</div>
              <div className="text-xs sm:text-sm font-extrabold text-amber-700 dark:text-amber-400 mt-0.5 tabular-nums">
                {formatSum(remaining)}
              </div>
            </div>
          </div>
        </section>

        {/* Payment Amount Input Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              To‘lanayotgan summa (so‘m)
            </label>
            {numericAmount > 0 && remaining > 0 && (
              <span className="text-[11px] font-semibold text-primary">
                {numericAmount > remaining ? 'Qoldiqdan katta' : numericAmount === remaining ? 'To‘liq yopiladi' : 'Qisman to‘lov (avans)'}
              </span>
            )}
          </div>

          <div className="relative">
            <input
              type="text"
              inputMode="numeric"
              value={numericAmount > 0 ? formatSum(numericAmount) : ''}
              onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ''))}
              placeholder="0"
              className="w-full h-14 px-4 pr-16 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-on-surface dark:text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-bold text-outline">
              so‘m
            </span>
          </div>

          {amountError && (numericAmount > 0 || remaining <= 0) && (
            <p role="alert" className="text-xs font-semibold text-error">
              {amountError}
            </p>
          )}

          {/* Quick Amount Chips */}
          <div className="flex flex-wrap gap-2">
            {remaining > 0 && (
              <button
                type="button"
                onClick={() => setAmountInput(String(remaining))}
                className="px-3 py-1.5 rounded-full bg-secondary-container text-on-secondary-container text-xs font-bold cursor-pointer"
              >
                Qoldiqni to‘liq ({formatSum(remaining)})
              </button>
            )}
            {[1000000, 500000].filter((preset) => preset < remaining).map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmountInput(String(preset))}
                className="px-3 py-1.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-xs font-semibold hover:bg-surface-container cursor-pointer"
              >
                {formatSum(preset)} so‘m
              </button>
            ))}
          </div>
        </section>

        {/* Payment Method & Voucher Details */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 sm:p-5 border border-surface-container/70 dark:border-slate-800 space-y-4">
          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-outline dark:text-slate-400">
              To‘lov usuli
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'Naqd', icon: 'payments', label: 'Naqd pul' },
                  { id: 'Karta', icon: 'credit_card', label: 'Karta (Humo/Uzcard)' },
                  { id: 'Hisob raqam', icon: 'account_balance', label: 'Bank o‘tkazma' },
                ] as { id: PaymentMethodType; icon: string; label: string }[]
              ).map((m) => {
                const active = method === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMethod(m.id)}
                    className={`p-3 rounded-xl border text-left flex flex-col gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-secondary-container/70 border-primary text-primary'
                        : 'bg-surface-container-low/60 dark:bg-slate-800/60 border-transparent text-on-surface-variant dark:text-slate-300'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[20px]">{m.icon}</span>
                    <span className="text-xs font-bold leading-tight">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-outline mb-1">To‘lov sanasi</p>
              <p className="text-sm text-on-surface dark:text-white">
                To‘lov tasdiqlanganda avtomatik qayd etiladi.
              </p>
            </div>
            <div>
              <label className="text-xs font-semibold text-outline block mb-1">
                Kassa order / vaucher raqami
              </label>
              <input
                type="text"
                maxLength={64}
                value={voucherNumber}
                onChange={(e) => setVoucherNumber(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-mono font-bold text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label htmlFor="salary-payment-note" className="text-xs font-semibold text-outline block mb-1">
              To‘lov sababi
            </label>
            <textarea
              id="salary-payment-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Fevral oyi asosiy qism to‘lovi..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          {/* Receipt Attachment Card */}
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[19px]">attach_file</span>
              </span>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-on-surface dark:text-white truncate">
                  {receiptFile ? receiptFile.name : 'Kvitansiya fayli biriktirilmagan'}
                </div>
                <div className="text-[11px] text-outline">
                  {receiptFile
                    ? 'To‘lov tasdiqlanganda yuklanadi'
                    : `Rasm yoki PDF, ${MAX_RECEIPT_MB} MB gacha (ixtiyoriy)`}
                </div>
              </div>
            </div>
            {receiptFile ? (
              <button
                type="button"
                disabled={submitting}
                onClick={() => setReceiptFile(null)}
                className="text-xs font-bold text-primary hover:underline shrink-0 cursor-pointer"
              >
                Olib tashlash
              </button>
            ) : (
              <label className="text-xs font-bold text-primary hover:underline shrink-0 cursor-pointer focus-within:ring-2 focus-within:ring-primary rounded">
                Biriktirish
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  aria-label="Kvitansiya faylini tanlash"
                  className="sr-only"
                  onChange={handleReceiptPick}
                />
              </label>
            )}
          </div>
        </section>

        {/* Anti-Duplicate Expense Sync Notice */}
        <section className="rounded-2xl bg-secondary-container/40 dark:bg-emerald-950/25 border border-primary/20 p-3.5 flex items-start gap-2.5 text-xs text-on-surface-variant dark:text-slate-300">
          <span className="material-symbols-outlined text-[18px] text-primary shrink-0 mt-0.5">
            sync_lock
          </span>
          <p className="leading-relaxed">
            Tasdiqlangach, summa avtomatik ravishda{' '}
            <strong className="text-on-surface dark:text-white">“Xodimlar oyligi”</strong>{' '}
            toifasida filial xarajatlariga qo‘shiladi. Bitta vaucher raqami bilan ikkinchi marta
            to‘lab bo‘lmaydi.
          </p>
        </section>

        {/* Sticky Bottom Submit */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-surface-container dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              className="w-1/3 h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={submitting || Boolean(amountError)}
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-xs font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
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
        </div>
      </form>
    </AppShell>
  );
};
