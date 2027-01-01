import { getTashkentTodayIso } from '../utils/expenseMeta';
import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatDateShort, formatSum } from '../data/seedData';
import { DebtorDto, debtsApi } from '../services/debtsApi';
import { getReadableErrorMessage } from '../services/apiClient';
import { DebtReason } from '../types';
import { pickById } from '../utils/safeSelection';

const REASONS: DebtReason[] = [
  'Qo‘lda kiritilgan qarz',
  'Avvalgi davr qoldig‘i',
  'Kassa orqali Nasiya savdosi',
  'Boshqa sabab',
];

function addDaysIso(days: number): string {
  const d = new Date(Date.now() + days * 86400000);
  return getTashkentTodayIso(d);
}

export const AddDebtScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    nasiyaRecords,
    selectedDebtorId,
    createManualDebt,
    navigate,
    goBack,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeDebtors = useMemo(
    () => nasiyaRecords.filter((r) => r.storeId === store.id),
    [nasiyaRecords, store.id]
  );

  // Faqat aniq tanlangan mijoz: topilmasa serverdan olinadi, boshqasi qo‘yilmaydi.
  const initialDebtor = pickById(storeDebtors, selectedDebtorId);

  const [mode, setMode] = useState<'existing' | 'new'>(
    selectedDebtorId || storeDebtors.length > 0 ? 'existing' : 'new'
  );
  const [debtorLoading, setDebtorLoading] = useState(false);
  const [debtorError, setDebtorError] = useState<string | null>(null);
  const [pickedDebtor, setPickedDebtor] = useState<{
    storeId: string;
    id: string;
    name: string;
    phone: string;
    remaining: number;
    creditLimit: number | null;
  } | null>(
    initialDebtor
      ? {
          storeId: store.id,
          id: initialDebtor.id,
          name: initialDebtor.customerName,
          phone: initialDebtor.customerPhone,
          remaining: initialDebtor.totalDebt,
          creditLimit: initialDebtor.creditLimit ?? null,
        }
      : null
  );

  // Do‘kon almashsa, oldingi do‘kon mijozi tanlovdan chiqadi.
  const chosenDebtorSnapshot = pickedDebtor?.storeId === store.id ? pickedDebtor : null;
  const chosenDebtorId = chosenDebtorSnapshot?.id ?? '';

  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerList, setPickerList] = useState<DebtorDto[]>([]);
  const [pickerLoading, setPickerLoading] = useState(false);

  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('+998 90 ');
  const [newAddress, setNewAddress] = useState('');
  const [newCreditLimit, setNewCreditLimit] = useState('');

  const [amountStr, setAmountStr] = useState('');
  const [reason, setReason] = useState<DebtReason>('Qo‘lda kiritilgan qarz');
  const [durationDays, setDurationDays] = useState<7 | 15 | 30 | null>(15);
  const [dueIsoDate, setDueIsoDate] = useState<string>(() => addDaysIso(15));
  const [note, setNote] = useState('');
  const [sendSms, setSendSms] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const needsDebtorLoad = Boolean(selectedDebtorId) && !initialDebtor;
  useEffect(() => {
    const id = Number(selectedDebtorId);
    if (!needsDebtorLoad || !store?.id || !Number.isFinite(id) || id <= 0) return;
    let cancelled = false;
    setDebtorLoading(true);
    setDebtorError(null);
    debtsApi
      .getDebtorDetail(store.id, id, { limit: 1 })
      .then(({ debtor }) => {
        if (cancelled) return;
        // Foydalanuvchi shu orada o‘zi tanlagan bo‘lsa, uning tanlovi qoladi.
        setPickedDebtor((prev) =>
          prev?.storeId === store.id
            ? prev
            : {
                storeId: store.id,
                id: String(debtor.id),
                name: debtor.full_name,
                phone: debtor.phone || '',
                remaining: Number(debtor.total_debt || 0),
                creditLimit: debtor.credit_limit ?? null,
              }
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setDebtorError(
            `${getReadableErrorMessage(err, 'Mijoz topilmadi')}. Mijozni ro‘yxatdan tanlang.`
          );
        }
      })
      .finally(() => {
        if (!cancelled) setDebtorLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [needsDebtorLoad, selectedDebtorId, store?.id]);

  useEffect(() => {
    if (!pickerOpen || !store?.id) return;
    let cancelled = false;
    const t = window.setTimeout(async () => {
      setPickerLoading(true);
      try {
        const res = await debtsApi.getDebtors(store.id, {
          search: pickerSearch.trim() || undefined,
          limit: 30,
        });
        if (!cancelled) setPickerList(res.items || []);
      } catch {
        if (cancelled) return;
        setPickerList(
          storeDebtors.map((d) => ({
            id: Number(d.id),
            full_name: d.customerName,
            phone: d.customerPhone,
            note: d.itemsNote || null,
            credit_limit: d.creditLimit ?? null,
            total_debt: d.totalDebt,
            total_paid: d.paidAmount,
            overdue_amount: d.overdueAmount ?? 0,
            nearest_due_date: d.dueIsoDate ?? null,
            status: d.status === 'closed' ? 'paid' : d.status,
            last_transaction_at: d.lastTransactionAt ?? null,
          }))
        );
      } finally {
        if (!cancelled) setPickerLoading(false);
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [pickerOpen, pickerSearch, store?.id, storeDebtors]);

  const currentRemaining =
    mode === 'existing' ? chosenDebtorSnapshot?.remaining ?? 0 : 0;
  const addedAmount = Number(amountStr.replace(/\D/g, '')) || 0;
  const projectedTotal = currentRemaining + addedAmount;

  const limitWarning =
    mode === 'existing' &&
    chosenDebtorSnapshot?.creditLimit !== null &&
    chosenDebtorSnapshot?.creditLimit !== undefined &&
    projectedTotal > chosenDebtorSnapshot.creditLimit;

  const applyDuration = (days: 7 | 15 | 30) => {
    setDurationDays(days);
    setDueIsoDate(addDaysIso(days));
  };

  const addPreset = (delta: number) => {
    setAmountStr(String(addedAmount + delta));
  };

  const canSubmit =
    !submitting &&
    addedAmount > 0 &&
    (mode === 'existing'
      ? Boolean(chosenDebtorId)
      : newName.trim().length >= 2 && newPhone.replace(/\D/g, '').length >= 9);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) {
      showToast('Mijoz va qarz summasini to‘g‘ri kiriting', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      const creditLimitNum = newCreditLimit.trim()
        ? Number(newCreditLimit.replace(/\D/g, ''))
        : null;
      const res = await createManualDebt({
        storeId: store.id,
        debtorId: mode === 'existing' ? chosenDebtorId : undefined,
        customerName:
          mode === 'existing'
            ? chosenDebtorSnapshot?.name || 'Mijoz'
            : newName.trim(),
        customerPhone:
          mode === 'existing'
            ? chosenDebtorSnapshot?.phone || ''
            : newPhone.trim(),
        customerAddress: mode === 'new' ? newAddress.trim() : undefined,
        amount: addedAmount,
        reason,
        issueDateLabel: formatDateShort(new Date().toISOString()),
        dueDateLabel: dueIsoDate ? formatDateShort(dueIsoDate) : 'Belgilanmagan',
        dueIsoDate: dueIsoDate || undefined,
        creditLimit: mode === 'new' ? creditLimitNum : undefined,
        note: note.trim() || undefined,
        sendSms,
      });
      if (res) {
        navigate('debtor-profile', { debtorId: res.debtor.id });
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell mode="stack" title="Qo‘lda Qarz Qo‘shish" useCloseIcon>
      <form onSubmit={handleSubmit} className="max-w-2xl mx-auto flex flex-col gap-5 pb-28 lg:pb-12">
        {/* Rule Notice Card */}
        <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 flex items-start gap-3">
          <span className="material-symbols-outlined text-[20px] text-amber-600 dark:text-amber-400 shrink-0 mt-0.5">
            info
          </span>
          <div className="text-xs text-amber-900 dark:text-amber-200 leading-relaxed">
            <strong>Eslatma:</strong> Ushbu shakl orqali kiritilgan qarzlar faqat moliyaviy
            hisob-kitobga qo‘shiladi va <strong>ombor qoldig‘idan mahsulot kamaytirmaydi</strong>.
          </div>
        </div>

        {/* Customer Mode & Selector */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-outline">
              Mijozni tanlash
            </span>
            <div className="flex bg-surface-container dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setMode('existing')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  mode === 'existing' ? 'bg-primary text-on-primary' : 'text-outline'
                }`}
              >
                Mavjud mijoz
              </button>
              <button
                type="button"
                onClick={() => setMode('new')}
                className={`px-3 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                  mode === 'new' ? 'bg-primary text-on-primary' : 'text-outline'
                }`}
              >
                Yangi mijoz
              </button>
            </div>
          </div>

          {mode === 'existing' ? (
            chosenDebtorSnapshot ? (
              <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                    {chosenDebtorSnapshot.name}
                  </div>
                  <div className="text-xs text-outline mt-0.5">
                    {chosenDebtorSnapshot.phone} · Joriy qarz:{' '}
                    <strong className="text-error tabular-nums">
                      {formatSum(currentRemaining)} so‘m
                    </strong>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="h-9 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-bold text-primary shrink-0 cursor-pointer"
                >
                  Almashtirish
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {debtorError && (
                  <p role="alert" className="text-xs font-semibold text-error">
                    {debtorError}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="w-full h-11 rounded-xl border border-dashed border-primary text-primary text-xs font-bold cursor-pointer"
                >
                  {debtorLoading ? 'Mijoz yuklanmoqda...' : 'Ro‘yxatdan qarzdor tanlash'}
                </button>
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Mijoz F.I.Sh *</label>
                <input
                  type="text"
                  required={mode === 'new'}
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Masalan: Jasur Alimov"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Telefon raqam *</label>
                <input
                  type="text"
                  required={mode === 'new'}
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="+998901234567"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">
                  Kredit limiti (so‘m, ixtiyoriy)
                </label>
                <input
                  type="number"
                  min={0}
                  value={newCreditLimit}
                  onChange={(e) => setNewCreditLimit(e.target.value)}
                  placeholder="Masalan: 1500000"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="text-xs font-semibold block mb-1">Manzil (ixtiyoriy)</label>
                <input
                  type="text"
                  value={newAddress}
                  onChange={(e) => setNewAddress(e.target.value)}
                  placeholder="Masalan: Yunusobod 7-kvartal"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>
          )}
        </section>

        {/* Amount & Quick Presets */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-outline block">
            Qarz summasi (so‘m) *
          </label>
          <input
            type="number"
            required
            min={1000}
            value={amountStr}
            placeholder="0"
            onChange={(e) => setAmountStr(e.target.value)}
            className="w-full h-14 px-4 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-2xl font-extrabold text-primary tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <div className="flex flex-wrap gap-2">
            {[50000, 100000, 200000, 500000].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => addPreset(val)}
                className="px-3 py-1.5 rounded-xl bg-surface-container dark:bg-slate-800 hover:bg-secondary-container text-xs font-bold tabular-nums cursor-pointer"
              >
                +{formatSum(val)}
              </button>
            ))}
          </div>
        </section>

        {/* Debt Reason & Due Date */}
        <section className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-4 space-y-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-outline block mb-2">
              Qarz sababi
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(r)}
                  className={`p-3 rounded-xl text-left text-xs font-semibold border transition-colors cursor-pointer ${
                    reason === r
                      ? 'bg-primary/10 border-primary text-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 border-transparent text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-semibold block">Qaytarish muddati (due_date)</label>
            <input
              type="date"
              value={dueIsoDate}
              onChange={(e) => {
                setDueIsoDate(e.target.value);
                setDurationDays(null);
              }}
              className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
            <div className="flex items-center gap-2 pt-1">
              {([7, 15, 30] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => applyDuration(days)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${
                    durationDays === days
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  +{days} kun ({formatDateShort(addDaysIso(days))})
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold block mb-1">Izoh / Tovarlar tafsiloti</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Avvalgi davrdan qolgan kelishuv qoldig‘i..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>
        </section>

        {/* Financial Projection Preview + SMS Toggle */}
        <section className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 p-4 space-y-3">
          <div className="text-xs font-bold uppercase tracking-wider text-primary dark:text-emerald-300">
            Moliyaviy prognoz (Saqlangandan so‘ng)
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div>
              <span className="text-outline block">Avvalgi qarz</span>
              <strong className="text-sm tabular-nums">{formatSum(currentRemaining)}</strong>
            </div>
            <div>
              <span className="text-outline block">Qo‘shilmoqda</span>
              <strong className="text-sm text-primary tabular-nums">+{formatSum(addedAmount)}</strong>
            </div>
            <div className="text-right">
              <span className="text-outline block">Yangi jami qarz</span>
              <strong className="text-base text-error tabular-nums">
                {formatSum(projectedTotal)} so‘m
              </strong>
            </div>
          </div>

          {limitWarning && (
            <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-semibold">
              ⚠ Yangi summa mijozning kredit limitidan ({formatSum(chosenDebtorSnapshot!.creditLimit!)} so‘m) oshmoqda.
            </div>
          )}

          <label className="flex items-center justify-between pt-2 border-t border-emerald-200/70 dark:border-emerald-900/40 cursor-pointer">
            <span className="text-xs font-semibold text-on-surface dark:text-white">
              Mijozga avtomatik SMS xabarnoma yuborish
            </span>
            <input
              type="checkbox"
              checked={sendSms}
              onChange={(e) => setSendSms(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
          </label>
        </section>

        {/* Bottom Sticky Actions */}
        <div className="fixed bottom-4 inset-x-4 lg:left-76 lg:right-8 z-30">
          <div className="max-w-2xl mx-auto grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={goBack}
              className="h-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs sm:text-sm font-bold shadow-md cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs sm:text-sm font-bold shadow-lg cursor-pointer"
            >
              {submitting ? 'Saqlanmoqda...' : 'Qarzni saqlash'}
            </button>
          </div>
        </div>
      </form>

      {/* Debtor Picker Modal */}
      {pickerOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Mijozni tanlang</h3>
              <button
                type="button"
                onClick={() => setPickerOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <input
              type="text"
              value={pickerSearch}
              onChange={(e) => setPickerSearch(e.target.value)}
              placeholder="Ism yoki telefon bo‘yicha qidirish..."
              className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs"
            />
            <div className="space-y-2">
              {pickerLoading ? (
                <div className="py-6 text-center text-xs text-outline">Yuklanmoqda...</div>
              ) : pickerList.length === 0 ? (
                <div className="py-6 text-center text-xs text-outline">Mijoz topilmadi</div>
              ) : (
                pickerList.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      setDebtorError(null);
                      setPickedDebtor({
                        storeId: store.id,
                        id: String(d.id),
                        name: d.full_name,
                        phone: d.phone || '',
                        remaining: Number(d.total_debt || 0),
                        creditLimit: d.credit_limit ?? null,
                      });
                      setPickerOpen(false);
                    }}
                    className={`w-full text-left p-3 rounded-xl border flex items-center justify-between gap-2 cursor-pointer ${
                      chosenDebtorId === String(d.id)
                        ? 'bg-primary/10 border-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-bold">{d.full_name}</div>
                      <div className="text-xs text-outline">{d.phone || '—'}</div>
                    </div>
                    <div className="text-xs font-bold text-error tabular-nums">
                      {formatSum(d.total_debt)} so‘m
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
