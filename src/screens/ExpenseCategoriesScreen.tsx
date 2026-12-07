import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ExpenseCategory, ExpenseCategoryItem } from '../types';
import { CategoryTone, TONE_STYLES } from '../utils/expenseMeta';

type CatTab = 'all' | 'standard' | 'custom' | 'archived';

const ICON_CHOICES = [
  'sell',
  'local_cafe',
  'directions_car',
  'laptop_mac',
  'home_work',
  'campaign',
  'package_2',
  'build',
  'cleaning_services',
  'local_shipping',
];

const TONE_CHOICES: { id: CategoryTone; label: string }[] = [
  { id: 'emerald', label: 'Zumrad' },
  { id: 'blue', label: 'Ko‘k' },
  { id: 'purple', label: 'Binafsha' },
  { id: 'amber', label: 'Oltin' },
  { id: 'rose', label: 'Pushti' },
  { id: 'teal', label: 'Feruza' },
  { id: 'indigo', label: 'Indigo' },
  { id: 'slate', label: 'Kulrang' },
];

export const ExpenseCategoriesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenses,
    expenseCategories,
    addExpenseCategory,
    updateExpenseCategory,
    toggleExpenseCategoryArchive,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [tab, setTab] = useState<CatTab>('all');
  const [search, setSearch] = useState('');
  const [loadingTab, setLoadingTab] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ExpenseCategoryItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formIcon, setFormIcon] = useState('sell');
  const [formTone, setFormTone] = useState<CategoryTone>('emerald');
  const [formKey, setFormKey] = useState<ExpenseCategory>('other');

  const storeExpenses = useMemo(
    () =>
      expenses.filter(
        (e) => e.storeId === store.id && (e.monthKey || '2025-02') === '2025-02'
      ),
    [expenses, store.id]
  );

  const totalMonthBalance = useMemo(
    () => storeExpenses.reduce((acc, e) => acc + e.amount, 0),
    [storeExpenses]
  );

  const statsByCategory = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    expenseCategories.forEach((c) => map.set(c.id, { sum: 0, count: 0 }));
    storeExpenses.forEach((exp) => {
      const target =
        expenseCategories.find((c) => c.id === exp.categoryId) ||
        expenseCategories.find((c) => c.key === exp.category && !c.isArchived);
      if (target) {
        const cur = map.get(target.id) || { sum: 0, count: 0 };
        cur.sum += exp.amount;
        cur.count += 1;
        map.set(target.id, cur);
      }
    });
    return map;
  }, [expenseCategories, storeExpenses]);

  const counts = useMemo(() => {
    const active = expenseCategories.filter((c) => !c.isArchived);
    return {
      all: active.length,
      standard: active.filter((c) => c.isSystem).length,
      custom: active.filter((c) => !c.isSystem).length,
      archived: expenseCategories.filter((c) => c.isArchived).length,
    };
  }, [expenseCategories]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return expenseCategories.filter((c) => {
      if (tab === 'all' && c.isArchived) return false;
      if (tab === 'standard' && (c.isArchived || !c.isSystem)) return false;
      if (tab === 'custom' && (c.isArchived || c.isSystem)) return false;
      if (tab === 'archived' && !c.isArchived) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [expenseCategories, tab, search]);

  const handleTabChange = (next: CatTab) => {
    setTab(next);
    setLoadingTab(true);
    setTimeout(() => setLoadingTab(false), 160);
  };

  const openCreate = () => {
    setEditingCat(null);
    setFormName('');
    setFormDesc('');
    setFormIcon('sell');
    setFormTone('emerald');
    setFormKey('other');
    setModalOpen(true);
  };

  const openEdit = (cat: ExpenseCategoryItem) => {
    setEditingCat(cat);
    setFormName(cat.name);
    setFormDesc(cat.description);
    setFormIcon(cat.icon);
    setFormTone(cat.tone);
    setFormKey(cat.key);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    if (editingCat) {
      updateExpenseCategory(editingCat.id, {
        name: formName.trim(),
        description: formDesc.trim() || 'Maxsus xarajat toifasi',
        icon: formIcon,
        tone: formTone,
      });
    } else {
      addExpenseCategory({
        key: formKey,
        name: formName.trim(),
        description: formDesc.trim() || 'Do‘kon uchun maxsus xarajat toifasi',
        icon: formIcon,
        tone: formTone,
      });
    }
    setModalOpen(false);
  };

  return (
    <AppShell
      mode="stack"
      title="Xarajat Kategoriyalari"
      headerBadge={
        <span className="px-2.5 py-1 rounded-full bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold">
          {counts.all} ta faol
        </span>
      }
      rightAction={
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3 rounded-full bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer shadow-sm"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Yangi toifa</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Emerald Balance Banner */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-container via-primary to-secondary p-5 text-on-primary shadow-md">
          <div className="absolute -right-6 -bottom-8 w-36 h-36 bg-white/10 rounded-full blur-2xl pointer-events-none" />
          <div className="relative z-10 flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-primary-fixed">
                Oylik Xarajatlar Balansi · {store.name}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-white/15 text-[11px] font-semibold">
                Fevral 2025
              </span>
            </div>
            <div className="text-3xl font-extrabold tracking-tight tabular-nums">
              {formatSum(totalMonthBalance)}{' '}
              <span className="text-sm font-medium opacity-85">so‘m</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-white/85 pt-1">
              <span className="material-symbols-outlined text-[16px]">category</span>
              <span>Jami {counts.all} ta faol toifa</span>
              <span>•</span>
              <span>
                {counts.standard} tizim, {counts.custom} maxsus
              </span>
            </div>
          </div>
        </div>

        {/* Search & Filter Tabs */}
        <div className="space-y-3">
          <div className="relative">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
              search
            </span>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Kategoriyalar bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-10 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-outline hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'all', label: `Barchasi (${counts.all})` },
                { id: 'standard', label: `Standart tizim (${counts.standard})` },
                { id: 'custom', label: `Maxsus toifalar (${counts.custom})` },
                { id: 'archived', label: `Arxivlangan (${counts.archived})` },
              ] as { id: CatTab; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabChange(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition-colors ${
                  tab === item.id
                    ? 'bg-secondary-container text-on-secondary-container shadow-sm'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Category Cards Grid */}
        {loadingTab ? (
          <CardGridSkeleton count={4} />
        ) : filteredCategories.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-surface-container/60 dark:border-slate-800 space-y-2">
            <span className="material-symbols-outlined text-[32px] text-outline">
              folder_off
            </span>
            <p className="text-sm font-bold text-on-surface dark:text-white">
              Bu bo‘limda kategoriyalar topilmadi
            </p>
            <p className="text-xs text-outline">
              Qidiruv so‘zini o‘zgartiring yoki yangi maxsus toifa qo‘shing.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredCategories.map((cat) => {
              const style = TONE_STYLES[cat.tone];
              const stats = statsByCategory.get(cat.id) || { sum: 0, count: 0 };
              return (
                <div
                  key={cat.id}
                  className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 shadow-sm flex flex-col justify-between gap-3 ${
                    cat.isArchived ? 'opacity-80' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                      >
                        <span className="material-symbols-outlined text-[23px]">{cat.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <h3
                          className={`text-sm font-bold text-on-surface dark:text-white truncate ${
                            cat.isArchived ? 'line-through' : ''
                          }`}
                        >
                          {cat.name}
                        </h3>
                        <p className="text-xs text-outline line-clamp-2 mt-0.5">
                          {cat.description}
                        </p>
                        <div className="flex items-center gap-1.5 mt-1.5">
                          {cat.isArchived ? (
                            <span className="px-2 py-0.5 rounded-md bg-rose-50 dark:bg-rose-950/60 text-error text-[10px] font-bold">
                              Arxivlangan
                            </span>
                          ) : cat.isSystem ? (
                            <span className="px-2 py-0.5 rounded-md bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[10px] font-bold">
                              Standart tizim
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-secondary-container text-on-secondary-container text-[10px] font-bold">
                              Maxsus toifa
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {!cat.isArchived && (
                        <button
                          type="button"
                          onClick={() => openEdit(cat)}
                          title="Tahrirlash"
                          className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline hover:text-primary flex items-center justify-center cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[17px]">edit</span>
                        </button>
                      )}
                      {(!cat.isSystem || cat.isArchived) && (
                        <button
                          type="button"
                          onClick={() => toggleExpenseCategoryArchive(cat.id)}
                          title={cat.isArchived ? 'Qayta tiklash' : 'Arxivlash'}
                          className={`h-8 px-2.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-pointer ${
                            cat.isArchived
                              ? 'bg-primary/10 text-primary'
                              : 'bg-surface-container-low dark:bg-slate-800 text-outline hover:text-error'
                          }`}
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            {cat.isArchived ? 'unarchive' : 'archive'}
                          </span>
                          {cat.isArchived && <span>Tiklash</span>}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[11px] text-outline block">Bu oyda xarajat:</span>
                      <span className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                        {formatSum(stats.sum)} so‘m
                      </span>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-surface-container-lowest dark:bg-slate-900 font-semibold tabular-nums">
                      {stats.count} ta tranzaksiya
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Financial Safety Notice */}
        <div className="p-4 rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 flex items-start gap-3">
          <div className="w-8 h-8 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[18px]">verified_user</span>
          </div>
          <div>
            <h4 className="text-xs font-bold text-on-surface dark:text-white">
              Moliyaviy xavfsizlik kafolati
            </h4>
            <p className="text-xs text-outline mt-0.5 leading-relaxed">
              Kategoriyani butunlay o‘chirish o‘rniga arxivlanadi. Bu o‘tgan davrlardagi
              buxgalteriya balansi va hisobotlar mutanosibligini saqlaydi.
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Sticky CTA */}
      <div className="fixed bottom-4 inset-x-4 lg:hidden z-30">
        <button
          type="button"
          onClick={openCreate}
          className="w-full h-12 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">add_circle</span>
          <span>Yangi maxsus kategoriya yaratish</span>
        </button>
      </div>

      {/* Create / Edit Bottom Sheet Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                {editingCat ? 'Kategoriyani tahrirlash' : 'Yangi toifa qo‘shish'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="text-xs font-semibold block mb-1">Toifa nomi *</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Masalan: Kantselyariya yoki Qahva"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              {!editingCat && (
                <div>
                  <label className="text-xs font-semibold block mb-1">Asosiy guruh</label>
                  <select
                    value={formKey}
                    onChange={(e) => setFormKey(e.target.value as ExpenseCategory)}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold outline-none"
                  >
                    <option value="other">Boshqa operatsion xarajatlar</option>
                    <option value="packaging">Qadoqlash materiallari</option>
                    <option value="marketing">Reklama va Marketing</option>
                    <option value="utilities">Kommunal va Servis</option>
                    <option value="inventory">Tovar va Xomashyo</option>
                  </select>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold block mb-1.5">Ikonka</label>
                <div className="flex flex-wrap gap-2">
                  {ICON_CHOICES.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      onClick={() => setFormIcon(ic)}
                      className={`w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer transition-all ${
                        formIcon === ic
                          ? `${TONE_STYLES[formTone].bg} ${TONE_STYLES[formTone].text} ring-2 ring-primary`
                          : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[20px]">{ic}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1.5">Rang temasi</label>
                <div className="flex flex-wrap gap-1.5">
                  {TONE_CHOICES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setFormTone(t.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
                        formTone === t.id
                          ? 'bg-secondary-container text-on-secondary-container ring-1 ring-primary'
                          : 'bg-surface-container-low dark:bg-slate-800 text-outline'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${TONE_STYLES[t.id].dot}`} />
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold block mb-1">Tavsif</label>
                <input
                  type="text"
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  placeholder="Xarajat maqsadi haqida qisqacha..."
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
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
    </AppShell>
  );
};
