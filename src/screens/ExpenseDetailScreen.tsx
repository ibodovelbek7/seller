import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpensePaymentMethod } from '../types';
import { PAYMENT_METHODS, resolveExpenseMeta } from '../utils/expenseMeta';

export const ExpenseDetailScreen: React.FC = () => {
  const {
    stores,
    expenses,
    selectedExpenseId,
    expenseCategories,
    payExpenseRemaining,
    updateExpenseItem,
    deleteExpense,
    goBack,
    showToast,
  } = useApp();

  const expense = useMemo(
    () => expenses.find((e) => e.id === selectedExpenseId) || expenses[0],
    [expenses, selectedExpenseId]
  );

  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState<ExpensePaymentMethod>('Naqd');
  const [payNote, setPayNote] = useState('');

  const [editOpen, setEditOpen] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editNote, setEditNote] = useState('');
  const [editDueDate, setEditDueDate] = useState('');

  const [receiptOpen, setReceiptOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  if (!expense) {
    return (
      <AppShell mode="stack" title="Xarajat Tafsilotlari">
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-10 text-center space-y-3">
          <span className="material-symbols-outlined text-[36px] text-outline">
            receipt_long
          </span>
          <p className="text-sm font-bold">Xarajat topilmadi</p>
          <button
            type="button"
            onClick={goBack}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
          >
            Orqaga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  const store = stores.find((s) => s.id === expense.storeId) || stores[0];
  const meta = resolveExpenseMeta(expense, expenseCategories);
  const status = expense.status || 'paid';
  const paidAmount = expense.paidAmount ?? (status === 'unpaid' ? 0 : expense.amount);
  const remaining = Math.max(0, expense.amount - paidAmount);
  const paidPct =
    expense.amount > 0 ? Math.min(100, Math.round((paidAmount / expense.amount) * 100)) : 100;

  const openPayModal = () => {
    setPayAmount(String(remaining));
    setPayMethod(expense.paymentMethod);
    setPayNote('');
    setPayOpen(true);
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(payAmount.replace(/\D/g, ''));
    if (!numeric || numeric <= 0) return;
    payExpenseRemaining({
      expenseId: expense.id,
      amount: numeric,
      method: payMethod,
      note: payNote.trim() || undefined,
    });
    setPayOpen(false);
  };

  const openEditModal = () => {
    setEditTitle(expense.title);
    setEditNote(expense.note || '');
    setEditDueDate(expense.dueDateLabel || '');
    setEditOpen(true);
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTitle.trim()) return;
    updateExpenseItem(expense.id, {
      title: editTitle.trim(),
      note: editNote.trim() || undefined,
      dueDateLabel: editDueDate.trim() || undefined,
    });
    setEditOpen(false);
  };

  const handleConfirmDelete = () => {
    deleteExpense(expense.id);
    setDeleteOpen(false);
    goBack();
  };

  const historyList = expense.paymentHistory ?? [];
  const auditList = expense.auditTimeline ?? [
    {
      id: 'default-ea',
      title: 'Xarajat tizimda qayd etildi',
      subtitle: `${formatSum(expense.amount)} so‘m • ${meta.name}`,
      actorName: expense.createdByName || 'Ruslan Aliyev',
      dateLabel: expense.dateLabel,
      tone: status === 'paid' ? ('emerald' as const) : ('amber' as const),
    },
  ];

  return (
    <AppShell
      mode="stack"
      title="Xarajat Tafsilotlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-mono font-bold">
          {expense.voucherNumber || '#EXP-2025'}
        </span>
      }
      rightAction={
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Ulashish"
            onClick={() => showToast('Xarajat cheki havolasi nusxalandi', 'share')}
            className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface-variant cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">share</span>
          </button>
          <button
            type="button"
            aria-label="Chop etish"
            onClick={() => showToast('Kassa chiqim orderi chop etishga yuborildi', 'print')}
            className="w-9 h-9 rounded-full bg-surface-container-low dark:bg-slate-800 flex items-center justify-center text-on-surface-variant cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">print</span>
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 pb-16">
        {/* Hero Financial Status Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold ${meta.style.bg} ${meta.style.text}`}
            >
              <span className="material-symbols-outlined text-[16px]">{meta.icon}</span>
              {meta.name}
            </span>

            {status === 'paid' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold">
                <span className="material-symbols-outlined text-[15px]">check_circle</span>
                To‘langan
              </span>
            )}
            {status === 'partial' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 text-xs font-bold">
                <span className="material-symbols-outlined text-[15px]">schedule</span>
                Qisman to‘langan
              </span>
            )}
            {status === 'unpaid' && (
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-xs font-bold">
                <span className="material-symbols-outlined text-[15px]">error</span>
                To‘lanmagan
              </span>
            )}
          </div>

          <div>
            <p className="text-xs text-outline">Umumiy xarajat miqdori</p>
            <div className="text-3xl font-extrabold text-on-surface dark:text-white tracking-tight mt-0.5 tabular-nums">
              {formatSum(expense.amount)}{' '}
              <span className="text-base font-semibold text-primary">so‘m</span>
            </div>
            <h2 className="text-base font-bold text-on-surface dark:text-white mt-2">
              {expense.title}
            </h2>
          </div>

          {/* Progress Bar */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between text-xs font-bold tabular-nums">
              <span className="text-primary flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" />
                To‘langan: {formatSum(paidAmount)} so‘m
              </span>
              <span
                className={`flex items-center gap-1.5 ${
                  remaining > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-outline'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    remaining > 0 ? 'bg-amber-500' : 'bg-surface-container-highest'
                  }`}
                />
                Qoldiq: {formatSum(remaining)} so‘m
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden flex">
              <div
                className="h-full bg-primary transition-all duration-500"
                style={{ width: `${paidPct}%` }}
              />
              {remaining > 0 && (
                <div
                  className="h-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${100 - paidPct}%` }}
                />
              )}
            </div>
            <div className="flex justify-between text-[11px] text-outline tabular-nums">
              <span>{paidPct}% qoplandi</span>
              <span>{100 - paidPct}% qoldi</span>
            </div>
          </div>

          {remaining > 0 && expense.dueDateLabel && (
            <div className="p-3 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-900/50 flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300 flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[19px]">event_upcoming</span>
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Yakuniy to‘lov muddati
                </p>
                <p className="text-xs font-bold text-on-surface dark:text-white">
                  {expense.dueDateLabel}{' '}
                  {expense.dueDaysLabel && (
                    <span className="text-error font-semibold">({expense.dueDaysLabel})</span>
                  )}
                </p>
              </div>
            </div>
          )}
        </section>

        {/* Metadata & Note Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-primary text-[19px]">info</span>
              Xarajat ma’lumotlari
            </h3>
            {expense.isRecurring && (
              <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 text-[11px] font-bold">
                Doimiy reja
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {[
              { icon: 'storefront', label: 'Filial va kassa', value: `${store.name} (${store.branchId})` },
              { icon: 'calendar_today', label: 'Xarajat sanasi', value: expense.dateLabel },
              { icon: 'account_balance_wallet', label: 'To‘lov usuli', value: expense.paymentMethod },
              {
                icon: 'autorenew',
                label: 'Davriylik',
                value: expense.isRecurring
                  ? expense.recurringCycleLabel || 'Takrorlanuvchi'
                  : 'Bir martalik chiqim',
              },
              {
                icon: 'badge',
                label: 'Mas’ul xodim',
                value: `${expense.createdByName || 'Ruslan Aliyev'} (${expense.createdByRole || 'Do‘kon egasi'})`,
              },
              {
                icon: 'confirmation_number',
                label: 'Order raqami',
                value: expense.voucherNumber || '#EXP-2025',
              },
            ].map((row) => (
              <div key={row.label} className="flex items-start gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline flex items-center justify-center shrink-0">
                  <span className="material-symbols-outlined text-[17px]">{row.icon}</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[11px] text-outline block">{row.label}</span>
                  <span className="text-xs font-bold text-on-surface dark:text-white break-words">
                    {row.value}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {expense.note && (
            <div className="p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80">
              <span className="text-[10px] font-bold uppercase tracking-wider text-outline block mb-1">
                Izoh va qayd
              </span>
              <p className="text-xs text-on-surface-variant dark:text-slate-300 leading-relaxed">
                {expense.note}
              </p>
            </div>
          )}
        </section>

        {/* Payment History & Attached Receipt */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[19px]">
                  receipt_long
                </span>
                To‘lovlar tarixi (Audit)
              </h3>
              <span className="text-xs font-bold text-primary tabular-nums">
                {historyList.length} ta amaliyot
              </span>
            </div>

            {historyList.length === 0 ? (
              <div className="p-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs text-outline text-center">
                Hali to‘lov amalga oshirilmagan. To‘lash tugmasi orqali kassa chiqimini kiriting.
              </div>
            ) : (
              <div className="space-y-2.5">
                {historyList.map((trx) => (
                  <div
                    key={trx.id}
                    className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/70 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
                        <span className="material-symbols-outlined text-[18px]">check_circle</span>
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-xs font-bold truncate font-mono">
                            {trx.voucherNumber}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-bold">
                            {trx.method}
                          </span>
                        </div>
                        <p className="text-[11px] text-outline truncate mt-0.5">
                          {trx.dateLabel} • {trx.paidByName}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-primary tabular-nums block">
                        +{formatSum(trx.amount)} so‘m
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Attached Receipt & Audit Timeline */}
          <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 border border-surface-container/60 dark:border-slate-800 shadow-sm space-y-4">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-primary text-[19px]">
                    attach_file
                  </span>
                  Biriktirilgan hujjat
                </h3>
              </div>

              {expense.receiptFileName ? (
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                      <span className="material-symbols-outlined text-[20px]">description</span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{expense.receiptFileName}</p>
                      <p className="text-[11px] text-outline">Tasdiqlangan kassa vaucheri</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => setReceiptOpen(true)}
                      aria-label="Ko‘rish"
                      className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">visibility</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        showToast(`${expense.receiptFileName} yuklab olindi`, 'download')
                      }
                      aria-label="Yuklab olish"
                      className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-700 flex items-center justify-center cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[17px]">download</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/60 text-xs text-outline">
                  Ushbu xarajatga kvitansiya fayli biriktirilmagan.
                </div>
              )}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-surface-container/60 dark:border-slate-800">
              <h3 className="text-sm font-bold text-on-surface dark:text-white flex items-center gap-1.5">
                <span className="material-symbols-outlined text-primary text-[19px]">
                  timeline
                </span>
                O‘zgarishlar tarixi
              </h3>
              <div className="relative pl-5 space-y-3.5">
                <div className="absolute left-1.5 top-2 bottom-2 w-0.5 bg-surface-container dark:bg-slate-800" />
                {auditList.map((entry) => (
                  <div key={entry.id} className="relative">
                    <div
                      className={`absolute -left-[18px] top-1 w-2.5 h-2.5 rounded-full ring-4 ring-surface-container-lowest dark:ring-slate-900 ${
                        entry.tone === 'emerald'
                          ? 'bg-emerald-500'
                          : entry.tone === 'amber'
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                      }`}
                    />
                    <p className="text-[11px] text-outline">
                      {entry.dateLabel} • {entry.actorName}
                    </p>
                    <p className="text-xs font-bold text-on-surface dark:text-white">
                      {entry.title}
                    </p>
                    <p className="text-xs text-on-surface-variant dark:text-slate-300">
                      {entry.subtitle}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>

        {/* Bottom Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          {remaining > 0 && (
            <button
              type="button"
              onClick={openPayModal}
              className="flex-1 h-12 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer hover:bg-primary/90"
            >
              <span className="material-symbols-outlined text-[20px]">payments</span>
              Qolgan to‘lovni kiritish ({formatSum(remaining)} so‘m)
            </button>
          )}
          <button
            type="button"
            onClick={openEditModal}
            className="h-12 px-5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">edit</span>
            Ma’lumotlarni tahrirlash
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="h-12 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-error text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">delete</span>
            O‘chirish
          </button>
        </div>
      </div>

      {/* Pay Remaining Modal */}
      {payOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Qolgan to‘lovni kiritish</h3>
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">
                  To‘lov summasi (maks: {formatSum(remaining)} so‘m)
                </label>
                <input
                  type="number"
                  required
                  max={remaining}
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
                placeholder="To‘lov izohi (ixtiyoriy)"
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setPayOpen(false)}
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

      {/* Edit Modal */}
      {editOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Xarajatni tahrirlash</h3>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Xarajat nomi</label>
                <input
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov muddati</label>
                <input
                  type="text"
                  value={editDueDate}
                  onChange={(e) => setEditDueDate(e.target.value)}
                  placeholder="Masalan: 05 Mart 2025"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Izoh</label>
                <textarea
                  rows={3}
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  className="w-full p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="submit"
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
              >
                Saqlash
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Receipt Preview Modal */}
      {receiptOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setReceiptOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold truncate">{expense.receiptFileName}</h3>
              <button
                type="button"
                onClick={() => setReceiptOpen(false)}
                className="w-8 h-8 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <div className="p-4 rounded-2xl bg-surface-container-low dark:bg-slate-800 font-mono text-xs space-y-2 border border-dashed border-outline/40">
              <div className="text-center font-bold border-b border-outline/30 pb-2">
                OLIBKEL KASSA CHIQIM ORDERI
              </div>
              <div className="flex justify-between">
                <span>Order:</span>
                <span>{expense.voucherNumber || '#EXP'}</span>
              </div>
              <div className="flex justify-between">
                <span>Filial:</span>
                <span>{store.name}</span>
              </div>
              <div className="flex justify-between">
                <span>Sana:</span>
                <span>{expense.dateLabel}</span>
              </div>
              <div className="flex justify-between font-bold pt-1 border-t border-outline/30">
                <span>Summa:</span>
                <span>{formatSum(expense.amount)} so‘m</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReceiptOpen(false)}
              className="w-full h-10 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer"
            >
              Yopish
            </button>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/60 text-error flex items-center justify-center">
              <span className="material-symbols-outlined text-[24px]">delete_forever</span>
            </div>
            <div>
              <h3 className="text-base font-bold">Xarajatni o‘chirishni tasdiqlang</h3>
              <p className="text-xs text-outline mt-1">
                "{expense.title}" ({formatSum(expense.amount)} so‘m) yozuvi tizimdan olib
                tashlanadi.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer"
              >
                O‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
