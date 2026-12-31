import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { RecurringFrequency } from '../services/expensesApi';
import { ExpensePaymentMethod } from '../types';
import {
  addDaysIso,
  getTashkentTodayIso,
  isSalaryCategory,
  isValidHttpUrl,
  PAYMENT_METHODS,
  TONE_STYLES,
} from '../utils/expenseMeta';

export const AddExpenseScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    refreshExpenses,
    addExpense,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const todayIso = getTashkentTodayIso();

  useEffect(() => {
    if (store?.id && expenseCategories.length === 0) {
      void refreshExpenses(store.id);
    }
  }, [store?.id, expenseCategories.length, refreshExpenses]);

  const activeCategories = useMemo(
    () => expenseCategories.filter((c) => !c.isArchived),
    [expenseCategories]
  );

  const [selectedCatId, setSelectedCatId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('');
  const [expenseDateIso, setExpenseDateIso] = useState(todayIso);
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('cash');
  const [note, setNote] = useState('');
  const [receiptUrl, setReceiptUrl] = useState('');

  // Recurring template options (§15)
  const [createTemplateOnly, setCreateTemplateOnly] = useState(false);
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringCycle, setRecurringCycle] = useState<RecurringFrequency>('monthly');
  const [nextDueDateIso, setNextDueDateIso] = useState(addDaysIso(todayIso, 30));
  const [endDateIso, setEndDateIso] = useState('');
  const [autoCreate, setAutoCreate] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!selectedCatId && activeCategories.length > 0) {
      setSelectedCatId(activeCategories[0].id);
    }
  }, [activeCategories, selectedCatId]);

  const selectedCat =
    activeCategories.find((c) => c.id === selectedCatId) || activeCategories[0];

  const salarySelected = isSalaryCategory(selectedCat);
  const recurringEnabled = isRecurring || createTemplateOnly;

  const numericAmount = useMemo(() => {
    const cleaned = amountInput.replace(/[^\d.]/g, '');
    const parsed = Number(cleaned);
    return Number.isFinite(parsed) ? parsed : 0;
  }, [amountInput]);

  const adjustAmount = (delta: number) => {
    const next = Math.max(0, numericAmount + delta);
    setAmountInput(String(next));
  };

  const handleToggleRecurring = () => {
    if (!isRecurring && salarySelected) {
      showToast(
        'Ish haqi takroriy shablon bo‘la olmaydi: oylik Xodimlar → Ish haqi bo‘limida to‘lanadi',
        'warning'
      );
      return;
    }
    setIsRecurring((v) => !v);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store?.id) return;
    if (!title.trim()) {
      showToast('Xarajat nomini kiriting', 'warning');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      showToast('Summa 0 dan katta bo‘lishi kerak', 'warning');
      return;
    }
    if (!selectedCat) {
      showToast('Xarajat kategoriyasini tanlang', 'warning');
      return;
    }
    if (receiptUrl.trim() && !isValidHttpUrl(receiptUrl)) {
      showToast('Hujjat havolasi to‘g‘ri http:// yoki https:// URL bo‘lishi kerak', 'warning');
      return;
    }
    if (recurringEnabled && salarySelected) {
      showToast(
        'Ish haqi kategoriyasi bilan takroriy shablon yaratib bo‘lmaydi',
        'warning'
      );
      return;
    }
    if (recurringEnabled && endDateIso && endDateIso < nextDueDateIso) {
      showToast('Tugash sanasi birinchi to‘lov sanasidan oldin bo‘lishi mumkin emas', 'warning');
      return;
    }

    setSubmitting(true);
    try {
      const result = await addExpense({
        storeId: store.id,
        title: title.trim(),
        category: selectedCat.key,
        categoryId: selectedCat.id,
        categoryLabel: selectedCat.name,
        amount: numericAmount,
        paymentMethod,
        expenseDateIso,
        isRecurring,
        recurringCycle,
        recurringNextDueDate: nextDueDateIso || expenseDateIso,
        recurringEndDate: endDateIso || null,
        recurringAutoCreate: autoCreate,
        createTemplateOnly,
        receiptUrl: receiptUrl.trim() || null,
        note: note.trim() || undefined,
      });

      if (result) {
        if (createTemplateOnly || !result.expense) {
          navigate('recurring-expenses');
        } else {
          navigate('expense-detail', { expenseId: result.expense.id });
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell mode="stack" title={createTemplateOnly ? 'Yangi Takroriy Reja' : 'Yangi Xarajat Qo‘shish'}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-28 lg:pb-12">
        {/* Mode Switch */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-surface-container-high dark:bg-slate-800 gap-1">
          <button
            type="button"
            onClick={() => setCreateTemplateOnly(false)}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              !createTemplateOnly
                ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-sm'
                : 'text-on-surface-variant dark:text-slate-300'
            }`}
          >
            Haqiqiy xarajat qo‘shish
          </button>
          <button
            type="button"
            onClick={() => {
              if (salarySelected) {
                showToast('Ish haqi uchun takroriy reja yaratib bo‘lmaydi', 'warning');
                return;
              }
              setCreateTemplateOnly(true);
            }}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              createTemplateOnly
                ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-sm'
                : 'text-on-surface-variant dark:text-slate-300'
            }`}
          >
            Takroriy xarajat shabloni
          </button>
        </div>

        {/* 1. Category Grid */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">category</span>
              Xarajat kategoriyasi *
            </label>
            <button
              type="button"
              onClick={() => navigate('expense-categories')}
              className="text-xs font-bold text-primary flex items-center gap-1 cursor-pointer hover:underline"
            >
              <span className="material-symbols-outlined text-[15px]">add_circle</span>
              Boshqarish ({activeCategories.length})
            </button>
          </div>

          {activeCategories.length === 0 ? (
            <div className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-900 text-xs text-outline">
              Kategoriyalar yuklanmoqda...
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
              {activeCategories.map((cat) => {
                const selected = cat.id === selectedCat?.id;
                const toneStyle = TONE_STYLES[cat.tone];
                const disabledForTemplate = createTemplateOnly && isSalaryCategory(cat);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    disabled={disabledForTemplate}
                    onClick={() => {
                      setSelectedCatId(cat.id);
                      if (isSalaryCategory(cat) && isRecurring) {
                        setIsRecurring(false);
                      }
                    }}
                    className={`flex items-center justify-between p-3 rounded-xl text-left border transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                      selected
                        ? 'bg-secondary-container text-on-secondary-container border-primary shadow-sm'
                        : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white border-surface-container dark:border-slate-800 hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-primary text-on-primary'
                            : `${toneStyle.bg} ${toneStyle.text}`
                        }`}
                      >
                        <span className="material-symbols-outlined text-[19px]">{cat.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{cat.name}</p>
                        {isSalaryCategory(cat) && (
                          <p className="text-[10px] text-outline truncate">Faqat bir martalik</p>
                        )}
                      </div>
                    </div>
                    {selected && (
                      <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                        check_circle
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Title, Date & Amount */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-4">
            <section className="space-y-1.5">
              <label
                htmlFor="expenseTitle"
                className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5"
              >
                Xarajat nomi *
              </label>
              <input
                id="expenseTitle"
                type="text"
                required
                maxLength={255}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: Dekabr oyi elektr to‘lovi"
                className="w-full h-12 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </section>

            {!createTemplateOnly && (
              <section className="space-y-1.5">
                <label htmlFor="expenseDate" className="text-xs font-semibold text-outline block">
                  Xarajat sanasi *
                </label>
                <div className="flex items-center gap-2 bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 px-3 py-2.5 rounded-xl">
                  <span className="material-symbols-outlined text-primary text-[18px]">
                    calendar_today
                  </span>
                  <input
                    id="expenseDate"
                    type="date"
                    required
                    value={expenseDateIso}
                    onChange={(e) => setExpenseDateIso(e.target.value)}
                    className="w-full text-xs font-bold bg-transparent outline-none tabular-nums"
                  />
                </div>
              </section>
            )}
          </div>

          <section className="lg:col-span-6 p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-on-surface dark:text-white">
                Summa (so‘m) *
              </span>
              <span className="text-xs font-bold text-primary tabular-nums">
                {formatSum(numericAmount)} so‘m
              </span>
            </div>

            <div className="flex items-baseline justify-between bg-surface-container-low dark:bg-slate-800 px-4 py-3 rounded-xl">
              <input
                type="number"
                required
                min={1}
                step="0.01"
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
                placeholder="450000"
                aria-label="Xarajat summasi"
                className="w-full text-2xl font-extrabold text-primary bg-transparent outline-none tabular-nums"
              />
              <span className="text-sm font-semibold text-outline pl-2 shrink-0">so‘m</span>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {[
                { label: '+100k', delta: 100000 },
                { label: '+500k', delta: 500000 },
                { label: '+1 mln', delta: 1000000 },
                { label: '+2 mln', delta: 2000000 },
              ].map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => adjustAmount(chip.delta)}
                  className="px-3 py-1.5 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface-variant dark:text-slate-300 hover:bg-primary/10 hover:text-primary cursor-pointer shrink-0 tabular-nums"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* 3. Payment Method (all 6 backend methods) */}
        <section className="space-y-2.5">
          <label className="text-sm font-bold text-on-surface dark:text-white">
            To‘lov usuli *
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
            {PAYMENT_METHODS.map((pm) => {
              const active = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`flex items-center gap-2 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container border-primary shadow-sm'
                      : 'bg-surface-container-lowest dark:bg-slate-900 border-surface-container dark:border-slate-800'
                  }`}
                >
                  <span className="material-symbols-outlined text-[18px] shrink-0">{pm.icon}</span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{pm.label}</p>
                    <p className="text-[10px] opacity-75 truncate">{pm.subtitle}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 4. Recurring Schedule + 5. Note & Receipt URL */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-on-surface dark:text-white">
                  {createTemplateOnly
                    ? 'Takrorlanish jadvali'
                    : 'Shuningdek takroriy shablon yaratish'}
                </p>
                <p className="text-xs text-outline">
                  Har kun, hafta, oy yoki yilda takrorlanadigan to‘lov shabloni
                </p>
              </div>
              {!createTemplateOnly && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={isRecurring}
                  onClick={handleToggleRecurring}
                  className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                    isRecurring
                      ? 'bg-primary justify-end'
                      : 'bg-surface-container-high dark:bg-slate-700 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                </button>
              )}
            </div>

            {salarySelected && (
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 text-xs text-amber-800 dark:text-amber-300">
                Ish haqi kategoriyasi uchun takroriy shablon yaratib bo‘lmaydi — xodim oyligi
                Xodimlar → Ish haqi bo‘limidan boshqariladi.
              </div>
            )}

            {recurringEnabled && !salarySelected && (
              <div className="pt-2 border-t border-surface-container/60 dark:border-slate-800 space-y-3">
                <div className="grid grid-cols-4 gap-1.5">
                  {(
                    [
                      { id: 'daily', label: 'Kunlik' },
                      { id: 'weekly', label: 'Haftalik' },
                      { id: 'monthly', label: 'Oylik' },
                      { id: 'yearly', label: 'Yillik' },
                    ] as { id: RecurringFrequency; label: string }[]
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setRecurringCycle(c.id)}
                      className={`py-2 rounded-xl text-xs font-bold cursor-pointer ${
                        recurringCycle === c.id
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low dark:bg-slate-800'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-semibold text-outline block mb-1">
                      Keyingi / Birinchi to‘lov sanasi *
                    </label>
                    <input
                      type="date"
                      required
                      value={nextDueDateIso}
                      onChange={(e) => setNextDueDateIso(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-outline block mb-1">
                      Tugash sanasi (ixtiyoriy)
                    </label>
                    <input
                      type="date"
                      value={endDateIso}
                      min={nextDueDateIso}
                      onChange={(e) => setEndDateIso(e.target.value)}
                      className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums outline-none"
                    />
                  </div>
                </div>

                <label className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs cursor-pointer">
                  <div>
                    <span className="font-semibold block">Avtomatik xarajat yaratish</span>
                    <span className="text-[11px] text-outline">
                      Muddat kelganda tizim avtomatik xarajat yozuvi ochadi
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={autoCreate}
                    onChange={(e) => setAutoCreate(e.target.checked)}
                    className="w-4 h-4 accent-primary"
                  />
                </label>
              </div>
            )}
          </section>

          {/* Note & Receipt URL */}
          <section className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div>
              <label
                htmlFor="expenseNote"
                className="text-sm font-bold text-on-surface dark:text-white block mb-1.5"
              >
                Izoh (ixtiyoriy)
              </label>
              <textarea
                id="expenseNote"
                rows={3}
                maxLength={4000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Xarajat bo‘yicha batafsil izoh..."
                className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </div>

            {!createTemplateOnly && (
              <div>
                <label
                  htmlFor="receiptUrl"
                  className="text-xs font-semibold text-outline block mb-1"
                >
                  Kvitansiya / Chek havolasi (ixtiyoriy URL)
                </label>
                <input
                  id="receiptUrl"
                  type="url"
                  maxLength={2000}
                  value={receiptUrl}
                  onChange={(e) => setReceiptUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>
            )}
          </section>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:static bg-surface/95 lg:bg-transparent backdrop-blur-md lg:backdrop-blur-none px-4 py-3 lg:p-0 border-t border-surface-container dark:border-slate-800 lg:border-0 z-40 flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={goBack}
            className="h-12 px-6 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer order-2 sm:order-1"
          >
            Bekor qilish
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex-1 h-12 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer order-1 sm:order-2 hover:bg-primary/90 disabled:opacity-50 transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">check</span>
            {submitting
              ? 'Saqlanmoqda...'
              : createTemplateOnly
              ? 'Takroriy shablonni yaratish'
              : 'Xarajatni saqlash'}
          </button>
        </div>
      </form>
    </AppShell>
  );
};
