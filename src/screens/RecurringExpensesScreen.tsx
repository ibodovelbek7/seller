import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpensePaymentMethod, RecurringExpense } from '../types';
import { PAYMENT_METHODS, resolveExpenseMeta } from '../utils/expenseMeta';

type RecurringTab = 'all' | 'urgent' | 'monthly' | 'weekly' | 'yearly' | 'inactive';

export const RecurringExpensesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    recurringExpenses,
    expenseCategories,
    toggleRecurringExpenseActive,
    recordRecurringExpensePayment,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [tab, setTab] = useState<RecurringTab>('all');
  const [loadingTab, setLoadingTab] = useState(false);

  const [payModal, setPayModal] = useState<RecurringExpense | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('Hisob raqam');
  const [payNote, setPayNote] = useState('');

  const storeRecurring = useMemo(
    () => recurringExpenses.filter((r) => r.storeId === store.id),
    [recurringExpenses, store.id]
  );

  const activeItems = useMemo(
    () => storeRecurring.filter((r) => r.isActive),
    [storeRecurring]
  );

  const urgentItems = useMemo(
    () => activeItems.filter((r) => !r.paidThisMonth && r.daysRemaining <= 7),
    [activeItems]
  );

  const totalPlanned = useMemo(
    () => activeItems.reduce((acc, r) => acc + r.amount, 0),
    [activeItems]
  );

  const totalPaidThisMonth = useMemo(
    () => activeItems.filter((r) => r.paidThisMonth).reduce((acc, r) => acc + r.amount, 0),
    [activeItems]
  );

  const executionPct =
    totalPlanned > 0 ? Math.min(100, Math.round((totalPaidThisMonth / totalPlanned) * 100)) : 0;

  const urgentTotal = useMemo(
    () => urgentItems.reduce((acc, r) => acc + r.amount, 0),
    [urgentItems]
  );

  const counts = useMemo(
    () => ({
      all: storeRecurring.length,
      urgent: urgentItems.length,
      monthly: storeRecurring.filter((r) => r.cycle === 'monthly' && r.isActive).length,
      weekly: storeRecurring.filter((r) => r.cycle === 'weekly' && r.isActive).length,
      yearly: storeRecurring.filter((r) => r.cycle === 'yearly' && r.isActive).length,
      inactive: storeRecurring.filter((r) => !r.isActive).length,
    }),
    [storeRecurring, urgentItems]
  );

  const filteredList = useMemo(() => {
    switch (tab) {
      case 'urgent':
        return urgentItems;
      case 'monthly':
        return storeRecurring.filter((r) => r.cycle === 'monthly' && r.isActive);
      case 'weekly':
        return storeRecurring.filter((r) => r.cycle === 'weekly' && r.isActive);
      case 'yearly':
        return storeRecurring.filter((r) => r.cycle === 'yearly' && r.isActive);
      case 'inactive':
        return storeRecurring.filter((r) => !r.isActive);
      default:
        return storeRecurring;
    }
  }, [storeRecurring, urgentItems, tab]);

  const handleTabChange = (next: RecurringTab) => {
    setTab(next);
    setLoadingTab(true);
    setTimeout(() => setLoadingTab(false), 160);
  };

  const openPayModal = (item: RecurringExpense) => {
    setPayModal(item);
    setPayAmount(String(item.amount));
    setPayMethod(item.paymentMethod);
    setPayNote('');
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const numeric = Number(payAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    recordRecurringExpensePayment({
      recurringId: payModal.id,
      amount: numeric,
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    setPayModal(null);
  };

  const dashOffset = Math.max(0, 88 - Math.round((88 * executionPct) / 100));

  return (
    <AppShell
      mode="stack"
      title="Doimiy Xarajatlar"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
          {activeItems.length} ta faol
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => navigate('add-expense')}
          className="h-9 px-3 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Yangi reja</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-16">
        {/* Planned Monthly Commitment Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <section className="lg:col-span-7 bg-surface-container-low dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-outline">
                  Oylik rejalashtirilgan majburiyat · {store.name}
                </span>
                <div className="text-3xl font-extrabold text-primary mt-1 tabular-nums">
                  {formatSum(totalPlanned)}{' '}
                  <span className="text-sm font-semibold text-secondary">so‘m</span>
                </div>
              </div>
              <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[20px]">calendar_month</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-800 flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-primary">sync</span>
                <div>
                  <span className="text-[11px] text-outline block">Faol xarajatlar</span>
                  <span className="text-xs font-bold tabular-nums">{activeItems.length} ta xizmat</span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-container-lowest dark:bg-slate-800 flex items-center gap-2.5">
                <span className="material-symbols-outlined text-[18px] text-error">
                  notification_important
                </span>
                <div>
                  <span className="text-[11px] text-outline block">
                    7 kunda ({urgentItems.length} ta)
                  </span>
                  <span className="text-xs font-bold text-error tabular-nums">
                    {formatSum(urgentTotal)} so‘m
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-outline">
                  Fevral oyi ijrosi:{' '}
                  <strong className="text-on-surface dark:text-white">
                    {executionPct}% to‘langan
                  </strong>
                </span>
                <span className="font-bold text-primary">
                  {formatSum(totalPaidThisMonth)} / {formatSum(totalPlanned)} so‘m
                </span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-surface-container-highest dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{ width: `${executionPct}%` }}
                />
              </div>
            </div>
          </section>

          {/* Right: Structure Donut + Cash Discipline */}
          <div className="lg:col-span-5 flex flex-col gap-3">
            <button
              type="button"
              onClick={() => navigate('expense-analytics')}
              className="w-full text-left bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3 cursor-pointer hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  <svg className="w-full h-full -rotate-90" viewBox="0 0 36 36">
                    <circle
                      className="stroke-surface-container-highest dark:stroke-slate-800"
                      cx="18"
                      cy="18"
                      fill="none"
                      r="14"
                      strokeWidth="4"
                    />
                    <circle
                      className="stroke-primary"
                      cx="18"
                      cy="18"
                      fill="none"
                      r="14"
                      strokeDasharray="88"
                      strokeDashoffset={dashOffset}
                      strokeLinecap="round"
                      strokeWidth="4"
                    />
                  </svg>
                  <span className="material-symbols-outlined text-secondary text-[18px] absolute">
                    donut_small
                  </span>
                </div>
                <div>
                  <span className="text-sm font-bold text-on-surface dark:text-white block">
                    Xarajatlar tuzilmasi
                  </span>
                  <span className="text-xs text-outline">
                    Analitika va 6 oylik grafikni ko‘rish
                  </span>
                </div>
              </div>
              <span className="material-symbols-outlined text-outline text-[20px]">
                chevron_right
              </span>
            </button>

            <aside className="flex-1 p-4 rounded-2xl bg-surface-container-highest/70 dark:bg-slate-900 border border-surface-container dark:border-slate-800 flex items-start gap-3">
              <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 flex items-center justify-center shrink-0 mt-0.5">
                <span className="material-symbols-outlined text-[18px]">verified_user</span>
              </div>
              <div>
                <h3 className="text-xs font-bold text-on-surface dark:text-white">
                  Qat’iy kassa intizomi
                </h3>
                <p className="text-xs text-outline mt-0.5 leading-relaxed">
                  Rejalashtirilgan takroriy xarajatlar avtomatik to‘langan deb belgilanmaydi.
                  Haqiqiy to‘lov amalga oshirilgach, “To‘lovni qayd etish”ni bosing.
                </p>
              </div>
            </aside>
          </div>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: `Barchasi (${counts.all})` },
              { id: 'urgent', label: `Keyingi 7 kunda (${counts.urgent})` },
              { id: 'monthly', label: `Oylik (${counts.monthly})` },
              { id: 'weekly', label: `Haftalik (${counts.weekly})` },
              { id: 'yearly', label: `Yillik (${counts.yearly})` },
              { id: 'inactive', label: `Nofaol (${counts.inactive})` },
            ] as { id: RecurringTab; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => handleTabChange(f.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-all ${
                tab === f.id
                  ? f.id === 'urgent'
                    ? 'bg-error text-on-error shadow-sm'
                    : 'bg-primary text-on-primary shadow-sm'
                  : f.id === 'urgent' && counts.urgent > 0
                  ? 'bg-rose-50 dark:bg-rose-950/50 text-error'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant dark:text-slate-300'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* List */}
        {loadingTab ? (
          <ListRowSkeleton rows={3} />
        ) : filteredList.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center border border-surface-container/60 dark:border-slate-800 space-y-2">
            <span className="material-symbols-outlined text-[32px] text-outline">
              event_available
            </span>
            <p className="text-sm font-bold">Ushbu filtr bo‘yicha rejali xarajat yo‘q</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredList.map((item) => {
              const meta = resolveExpenseMeta(
                { category: item.category, categoryLabel: item.categoryLabel },
                expenseCategories
              );
              const isUrgent = item.isActive && !item.paidThisMonth && item.daysRemaining <= 7;

              return (
                <article
                  key={item.id}
                  className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border shadow-sm flex flex-col justify-between gap-3.5 ${
                    !item.isActive
                      ? 'opacity-70 border-surface-container dark:border-slate-800'
                      : isUrgent
                      ? 'border-rose-200 dark:border-rose-900/60'
                      : 'border-surface-container/60 dark:border-slate-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${meta.style.bg} ${meta.style.text}`}
                      >
                        <span className="material-symbols-outlined text-[22px]">{meta.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-secondary text-[10px] font-bold">
                            {item.cycleLabel}
                          </span>
                          {item.paidThisMonth ? (
                            <span className="px-2 py-0.5 rounded-md bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[12px]">
                                check_circle
                              </span>
                              To‘langan ({item.lastPaidDateLabel || 'Shu oy'})
                            </span>
                          ) : isUrgent ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-error text-[10px] font-bold flex items-center gap-0.5">
                              <span className="material-symbols-outlined text-[12px]">timer</span>
                              {item.nextDueDateLabel} ({item.daysRemaining} kun qoldi)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-surface-container dark:bg-slate-800 text-outline text-[10px] font-semibold">
                              {item.nextDueDateLabel}
                            </span>
                          )}
                        </div>

                        <h4 className="text-sm font-bold text-on-surface dark:text-white mt-1.5 truncate">
                          {item.title}
                        </h4>
                        <p className="text-xs text-outline truncate">{item.categoryLabel}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.isActive}
                      onClick={() => toggleRecurringExpenseActive(item.id)}
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 flex items-center ${
                        item.isActive
                          ? 'bg-primary justify-end'
                          : 'bg-surface-container-high dark:bg-slate-700 justify-start'
                      }`}
                    >
                      <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
                    </button>
                  </div>

                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <span className="text-[11px] text-outline block">
                        {item.isVariableAmount ? 'Taxminiy o‘rtacha:' : 'Rejalashtirilgan summa:'}
                      </span>
                      <div className="text-xl font-extrabold text-on-surface dark:text-white tabular-nums">
                        {item.isVariableAmount ? '~' : ''}
                        {formatSum(item.amount)}{' '}
                        <span className="text-xs font-normal text-outline">so‘m</span>
                      </div>
                    </div>
                    <div className="text-right text-[11px] text-outline">
                      <span className="block">{item.paymentMethod}</span>
                      {item.reminderLabel && (
                        <span className="text-primary font-semibold">{item.reminderLabel}</span>
                      )}
                    </div>
                  </div>

                  {item.isActive && !item.paidThisMonth ? (
                    <button
                      type="button"
                      onClick={() => openPayModal(item)}
                      className="w-full h-10 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-primary/90 active:scale-[0.99] transition-all"
                    >
                      <span className="material-symbols-outlined text-[17px]">payments</span>
                      To‘lovni qayd etish
                    </button>
                  ) : item.paidThisMonth ? (
                    <div className="h-9 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                      <span className="material-symbols-outlined text-[16px]">task_alt</span>
                      Ushbu oy uchun to‘lov qayd etilgan
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>
        )}

        {/* Calendar Sync Banner */}
        <section className="bg-surface-container-low dark:bg-slate-900 p-4 rounded-2xl border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">event_repeat</span>
            </div>
            <div className="min-w-0">
              <h4 className="text-xs font-bold truncate">Taqvim bilan sinxronlash</h4>
              <p className="text-xs text-outline truncate">
                Google Calendar yoki iOS taqvimiga eslatmalar qo‘shish
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              showToast('Doimiy xarajatlar .ics taqvim fayli tayyorlandi', 'event_repeat')
            }
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-800 text-primary text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer shadow-xs"
          >
            <span className="material-symbols-outlined text-[16px]">sync</span>
            Ulash
          </button>
        </section>
      </div>

      {/* Record Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="min-w-0 pr-2">
                <span className="text-[11px] font-bold text-primary uppercase">
                  Rejali to‘lovni qayd etish
                </span>
                <h3 className="text-base font-bold truncate">{payModal.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Haqiqiy to‘lov summasi (so‘m)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-base font-bold tabular-nums outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_METHODS.map((pm) => (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => setPayMethod(pm.id)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                      payMethod === pm.id
                        ? 'bg-secondary-container text-on-secondary-container border-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[17px]">{pm.icon}</span>
                    {pm.label}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                placeholder="Kvitansiya raqami yoki izoh"
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Tasdiqlash
              </button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
};
