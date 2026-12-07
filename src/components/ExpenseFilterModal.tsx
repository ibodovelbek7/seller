import React, { useEffect, useMemo, useState } from 'react';
import { DEFAULT_EXPENSE_FILTERS, useApp } from '../context/AppContext';
import {
  ExpenseCategory,
  ExpenseFilterState,
  ExpensePaymentMethod,
  ExpensePaymentStatus,
} from '../types';
import { filterAndSortExpenses, PAYMENT_METHODS } from '../utils/expenseMeta';

export const ExpenseFilterModal: React.FC = () => {
  const {
    expenseFilterOpen,
    setExpenseFilterOpen,
    expenseFilters,
    setExpenseFilters,
    expenseCategories,
    expenses,
    selectedStoreId,
    staffMembers,
    ownerProfile,
  } = useApp();

  const [draft, setDraft] = useState<ExpenseFilterState>(expenseFilters);

  useEffect(() => {
    if (expenseFilterOpen) {
      setDraft(expenseFilters);
    }
  }, [expenseFilterOpen, expenseFilters]);

  const activeCategories = useMemo(
    () => expenseCategories.filter((c) => !c.isArchived),
    [expenseCategories]
  );

  const staffActors = useMemo(() => {
    const names = new Set<string>([ownerProfile.shortName]);
    staffMembers
      .filter((s) => s.storeId === selectedStoreId)
      .forEach((s) => names.add(s.fullName));
    expenses
      .filter((e) => e.storeId === selectedStoreId && e.createdByName)
      .forEach((e) => names.add(e.createdByName as string));
    return ['all', ...Array.from(names)];
  }, [ownerProfile.shortName, staffMembers, expenses, selectedStoreId]);

  const matchingCount = useMemo(() => {
    const storeExps = expenses.filter((e) => e.storeId === selectedStoreId);
    return filterAndSortExpenses(storeExps, draft).length;
  }, [expenses, selectedStoreId, draft]);

  if (!expenseFilterOpen) return null;

  const toggleCategory = (key: ExpenseCategory) => {
    setDraft((prev) => ({
      ...prev,
      categories: prev.categories.includes(key)
        ? prev.categories.filter((k) => k !== key)
        : [...prev.categories, key],
    }));
  };

  const toggleMethod = (method: ExpensePaymentMethod) => {
    setDraft((prev) => ({
      ...prev,
      paymentMethods: prev.paymentMethods.includes(method)
        ? prev.paymentMethods.filter((m) => m !== method)
        : [...prev.paymentMethods, method],
    }));
  };

  const applyRangePreset = (min: string, max: string) => {
    setDraft((prev) => ({ ...prev, minAmount: min, maxAmount: max }));
  };

  const handleApply = () => {
    setExpenseFilters(draft);
    setExpenseFilterOpen(false);
  };

  const handleReset = () => {
    setDraft(DEFAULT_EXPENSE_FILTERS);
    setExpenseFilters(DEFAULT_EXPENSE_FILTERS);
    setExpenseFilterOpen(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={() => setExpenseFilterOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[88vh] flex flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden"
      >
        {/* Sheet Header */}
        <div className="px-5 pt-4 pb-3 border-b border-surface-container dark:border-slate-800 flex items-center justify-between shrink-0">
          <div>
            <h3 className="text-base font-bold text-on-surface dark:text-white">
              Xarajatlarni filtrlash
            </h3>
            <p className="text-xs text-outline">
              Toifa, summa oralig‘i, to‘lov holati va mas’ul xodim bo‘yicha saralash
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setDraft(DEFAULT_EXPENSE_FILTERS)}
              className="text-xs font-bold text-error px-2.5 py-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              Tozalash
            </button>
            <button
              type="button"
              onClick={() => setExpenseFilterOpen(false)}
              className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* 1. Categories */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              1. Kategoriyalar
            </h4>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setDraft((prev) => ({ ...prev, categories: [] }))}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                  draft.categories.length === 0
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                }`}
              >
                Barchasi
              </button>
              {activeCategories.map((c) => {
                const selected = draft.categories.includes(c.key);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCategory(c.key)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[15px]">{c.icon}</span>
                    {c.name}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 2. Date Range */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              2. Sana oralig‘i
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: 'all' as const, label: 'Barcha sanalar' },
                { id: 'today' as const, label: 'Bugun' },
                { id: 'week' as const, label: 'Oxirgi 7 kun' },
                { id: 'month' as const, label: 'Shu oy (Fevral)' },
                { id: 'prev_month' as const, label: 'O‘tgan oy (Yanvar)' },
                { id: 'custom' as const, label: 'Maxsus oraliq' },
              ].map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, datePreset: d.id }))}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer ${
                    draft.datePreset === d.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
            {draft.datePreset === 'custom' && (
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="date"
                  value={draft.startDate}
                  onChange={(e) => setDraft((prev) => ({ ...prev, startDate: e.target.value }))}
                  className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
                <input
                  type="date"
                  value={draft.endDate}
                  onChange={(e) => setDraft((prev) => ({ ...prev, endDate: e.target.value }))}
                  className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs outline-none"
                />
              </div>
            )}
          </section>

          {/* 3. Amount Range */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              3. Summa oralig‘i (so‘m)
            </h4>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={draft.minAmount}
                onChange={(e) => setDraft((prev) => ({ ...prev, minAmount: e.target.value }))}
                placeholder="Dan (min)"
                className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold tabular-nums outline-none"
              />
              <input
                type="number"
                value={draft.maxAmount}
                onChange={(e) => setDraft((prev) => ({ ...prev, maxAmount: e.target.value }))}
                placeholder="Gacha (max)"
                className="h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-bold tabular-nums outline-none"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: '< 500k', min: '', max: '500000' },
                { label: '500k – 2 mln', min: '500000', max: '2000000' },
                { label: '2 mln – 5 mln', min: '2000000', max: '5000000' },
                { label: '> 5 mln', min: '5000000', max: '' },
              ].map((r) => (
                <button
                  key={r.label}
                  type="button"
                  onClick={() => applyRangePreset(r.min, r.max)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold cursor-pointer tabular-nums ${
                    draft.minAmount === r.min && draft.maxAmount === r.max
                      ? 'bg-secondary-container text-on-secondary-container'
                      : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </section>

          {/* 4. Payment Status */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              4. To‘lov holati
            </h4>
            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'all', label: 'Barchasi' },
                  { id: 'paid', label: 'To‘langan' },
                  { id: 'unpaid', label: 'To‘lanmagan' },
                  { id: 'partial', label: 'Qisman' },
                ] as { id: 'all' | ExpensePaymentStatus; label: string }[]
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, status: s.id }))}
                  className={`py-2 px-2 rounded-xl text-xs font-semibold cursor-pointer ${
                    draft.status === s.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>

          {/* 5. Payment Methods */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              5. To‘lov usuli
            </h4>
            <div className="grid grid-cols-2 gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const checked = draft.paymentMethods.includes(pm.id);
                return (
                  <button
                    key={pm.id}
                    type="button"
                    onClick={() => toggleMethod(pm.id)}
                    className={`p-2.5 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                      checked
                        ? 'bg-secondary-container text-on-secondary-container border-primary'
                        : 'bg-surface-container-low dark:bg-slate-800 border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[17px]">{pm.icon}</span>
                      {pm.label}
                    </span>
                    <span className="material-symbols-outlined text-[17px]">
                      {checked ? 'check_box' : 'check_box_outline_blank'}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. Recurring Filter & 7. Responsible Staff */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
                6. Xarajat turi
              </h4>
              <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800">
                {[
                  { id: 'all' as const, label: 'Barchasi' },
                  { id: 'one_time' as const, label: 'Bir martalik' },
                  { id: 'recurring' as const, label: 'Doimiy' },
                ].map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, recurringFilter: r.id }))}
                    className={`py-1.5 rounded-lg text-[11px] font-bold cursor-pointer ${
                      draft.recurringFilter === r.id
                        ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-sm'
                        : 'text-outline'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
                7. Mas’ul xodim
              </h4>
              <select
                value={draft.createdBy}
                onChange={(e) => setDraft((prev) => ({ ...prev, createdBy: e.target.value }))}
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none cursor-pointer"
              >
                {staffActors.map((actor) => (
                  <option key={actor} value={actor}>
                    {actor === 'all' ? 'Barcha mas’ul xodimlar' : actor}
                  </option>
                ))}
              </select>
            </section>
          </div>

          {/* 8. Sort Order */}
          <section className="space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-outline">
              8. Saralash tartibi
            </h4>
            <div className="grid grid-cols-2 gap-1.5">
              {[
                { id: 'newest' as const, label: 'Eng yangilari' },
                { id: 'oldest' as const, label: 'Eng eskilari' },
                { id: 'amount_desc' as const, label: 'Summa: kattadan kichikka' },
                { id: 'amount_asc' as const, label: 'Summa: kichikdan kattaga' },
              ].map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setDraft((prev) => ({ ...prev, sortBy: s.id }))}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold text-left cursor-pointer ${
                    draft.sortBy === s.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Footer CTA */}
        <div className="p-4 border-t border-surface-container dark:border-slate-800 bg-surface-container-lowest dark:bg-slate-900 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="h-11 px-4 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 h-11 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer tabular-nums shadow-sm"
          >
            <span className="material-symbols-outlined text-[17px]">check</span>
            Filtrlarni qo‘llash ({matchingCount} ta natija)
          </button>
        </div>
      </div>
    </div>
  );
};
