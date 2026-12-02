import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpenseCategory, ExpenseItem } from '../types';

const CATEGORY_META: Record<
  ExpenseCategory,
  { label: string; icon: string; colorClass: string }
> = {
  rent: {
    label: 'Ijara',
    icon: 'home_work',
    colorClass: 'bg-blue-100 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  salary: {
    label: 'Ish haqi',
    icon: 'badge',
    colorClass: 'bg-purple-100 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  },
  utilities: {
    label: 'Kommunal',
    icon: 'bolt',
    colorClass: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  inventory: {
    label: 'Xaridlar',
    icon: 'shopping_cart',
    colorClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  other: {
    label: 'Boshqa',
    icon: 'receipt',
    colorClass: 'bg-surface-container text-on-surface-variant dark:bg-slate-800 dark:text-slate-300',
  },
};

export const ExpensesScreen: React.FC = () => {
  const { stores, selectedStoreId, expenses, addExpense, deleteExpense } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [catFilter, setCatFilter] = useState<'all' | ExpenseCategory>('all');
  const [search, setSearch] = useState('');
  const [createOpen, setCreateOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('inventory');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<ExpenseItem['paymentMethod']>('Naqd');
  const [note, setNote] = useState('');

  const storeExpenses = useMemo(
    () => expenses.filter((e) => e.storeId === store.id),
    [expenses, store.id]
  );

  const totalSpent = storeExpenses.reduce((acc, e) => acc + e.amount, 0);

  const breakdown = useMemo(() => {
    const keys: ExpenseCategory[] = ['rent', 'inventory', 'salary', 'utilities', 'other'];
    return keys.map((k) => {
      const sum = storeExpenses
        .filter((e) => e.category === k)
        .reduce((acc, e) => acc + e.amount, 0);
      const pct = totalSpent > 0 ? Math.round((sum / totalSpent) * 100) : 0;
      return { key: k, sum, pct, ...CATEGORY_META[k] };
    });
  }, [storeExpenses, totalSpent]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeExpenses.filter((e) => {
      if (catFilter !== 'all' && e.category !== catFilter) return false;
      if (q && !e.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [storeExpenses, catFilter, search]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount.replace(/\D/g, ''));
    if (!title.trim() || !numeric || numeric <= 0) return;
    addExpense({
      storeId: store.id,
      title: title.trim(),
      category,
      amount: numeric,
      paymentMethod: method,
      note: note.trim() || undefined,
    });
    setCreateOpen(false);
    setTitle('');
    setAmount('');
    setNote('');
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘kon Xarajatlari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold">
          {store.branchId}
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="px-3 h-9 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Xarajat qo‘shish</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-12">
        {/* Monthly Summary & Category Bars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between gap-4">
            <div>
              <span className="text-xs text-outline">{store.name} · Shu oy xarajatlari</span>
              <div className="text-3xl font-bold text-on-surface dark:text-white mt-1 tabular-nums">
                {formatSum(totalSpent)} <span className="text-sm font-normal">so‘m</span>
              </div>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 flex items-center justify-between text-xs">
              <span className="text-outline">Jami amaliyotlar soni</span>
              <span className="font-bold">{storeExpenses.length} ta chiqim</span>
            </div>
          </div>

          <div className="lg:col-span-7 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-on-surface dark:text-white">
              Xarajatlar taqsimoti
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {breakdown.map((b) => (
                <div key={b.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[15px] text-primary">
                        {b.icon}
                      </span>
                      {b.label}
                    </span>
                    <span className="font-bold tabular-nums">
                      {formatSum(b.sum)} ({b.pct}%)
                    </span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-surface-container dark:bg-slate-800 overflow-hidden">
                    <div className="h-full bg-primary rounded-full" style={{ width: `${b.pct}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Search & Category Chips */}
        <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Xarajat nomini qidirish..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setCatFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                catFilter === 'all'
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
              }`}
            >
              Barchasi
            </button>
            {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setCatFilter(k)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 cursor-pointer ${
                  catFilter === k
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant border border-surface-container dark:border-slate-800'
                }`}
              >
                {CATEGORY_META[k].label}
              </button>
            ))}
          </div>
        </div>

        {/* Expenses List */}
        <div className="space-y-2.5">
          {filtered.map((exp) => {
            const meta = CATEGORY_META[exp.category];
            return (
              <div
                key={exp.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${meta.colorClass}`}
                  >
                    <span className="material-symbols-outlined text-[20px]">{meta.icon}</span>
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                      {exp.title}
                    </h4>
                    <div className="text-xs text-outline flex items-center gap-2 mt-0.5">
                      <span>{meta.label}</span>
                      <span>·</span>
                      <span>{exp.dateLabel}</span>
                      <span>·</span>
                      <span>{exp.paymentMethod}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 shrink-0">
                  <span className="text-sm font-bold text-error tabular-nums">
                    -{formatSum(exp.amount)} so‘m
                  </span>
                  <button
                    type="button"
                    aria-label="Xarajatni o'chirish"
                    onClick={() => deleteExpense(exp.id)}
                    className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline hover:text-error flex items-center justify-center cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[17px]">delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile Add Button */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add</span>
          <span>Yangi xarajat qo‘shish</span>
        </button>
      </div>

      {/* Add Expense Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">Yangi xarajat kiritish</h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Xarajat nomi *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Masalan: Sabzavot xaridi"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Kategoriya</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(Object.keys(CATEGORY_META) as ExpenseCategory[]).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setCategory(k)}
                      className={`h-9 rounded-xl text-xs font-semibold cursor-pointer ${
                        category === k
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container dark:bg-slate-800'
                      }`}
                    >
                      {CATEGORY_META[k].label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">Summa (so‘m) *</label>
                <input
                  type="number"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="450000"
                  className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <div>
                <label className="text-xs font-semibold block mb-1">To‘lov usuli</label>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['Naqd', 'Karta', 'Hisob raqam'] as ExpenseItem['paymentMethod'][]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`h-9 rounded-xl text-xs font-semibold cursor-pointer ${
                        method === m
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container dark:bg-slate-800'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold cursor-pointer"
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
    </AppShell>
  );
};
