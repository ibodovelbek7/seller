import React, { useEffect, useMemo, useState } from 'react';
import { DEFAULT_FILTERS, useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ProductFilterState } from '../types';
import { isProductLowStock, isProductOutOfStock } from '../utils/productAnalyticsHelpers';

const SORT_OPTIONS: {
  id: ProductFilterState['sortBy'];
  label: string;
  icon: string;
}[] = [
  { id: 'popular', label: 'Eng ko‘p sotilganlar (Ommabop)', icon: 'local_fire_department' },
  { id: 'newest', label: 'Yangi qo‘shilganlar (Avval yangilari)', icon: 'schedule' },
  { id: 'price_asc', label: 'Narx: Avval arzonlari', icon: 'trending_down' },
  { id: 'price_desc', label: 'Narx: Avval qimmatlari', icon: 'trending_up' },
  { id: 'stock_low', label: 'Qoldiq: Avval tugayotganlari', icon: 'production_quantity_limits' },
  { id: 'alphabetical', label: 'Alifbo bo‘yicha (A-Z)', icon: 'sort_by_alpha' },
];

export const ProductFilterModal: React.FC = () => {
  const {
    filterSheetOpen,
    setFilterSheetOpen,
    filters,
    setFilters,
    resetFilters,
    products,
    selectedStoreId,
  } = useApp();

  const [draft, setDraft] = useState<ProductFilterState>(filters);

  useEffect(() => {
    if (filterSheetOpen) {
      setDraft(filters);
    }
  }, [filterSheetOpen, filters]);

  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === selectedStoreId),
    [products, selectedStoreId]
  );

  const categoryOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of storeProducts) {
      if (p.categoryKey && p.category && !map.has(p.categoryKey)) {
        map.set(p.categoryKey, p.category);
      }
    }
    return [
      { key: 'all', label: 'Barchasi' },
      ...Array.from(map.entries()).map(([key, label]) => ({ key, label })),
    ];
  }, [storeProducts]);

  const matchingCount = useMemo(() => {
    return storeProducts.filter((p) => {
      if (!draft.categories.includes('all') && !draft.categories.includes(p.categoryKey)) {
        return false;
      }
      if (draft.status === 'active' && !p.isActive) return false;
      if (draft.status === 'inactive' && p.isActive) return false;
      if (draft.stockLevel === 'in_stock' && (isProductOutOfStock(p) || isProductLowStock(p)))
        return false;
      if (draft.stockLevel === 'low_stock' && !isProductLowStock(p)) return false;
      if (draft.stockLevel === 'out_of_stock' && !isProductOutOfStock(p)) return false;

      const finalPrice =
        p.finalPrice !== undefined
          ? p.finalPrice
          : p.discountPercent > 0
          ? Math.round(p.price * (1 - p.discountPercent / 100))
          : p.price;
      if (finalPrice < draft.minPrice) return false;
      if (draft.maxPrice !== DEFAULT_FILTERS.maxPrice && finalPrice > draft.maxPrice) return false;
      if (draft.discountOnly && p.discountPercent <= 0) return false;
      return true;
    }).length;
  }, [storeProducts, draft]);

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (!(draft.categories.length === 1 && draft.categories[0] === 'all')) count++;
    if (draft.status !== 'all') count++;
    if (draft.stockLevel !== 'all') count++;
    if (draft.minPrice > 0 || draft.maxPrice < DEFAULT_FILTERS.maxPrice) count++;
    if (draft.discountOnly) count++;
    if (draft.sortBy !== 'popular') count++;
    return count;
  }, [draft]);

  if (!filterSheetOpen) return null;

  const toggleCategory = (key: string) => {
    if (key === 'all') {
      setDraft((prev) => ({ ...prev, categories: ['all'] }));
      return;
    }
    setDraft((prev) => {
      const withoutAll = prev.categories.filter((c) => c !== 'all');
      const exists = withoutAll.includes(key);
      const next = exists ? withoutAll.filter((c) => c !== key) : [...withoutAll, key];
      return { ...prev, categories: next.length === 0 ? ['all'] : next };
    });
  };

  const handleReset = () => {
    setDraft(DEFAULT_FILTERS);
    resetFilters();
  };

  const handleApply = () => {
    setFilters(draft);
    setFilterSheetOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-inverse-surface/50 backdrop-blur-sm">
      <div className="w-full max-w-xl max-h-[92dvh] bg-surface-container-lowest dark:bg-slate-900 rounded-t-[1.75rem] sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Drag Handle */}
        <div className="w-full flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-surface-container-highest dark:bg-slate-700" />
        </div>

        {/* Sheet Header */}
        <div className="px-4 pt-1 pb-3 flex items-center justify-between border-b border-surface-container dark:border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Yopish"
              onClick={() => setFilterSheetOpen(false)}
              className="w-10 h-10 rounded-full flex items-center justify-center bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-100 hover:bg-surface-container-high transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">close</span>
            </button>
            <div>
              <span className="text-[11px] text-primary dark:text-emerald-400 uppercase tracking-wider font-bold block">
                OlibKel Merchant
              </span>
              <h2 className="text-lg font-bold text-on-surface dark:text-white leading-tight">
                Saralash va filtrlash
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleReset}
            className="px-3 py-1.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 hover:bg-secondary-container/60 transition-all text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">restart_alt</span>
            <span>Tozalash</span>
          </button>
        </div>

        {/* Active Filter Counter Strip */}
        <div className="px-4 py-2 bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-300 shrink-0">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
            <span>
              Joriy faol parametrlar:{' '}
              <strong className="text-on-surface dark:text-white">
                {activeFilterCount} ta filtr tanlangan
              </strong>
            </span>
          </div>
          <span className="text-primary dark:text-emerald-400 font-bold tabular-nums">
            {matchingCount} mahsulot
          </span>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-6">
          {/* Section 1: Category Multi-select */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  category
                </span>
                <h3 className="text-base font-semibold text-on-surface dark:text-white">
                  Kategoriya bo‘yicha
                </h3>
              </div>
              <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400">
                Ko‘p tanlovli
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {categoryOptions.map((cat) => {
                const active = draft.categories.includes(cat.key);
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => toggleCategory(cat.key)}
                    className={`px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                      active
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container-high'
                    }`}
                  >
                    {active && <span className="material-symbols-outlined text-[15px]">done</span>}
                    <span>{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 2: Product Status */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                toggle_on
              </span>
              <h3 className="text-base font-semibold text-on-surface dark:text-white">
                Mahsulot holati
              </h3>
            </div>
            <div className="space-y-2">
              {[
                {
                  val: 'all' as const,
                  title: 'Barchasi',
                  desc: '',
                  dot: 'bg-outline',
                },
                {
                  val: 'active' as const,
                  title: 'Faol mahsulotlar',
                  desc: 'Sotuvda ko‘rinadigan va buyurtmaga ochiq',
                  dot: 'bg-primary-container',
                },
                {
                  val: 'inactive' as const,
                  title: 'Nofaol mahsulotlar',
                  desc: 'Vaqtincha to‘xtatilgan yoki menyuda yashiringan',
                  dot: 'bg-error',
                },
              ].map((opt) => (
                <label
                  key={opt.val}
                  className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 hover:bg-surface-container transition cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3">
                    <span className={`w-2.5 h-2.5 rounded-full ${opt.dot}`} />
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-on-surface dark:text-white">
                        {opt.title}
                      </span>
                      {opt.desc && (
                        <span className="text-xs text-on-surface-variant dark:text-slate-400">
                          {opt.desc}
                        </span>
                      )}
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="filter-status"
                    checked={draft.status === opt.val}
                    onChange={() => setDraft((prev) => ({ ...prev, status: opt.val }))}
                    className="w-5 h-5 accent-primary cursor-pointer"
                  />
                </label>
              ))}
            </div>
          </section>

          {/* Section 3: Stock Level */}
          <section className="space-y-2.5">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                inventory_2
              </span>
              <h3 className="text-base font-semibold text-on-surface dark:text-white">
                Ombordagi qoldiq zaxirasi
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                {
                  key: 'all' as const,
                  title: 'Barchasi',
                  sub: 'Hammasi',
                  dot: '',
                  color: 'text-primary',
                },
                {
                  key: 'in_stock' as const,
                  title: 'Mavjud',
                  sub: 'Yetarli zaxira',
                  dot: 'bg-primary',
                  color: 'text-primary',
                },
                {
                  key: 'low_stock' as const,
                  title: 'Kam qolgan',
                  sub: 'Chegaradan kam',
                  dot: 'bg-error',
                  color: 'text-error',
                },
                {
                  key: 'out_of_stock' as const,
                  title: 'Tugagan',
                  sub: '0 dona omborda',
                  dot: 'bg-outline',
                  color: 'text-outline',
                },
              ].map((pill) => {
                const selected = draft.stockLevel === pill.key;
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, stockLevel: pill.key }))}
                    className={`p-3 rounded-xl text-left flex flex-col items-start gap-1 transition-all cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary shadow-sm'
                        : 'bg-surface-container-low dark:bg-slate-800/80 text-on-surface dark:text-slate-100 hover:bg-surface-container'
                    }`}
                  >
                    <div
                      className={`flex items-center gap-1.5 text-xs font-bold ${
                        selected ? 'text-white' : pill.color
                      }`}
                    >
                      {pill.dot ? (
                        <span
                          className={`w-2 h-2 rounded-full ${
                            selected ? 'bg-white' : pill.dot
                          }`}
                        />
                      ) : (
                        <span className="material-symbols-outlined text-[18px]">select_all</span>
                      )}
                      <span>{pill.title}</span>
                    </div>
                    <span
                      className={`text-xs ${
                        selected
                          ? 'text-white/80'
                          : 'text-on-surface-variant dark:text-slate-400'
                      }`}
                    >
                      {pill.sub}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Section 4: Price Range */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  payments
                </span>
                <h3 className="text-base font-semibold text-on-surface dark:text-white">
                  Narx oralig‘i (so‘m)
                </h3>
              </div>
              <span className="text-xs text-primary dark:text-emerald-400 font-bold tabular-nums">
                {formatSum(draft.minPrice)} — {formatSum(draft.maxPrice)} so‘m
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 block mb-1">
                  Dan
                </span>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    min={0}
                    value={draft.minPrice}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        minPrice: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full h-11 pl-3 pr-11 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="absolute right-3 text-xs text-outline">so‘m</span>
                </div>
              </div>
              <div>
                <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 block mb-1">
                  Gacha
                </span>
                <div className="relative flex items-center">
                  <input
                    type="number"
                    min={0}
                    value={draft.maxPrice}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        maxPrice: Math.max(0, Number(e.target.value) || 0),
                      }))
                    }
                    className="w-full h-11 pl-3 pr-11 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                  <span className="absolute right-3 text-xs text-outline">so‘m</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {[
                { label: '20 000 gacha', min: 0, max: 20000 },
                { label: '20 000 — 50 000', min: 20000, max: 50000 },
                { label: '50 000+', min: 50000, max: 150000 },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({ ...prev, minPrice: preset.min, maxPrice: preset.max }))
                  }
                  className="px-3 py-1.5 rounded-full bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-secondary-container/70 transition text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          {/* Section 5: Discount Only Toggle */}
          <section>
            <label className="flex items-center justify-between p-4 rounded-xl bg-surface-container-low dark:bg-slate-800/80 hover:bg-surface-container transition cursor-pointer select-none">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-secondary-container flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[20px]">percent</span>
                </div>
                <div>
                  <div className="text-sm font-semibold text-on-surface dark:text-white">
                    Faqat chegirmadagi mahsulotlar
                  </div>
                  <div className="text-xs text-on-surface-variant dark:text-slate-400">
                    Aksiya va maxsus takliflar
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={draft.discountOnly}
                onChange={(e) => setDraft((prev) => ({ ...prev, discountOnly: e.target.checked }))}
                className="sr-only"
              />
              <span
                className={`relative w-12 h-7 rounded-full transition-colors p-0.5 ${
                  draft.discountOnly ? 'bg-primary' : 'bg-outline-variant dark:bg-slate-700'
                }`}
              >
                <span
                  className={`block w-6 h-6 bg-white rounded-full shadow transition-transform ${
                    draft.discountOnly ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </span>
            </label>
          </section>

          {/* Section 6: Sorting */}
          <section className="space-y-2.5 pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">sort</span>
                <h3 className="text-base font-semibold text-on-surface dark:text-white">
                  Saralash tartibi
                </h3>
              </div>
              <span className="text-[11px] font-bold text-primary dark:text-emerald-400">
                1 ta tanlangan
              </span>
            </div>
            <div className="space-y-1.5">
              {SORT_OPTIONS.map((opt) => {
                const selected = draft.sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, sortBy: opt.id }))}
                    className={`w-full p-3.5 rounded-xl flex items-center justify-between transition-colors cursor-pointer ${
                      selected
                        ? 'bg-surface-container-low dark:bg-slate-800'
                        : 'bg-surface-container-lowest dark:bg-slate-900 hover:bg-surface-container-low/70'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`material-symbols-outlined text-[20px] ${
                          selected ? 'text-primary' : 'text-on-surface-variant dark:text-slate-400'
                        }`}
                      >
                        {opt.icon}
                      </span>
                      <span
                        className={`text-sm text-on-surface dark:text-slate-100 ${
                          selected ? 'font-semibold' : ''
                        }`}
                      >
                        {opt.label}
                      </span>
                    </div>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center ${
                        selected
                          ? 'bg-primary text-on-primary'
                          : 'bg-surface-container dark:bg-slate-800 text-transparent'
                      }`}
                    >
                      <span className="material-symbols-outlined text-[16px]">check</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Sticky Footer Action Bar */}
        <div className="p-4 bg-surface-container-lowest/95 dark:bg-slate-900/95 border-t border-surface-container dark:border-slate-800 flex items-center gap-3 shrink-0 pb-safe">
          <button
            type="button"
            onClick={handleReset}
            className="h-12 px-4 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-100 hover:bg-surface-container-high transition text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            Filtrlarni tozalash
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="flex-1 h-12 px-4 rounded-xl bg-primary hover:bg-primary-container active:scale-[0.98] text-on-primary transition-all text-sm font-bold flex items-center justify-center gap-2 shadow-md cursor-pointer"
          >
            <span>Natijalarni ko‘rish</span>
            <span className="px-2 py-0.5 rounded-full bg-on-primary/20 text-on-primary font-bold text-xs tabular-nums">
              {matchingCount} ta
            </span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </div>
  );
};
