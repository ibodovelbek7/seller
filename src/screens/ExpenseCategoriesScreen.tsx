import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { ExpenseAnalyticsDto, expensesApi } from '../services/expensesApi';
import { ExpenseCategoryItem } from '../types';
import {
  CategoryTone,
  formatMonthLabelUz,
  getTashkentMonthKey,
  TONE_STYLES,
} from '../utils/expenseMeta';

const ICON_CHOICES = [
  'receipt_long',
  'home_work',
  'bolt',
  'badge',
  'campaign',
  'build',
  'local_shipping',
  'inventory_2',
  'local_cafe',
  'directions_car',
  'cleaning_services',
  'storefront',
];

const TONE_CHOICES: { id: CategoryTone; label: string }[] = [
  { id: 'emerald', label: 'Zumrad' },
  { id: 'blue', label: 'Ko‘k' },
  { id: 'purple', label: 'Binafsha' },
  { id: 'amber', label: 'Oltin' },
  { id: 'rose', label: 'Apelsin' },
  { id: 'teal', label: 'Feruza' },
  { id: 'indigo', label: 'Indigo' },
  { id: 'slate', label: 'Kulrang' },
];

export const ExpenseCategoriesScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    expenseCategories,
    refreshExpenses,
    addExpenseCategory,
    updateExpenseCategory,
    deleteExpenseCategory,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const currentMonthKey = getTashkentMonthKey();

  const [search, setSearch] = useState('');
  const [analytics, setAnalytics] = useState<ExpenseAnalyticsDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<ExpenseCategoryItem | null>(null);
  const [formName, setFormName] = useState('');
  const [formIcon, setFormIcon] = useState('receipt_long');
  const [formTone, setFormTone] = useState<CategoryTone>('emerald');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ExpenseCategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategoriesAndTotals = useCallback(async () => {
    if (!store?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [, analyticsRes] = await Promise.all([
        refreshExpenses(store.id),
        expensesApi.getAnalytics(store.id, { period: 'month' }),
      ]);
      setAnalytics(analyticsRes);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Kategoriyalarni yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [store?.id, refreshExpenses]);

  useEffect(() => {
    void loadCategoriesAndTotals();
  }, [loadCategoriesAndTotals]);

  const statsByCategory = useMemo(() => {
    const map = new Map<string, { sum: number; pct: number }>();
    analytics?.by_category.forEach((row) => {
      map.set(String(row.category_id), { sum: row.amount, pct: row.percentage });
    });
    return map;
  }, [analytics]);

  const filteredCategories = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...expenseCategories]
      .sort((a, b) => a.name.localeCompare(b.name))
      .filter((c) => !q || c.name.toLowerCase().includes(q));
  }, [expenseCategories, search]);

  const openCreate = () => {
    setEditingCat(null);
    setFormName('');
    setFormIcon('receipt_long');
    setFormTone('emerald');
    setModalOpen(true);
  };

  const openEdit = (cat: ExpenseCategoryItem) => {
    setEditingCat(cat);
    setFormName(cat.name);
    setFormIcon(cat.icon || 'receipt_long');
    setFormTone(cat.tone);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) return;
    setSaving(true);
    try {
      const colorHex = TONE_STYLES[formTone].hex;
      if (editingCat) {
        await updateExpenseCategory(editingCat.id, {
          name: formName.trim(),
          icon: formIcon,
          colorHex,
          tone: formTone,
        });
      } else {
        await addExpenseCategory({
          key: 'other',
          name: formName.trim(),
          description: '',
          icon: formIcon,
          colorHex,
          tone: formTone,
        });
      }
      setModalOpen(false);
      await loadCategoriesAndTotals();
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const ok = await deleteExpenseCategory(deleteTarget.id);
      if (ok) {
        setDeleteTarget(null);
        await loadCategoriesAndTotals();
      }
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Xarajat Kategoriyalari"
      rightAction={
        <button
          type="button"
          onClick={openCreate}
          className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
        >
          <span className="material-symbols-outlined text-[17px]">add</span>
          <span className="hidden sm:inline">Yangi toifa</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-20 lg:pb-12">
        {/* Monthly Summary Banner */}
        <div className="rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs text-outline">
              {store?.name || 'Do‘kon'} · {formatMonthLabelUz(currentMonthKey)} xarajatlari
            </div>
            <div className="text-3xl font-extrabold tracking-tight tabular-nums text-on-surface dark:text-white">
              {formatSum(analytics?.total_amount ?? 0)}{' '}
              <span className="text-sm font-medium text-outline">so‘m</span>
            </div>
          </div>
          <div className="text-xs text-outline tabular-nums">
            Jami {expenseCategories.length} ta kategoriya 
          </div>
        </div>

        {error && <ErrorRetryBanner message={error} onRetry={() => void loadCategoriesAndTotals()} />}

        {/* Search */}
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

        {/* Category Cards Grid */}
        {loading && expenseCategories.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : filteredCategories.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-surface-container/60 dark:border-slate-800 space-y-2">
            <span className="material-symbols-outlined text-[32px] text-outline">folder_off</span>
            <p className="text-sm font-bold text-on-surface dark:text-white">
              Kategoriyalar topilmadi
            </p>
            <p className="text-xs text-outline">
              Qidiruv so‘zini o‘zgartiring yoki yangi maxsus kategoriya qo‘shing.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredCategories.map((cat) => {
              const style = TONE_STYLES[cat.tone];
              const stats = statsByCategory.get(cat.id) || { sum: 0, pct: 0 };
              return (
                <div
                  key={cat.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/60 dark:border-slate-800 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${style.bg} ${style.text}`}
                        style={
                          cat.colorHex
                            ? { backgroundColor: `${cat.colorHex}1A`, color: cat.colorHex }
                            : undefined
                        }
                      >
                        <span className="material-symbols-outlined text-[23px]">{cat.icon}</span>
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {cat.name}
                        </h3>
                        <p className="text-[11px] text-outline mt-0.5">
                          {cat.isSystem ? 'Asosiy kategoriya' : 'Maxsus kategoriya'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEdit(cat)}
                        title="Tahrirlash"
                        className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline hover:text-primary flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">edit</span>
                      </button>
                      {!cat.isSystem && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cat)}
                        title="O‘chirish"
                        className="w-8 h-8 rounded-lg bg-surface-container-low dark:bg-slate-800 text-outline hover:text-error flex items-center justify-center cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-[17px]">delete</span>
                      </button>
                      )}
                    </div>
                  </div>

                  <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between text-xs">
                    <div>
                      <span className="text-[11px] text-outline block">Shu oy xarajati</span>
                      <span className="text-sm font-bold text-on-surface dark:text-white tabular-nums">
                        {formatSum(stats.sum)} so‘m
                      </span>
                    </div>
                    <span className="font-bold text-primary tabular-nums">{stats.pct}% ulush</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Info Notice (§10 & §13) */}
        <div className="p-4 rounded-2xl bg-surface-container-low dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800 text-xs text-outline leading-relaxed">
          <strong className="text-on-surface dark:text-white block mb-0.5">
            Tizim va maxsus kategoriyalar qoidasi
          </strong>
          8 ta asosiy kategoriya tizim tomonidan avtomatik yaratiladi: ularni tahrirlash mumkin,
          lekin o‘chirib bo‘lmaydi. Maxsus kategoriyalar esa ularga xarajat yoki takroriy shablon
          bog‘lanmagan bo‘lsa o‘chiriladi.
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
          <span>Yangi kategoriya yaratish</span>
        </button>
      </div>

      {/* Create / Edit Modal */}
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
                {editingCat ? 'Kategoriyani tahrirlash' : 'Yangi kategoriya qo‘shish'}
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
                <label className="text-xs font-semibold block mb-1">Kategoriya nomi *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="Masalan: Kantselyariya yoki Kofe-breyk"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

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
                <label className="text-xs font-semibold block mb-1.5">Rang</label>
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
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: TONE_STYLES[t.id].hex }}
                      />
                      {t.label}
                    </button>
                  ))}
                </div>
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
                disabled={saving}
                className="h-11 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {saving ? 'Saqlanmoqda...' : 'Saqlash'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <h3 className="text-base font-bold">Kategoriyani o‘chirish</h3>
            <p className="text-xs text-outline leading-relaxed">
              "{deleteTarget.name}" kategoriyasini o‘chirmoqchimisiz? Agar u asosiy kategoriya
              bo‘lsa yoki xarajatlar bog‘langan bo‘lsa, tizim o‘chirishga ruxsat bermaydi.
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="h-11 rounded-xl bg-error text-on-error text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                {deleting ? 'O‘chirilmoqda...' : 'O‘chirish'}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
