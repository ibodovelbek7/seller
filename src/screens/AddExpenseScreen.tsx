import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpensePaymentMethod, ExpensePaymentStatus } from '../types';
import { PAYMENT_METHODS, TONE_STYLES } from '../utils/expenseMeta';

export const AddExpenseScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    addExpense,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const activeCategories = useMemo(
    () => expenseCategories.filter((c) => !c.isArchived),
    [expenseCategories]
  );

  const [selectedCatId, setSelectedCatId] = useState<string>(
    activeCategories[0]?.id || 'cat-rent'
  );
  const [title, setTitle] = useState('');
  const [amountInput, setAmountInput] = useState('1500000');
  const [dateLabel, setDateLabel] = useState('28.02.2025');
  const [dueDateLabel, setDueDateLabel] = useState('05.03.2025');
  const [status, setStatus] = useState<ExpensePaymentStatus>('paid');
  const [partialPaidInput, setPartialPaidInput] = useState('500000');
  const [paymentMethod, setPaymentMethod] = useState<ExpensePaymentMethod>('Naqd');
  const [isRecurring, setIsRecurring] = useState(false);
  const [recurringCycle, setRecurringCycle] = useState<'monthly' | 'weekly' | 'yearly'>('monthly');
  const [reminderLabel, setReminderLabel] = useState('3 kun oldin eslatish');
  const [note, setNote] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');

  const selectedCat =
    activeCategories.find((c) => c.id === selectedCatId) || activeCategories[0];

  const numericAmount = useMemo(
    () => Number(amountInput.replace(/\D/g, '')) || 0,
    [amountInput]
  );
  const numericPartial = useMemo(() => {
    const val = Number(partialPaidInput.replace(/\D/g, '')) || 0;
    return Math.min(numericAmount, val);
  }, [partialPaidInput, numericAmount]);

  const partialRemaining = Math.max(0, numericAmount - numericPartial);
  const partialPct =
    numericAmount > 0 ? Math.min(100, Math.round((numericPartial / numericAmount) * 100)) : 0;

  const adjustAmount = (delta: number) => {
    const next = Math.max(0, numericAmount + delta);
    setAmountInput(String(next));
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setReceiptFileName(file.name);
      showToast(`${file.name} biriktirildi`, 'attach_file');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || numericAmount <= 0 || !selectedCat) {
      showToast('Xarajat nomi va summasini kiriting', 'warning');
      return;
    }

    const paidAmount =
      status === 'paid' ? numericAmount : status === 'unpaid' ? 0 : numericPartial;

    const created = await addExpense({
      storeId: store.id,
      title: title.trim(),
      category: selectedCat.key,
      categoryId: selectedCat.id,
      categoryLabel: selectedCat.name,
      amount: numericAmount,
      paidAmount,
      status,
      paymentMethod,
      dateLabel: dateLabel.trim() || 'Bugun',
      dueDateLabel: status !== 'paid' ? dueDateLabel.trim() || '05.03.2025' : undefined,
      monthKey: '2025-02',
      isRecurring,
      recurringCycle,
      recurringCycleLabel:
        recurringCycle === 'weekly'
          ? 'Har haftada'
          : recurringCycle === 'yearly'
          ? 'Har yili'
          : 'Har oyda (5-sana)',
      reminderLabel,
      receiptFileName: receiptFileName || undefined,
      note: note.trim() || undefined,
    });

    if (created) {
      navigate('expense-detail', { expenseId: created.id });
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Yangi Xarajat Qo‘shish"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
          Chiqim orderi
        </span>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-28 lg:pb-12">
        {/* Branch Context Banner */}
        <div className="bg-surface-container-low dark:bg-slate-900 rounded-2xl px-4 py-3 border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">storefront</span>
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-outline">
                Tanlangan filial
              </p>
              <p className="text-sm font-bold text-on-surface dark:text-white truncate">
                {store.name} ({store.branchId})
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-surface-container-lowest dark:bg-slate-800 text-xs font-semibold text-on-surface-variant dark:text-slate-300 shrink-0">
            Asosiy kassa
          </span>
        </div>

        {/* 1. Category Grid */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">category</span>
              Xarajat toifasi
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {activeCategories.map((cat) => {
              const selected = cat.id === selectedCat?.id;
              const toneStyle = TONE_STYLES[cat.tone];
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCatId(cat.id)}
                  className={`flex items-center justify-between p-3 rounded-xl text-left border transition-all cursor-pointer active:scale-[0.98] ${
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
                      <p
                        className={`text-[11px] truncate ${
                          selected ? 'text-on-secondary-container/80' : 'text-outline'
                        }`}
                      >
                        {cat.description}
                      </p>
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
        </section>

        {/* 2. Title & Amount */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 space-y-4">
            <section className="space-y-1.5">
              <label
                htmlFor="expenseTitle"
                className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-primary text-[18px]">
                  edit_note
                </span>
                Xarajat nomi va maqsadi *
              </label>
              <input
                id="expenseTitle"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Masalan: Fevral oyi bino ijarasi yoki mahsulot xaridi"
                className="w-full h-12 px-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
              />
            </section>

            {/* Date Fields */}
            <section className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-outline block">Xarajat sanasi</label>
                <div className="flex items-center gap-2 bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 px-3 py-2.5 rounded-xl">
                  <span className="material-symbols-outlined text-primary text-[18px]">
                    calendar_today
                  </span>
                  <input
                    type="text"
                    value={dateLabel}
                    onChange={(e) => setDateLabel(e.target.value)}
                    className="w-full text-xs font-bold bg-transparent outline-none tabular-nums"
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-outline block">
                  To‘lov muddati
                </label>
                <div className="flex items-center gap-2 bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 px-3 py-2.5 rounded-xl">
                  <span className="material-symbols-outlined text-outline text-[18px]">
                    event_repeat
                  </span>
                  <input
                    type="text"
                    value={dueDateLabel}
                    onChange={(e) => setDueDateLabel(e.target.value)}
                    className="w-full text-xs font-bold bg-transparent outline-none tabular-nums"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Amount Card */}
          <section className="lg:col-span-6 p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[18px]">payments</span>
                Xarajat summasi *
              </span>
              <span className="text-[11px] font-bold text-primary bg-primary/10 px-2.5 py-0.5 rounded-full tabular-nums">
                {formatSum(numericAmount)} so‘m
              </span>
            </div>

            <div className="flex items-baseline justify-between bg-surface-container-low dark:bg-slate-800 px-4 py-3 rounded-xl">
              <input
                type="number"
                required
                min={1}
                value={amountInput}
                onChange={(e) => setAmountInput(e.target.value)}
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

        {/* 3. Payment Status & Partial Payment Breakdown */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[18px]">
                check_circle
              </span>
              To‘lov holati
            </label>
            <span className="text-xs text-outline">Holatni belgilang</span>
          </div>

          <div className="grid grid-cols-3 p-1 rounded-xl bg-surface-container-high dark:bg-slate-800 gap-1">
            {[
              { id: 'paid' as const, label: 'To‘langan' },
              { id: 'unpaid' as const, label: 'To‘lanmagan' },
              { id: 'partial' as const, label: 'Qisman to‘langan' },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setStatus(item.id)}
                className={`py-2.5 px-2 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  status === item.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-sm'
                    : 'text-on-surface-variant dark:text-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {status === 'partial' && (
            <div className="p-4 rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-amber-200/70 dark:border-amber-900/50 space-y-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-outline font-medium">Boshlang‘ich to‘langan qism (so‘m)</span>
                <span className="font-bold text-primary tabular-nums">{partialPct}% to‘landi</span>
              </div>
              <input
                type="number"
                min={0}
                max={numericAmount}
                value={partialPaidInput}
                onChange={(e) => setPartialPaidInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="h-2 w-full rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
                <div className="h-full bg-primary transition-all" style={{ width: `${partialPct}%` }} />
                <div
                  className="h-full bg-error/80 transition-all"
                  style={{ width: `${100 - partialPct}%` }}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-800">
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-300 font-semibold">
                    To‘langan qism
                  </div>
                  <div className="text-sm font-bold text-primary mt-0.5 tabular-nums">
                    {formatSum(numericPartial)} so‘m
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-800">
                  <div className="text-[11px] text-error font-semibold">Qolgan qarz</div>
                  <div className="text-sm font-bold text-error mt-0.5 tabular-nums">
                    {formatSum(partialRemaining)} so‘m
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* 4. Payment Method Cards */}
        <section className="space-y-2.5">
          <label className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
            <span className="material-symbols-outlined text-primary text-[18px]">
              account_balance_wallet
            </span>
            To‘lov usuli
          </label>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {PAYMENT_METHODS.map((pm) => {
              const active = paymentMethod === pm.id;
              return (
                <button
                  key={pm.id}
                  type="button"
                  onClick={() => setPaymentMethod(pm.id)}
                  className={`flex items-center justify-between gap-2 p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-secondary-container text-on-secondary-container border-primary shadow-sm'
                      : 'bg-surface-container-lowest dark:bg-slate-900 border-surface-container dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        active
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[18px]">{pm.icon}</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{pm.label}</p>
                      <p className="text-[10px] opacity-75 truncate">{pm.subtitle}</p>
                    </div>
                  </div>
                  {active && (
                    <span className="material-symbols-outlined text-primary text-[18px] shrink-0">
                      check_circle
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* 5. Recurring Toggle + 6. Note & Receipt Attachment */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[20px]">sync</span>
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-on-surface dark:text-white truncate">
                    Doimiy takrorlanuvchi xarajat
                  </p>
                  <p className="text-xs text-outline truncate">
                    Har oylik / haftalik rejali to‘lovlar taqvimiga qo‘shiladi
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={isRecurring}
                onClick={() => setIsRecurring((v) => !v)}
                className={`w-12 h-7 rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center ${
                  isRecurring
                    ? 'bg-primary justify-end'
                    : 'bg-surface-container-high dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
              </button>
            </div>

            {isRecurring && (
              <div className="pt-2 border-t border-surface-container/60 dark:border-slate-800 space-y-2.5">
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: 'monthly' as const, label: 'Oylik' },
                    { id: 'weekly' as const, label: 'Haftalik' },
                    { id: 'yearly' as const, label: 'Yillik' },
                  ].map((c) => (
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
                <div className="flex items-center justify-between p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs">
                  <span className="text-outline flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">
                      notifications_active
                    </span>
                    Eslatma
                  </span>
                  <select
                    value={reminderLabel}
                    onChange={(e) => setReminderLabel(e.target.value)}
                    className="bg-transparent font-bold text-primary outline-none cursor-pointer"
                  >
                    <option value="1 kun oldin eslatish">1 kun oldin</option>
                    <option value="3 kun oldin eslatish">3 kun oldin</option>
                    <option value="5 kun oldin eslatish">5 kun oldin</option>
                  </select>
                </div>
              </div>
            )}
          </section>

          {/* Note & Receipt */}
          <section className="p-4 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 space-y-3">
            <label
              htmlFor="expenseNote"
              className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-primary text-[18px]">
                receipt_long
              </span>
              Izoh va Hujjat biriktirish
            </label>
            <textarea
              id="expenseNote"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Xarajat bo‘yicha batafsil izoh yoki shartnoma raqami..."
              className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary/40"
            />

            {receiptFileName ? (
              <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-primary text-[20px]">
                    description
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">{receiptFileName}</p>
                    <p className="text-[10px] text-emerald-700 dark:text-emerald-300">
                      Biriktirilgan hujjat
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setReceiptFileName('')}
                  className="w-8 h-8 rounded-full hover:bg-rose-100 dark:hover:bg-rose-950/60 text-error flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[17px]">delete</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <label className="flex-1 h-10 rounded-xl border border-dashed border-outline/40 hover:border-primary text-xs font-semibold text-on-surface-variant dark:text-slate-300 flex items-center justify-center gap-1.5 cursor-pointer">
                  <span className="material-symbols-outlined text-[17px] text-primary">
                    upload_file
                  </span>
                  Nakladnoy / Kvitansiya yuklash
                  <input type="file" accept="image/*,.pdf" onChange={handleFileChange} className="hidden" />
                </label>
                <button
                  type="button"
                  onClick={() => setReceiptFileName(`kassa_chiqim_${Math.floor(100 + Math.random() * 899)}.jpg`)}
                  className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold cursor-pointer shrink-0"
                >
                  Namuna chek
                </button>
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
            className="flex-1 h-12 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer order-1 sm:order-2 hover:bg-primary/90 active:scale-[0.99] transition-all"
          >
            <span className="material-symbols-outlined text-[20px]">check</span>
            Xarajatni saqlash va tasdiqlash
          </button>
        </div>
      </form>
    </AppShell>
  );
};
