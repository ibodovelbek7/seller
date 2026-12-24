import React, { useMemo, useRef, useState } from 'react';
import { ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton } from '../components/Skeleton';
import { DEFAULT_FILTERS, useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage } from '../services/apiClient';
import { productsApi } from '../services/productsApi';
import { Product } from '../types';
import { isProductLowStock, isProductOutOfStock } from '../utils/productAnalyticsHelpers';
import { getModerationBadgeMeta } from '../utils/productHelpers';

type QuickChip =
  | 'all'
  | 'active'
  | 'low_stock'
  | 'out_of_stock'
  | 'pending'
  | 'inactive'
  | `cat:${string}`;

export const ProductsScreen: React.FC = () => {
  const {
    stores,
    storesLoading,
    storesError,
    selectedStoreId,
    selectStore,
    products,
    productsLoading,
    productsError,
    filters,
    setFilterSheetOpen,
    openQuickStock,
    toggleProductActive,
    toggleProductInStock,
    refreshProducts,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const [search, setSearch] = useState('');
  const [activeChip, setActiveChip] = useState<QuickChip>('all');
  const [auditMode, setAuditMode] = useState(false);
  const [scannerModalOpen, setScannerModalOpen] = useState(false);
  const [csvUploading, setCsvUploading] = useState(false);
  const [csvDownloading, setCsvDownloading] = useState(false);
  const [togglingStockId, setTogglingStockId] = useState<string | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  const storeProducts = useMemo(
    () => (currentStore ? products.filter((p) => p.storeId === currentStore.id) : []),
    [products, currentStore]
  );

  const dynamicCategories = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const p of storeProducts) {
      if (!p.categoryKey || !p.category) continue;
      const existing = map.get(p.categoryKey);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(p.categoryKey, { key: p.categoryKey, label: p.category, count: 1 });
      }
    }
    return Array.from(map.values()).slice(0, 8);
  }, [storeProducts]);

  const counts = useMemo(() => {
    const active = storeProducts.filter((p) => p.isActive && !isProductOutOfStock(p)).length;
    const lowStock = storeProducts.filter((p) => isProductLowStock(p)).length;
    const outOfStock = storeProducts.filter((p) => isProductOutOfStock(p)).length;
    const pending = storeProducts.filter(
      (p) => p.moderationStatus === 'pending' || p.moderationStatus === 'rejected'
    ).length;
    const inactive = storeProducts.filter((p) => !p.isActive).length;
    return {
      all: storeProducts.length,
      active,
      lowStock,
      outOfStock,
      pending,
      inactive,
    };
  }, [storeProducts]);

  const hasCustomSheetFilters = useMemo(() => {
    return (
      !(filters.categories.length === 1 && filters.categories[0] === 'all') ||
      filters.status !== DEFAULT_FILTERS.status ||
      filters.stockLevel !== DEFAULT_FILTERS.stockLevel ||
      filters.minPrice !== DEFAULT_FILTERS.minPrice ||
      filters.maxPrice !== DEFAULT_FILTERS.maxPrice ||
      filters.discountOnly !== DEFAULT_FILTERS.discountOnly ||
      filters.sortBy !== DEFAULT_FILTERS.sortBy
    );
  }, [filters]);

  const getFinalPrice = (p: Product) =>
    p.finalPrice !== undefined
      ? p.finalPrice
      : p.discountPercent > 0
      ? Math.round(p.price * (1 - p.discountPercent / 100))
      : p.price;

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = storeProducts.filter((p) => {
      if (q) {
        const matchesQuery =
          p.name.uz.toLowerCase().includes(q) ||
          p.name.ru.toLowerCase().includes(q) ||
          p.sku.toLowerCase().includes(q) ||
          p.barcode.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q);
        if (!matchesQuery) return false;
      }

      if (activeChip === 'active' && !(p.isActive && !isProductOutOfStock(p))) return false;
      if (activeChip === 'low_stock' && !isProductLowStock(p)) return false;
      if (activeChip === 'out_of_stock' && !isProductOutOfStock(p)) return false;
      if (
        activeChip === 'pending' &&
        p.moderationStatus !== 'pending' &&
        p.moderationStatus !== 'rejected'
      ) {
        return false;
      }
      if (activeChip === 'inactive' && p.isActive) return false;
      if (activeChip.startsWith('cat:')) {
        const targetKey = activeChip.slice(4);
        if (p.categoryKey !== targetKey) return false;
      }

      if (!filters.categories.includes('all') && !filters.categories.includes(p.categoryKey)) {
        return false;
      }
      if (filters.status === 'active' && !p.isActive) return false;
      if (filters.status === 'inactive' && p.isActive) return false;
      if (filters.stockLevel === 'in_stock' && (isProductOutOfStock(p) || isProductLowStock(p)))
        return false;
      if (filters.stockLevel === 'low_stock' && !isProductLowStock(p)) return false;
      if (filters.stockLevel === 'out_of_stock' && !isProductOutOfStock(p)) return false;

      const finalPrice = getFinalPrice(p);
      if (finalPrice < filters.minPrice) return false;
      if (filters.maxPrice !== DEFAULT_FILTERS.maxPrice && finalPrice > filters.maxPrice) {
        return false;
      }
      if (filters.discountOnly && p.discountPercent <= 0) return false;

      return true;
    });

    list = [...list].sort((a, b) => {
      switch (filters.sortBy) {
        case 'newest':
          return Number(b.id) - Number(a.id);
        case 'price_asc':
          return getFinalPrice(a) - getFinalPrice(b);
        case 'price_desc':
          return getFinalPrice(b) - getFinalPrice(a);
        case 'stock_low':
          return a.stock - b.stock;
        case 'alphabetical':
          return a.name.uz.localeCompare(b.name.uz);
        case 'popular':
        default:
          return b.soldCount - a.soldCount || Number(b.id) - Number(a.id);
      }
    });

    return list;
  }, [storeProducts, search, activeChip, filters]);

  const chips: {
    id: QuickChip;
    label: string;
    count: number;
    dotColor?: string;
    pulse?: boolean;
    icon?: string;
    badgeTone?: 'amber' | 'error';
  }[] = [
    { id: 'all', label: 'Barchasi', count: counts.all },
    { id: 'active', label: 'Faol', count: counts.active, dotColor: 'bg-primary' },
    {
      id: 'low_stock',
      label: 'Zaxira kam',
      count: counts.lowStock,
      dotColor: 'bg-amber-500',
      pulse: true,
      badgeTone: 'amber',
    },
    {
      id: 'out_of_stock',
      label: 'Stop-list / Tugagan',
      count: counts.outOfStock,
      dotColor: 'bg-error',
      badgeTone: 'error',
    },
    ...(counts.pending > 0
      ? [
          {
            id: 'pending' as QuickChip,
            label: 'Moderatsiya',
            count: counts.pending,
            dotColor: 'bg-amber-500',
            badgeTone: 'amber' as const,
          },
        ]
      : []),
    { id: 'inactive', label: 'Nofaol', count: counts.inactive },
    ...dynamicCategories.map((cat) => ({
      id: `cat:${cat.key}` as QuickChip,
      label: cat.label,
      count: cat.count,
      icon: 'category',
    })),
  ];

  const handleToggleAudit = () => {
    const next = !auditMode;
    setAuditMode(next);
    showToast(
      next
        ? 'Taftish rejimi yoqildi: har bir mahsulot qoldig‘ini tezkor tekshiring'
        : 'Taftish rejimi yakunlandi',
      'inventory'
    );
  };

  const handleCsvExport = async () => {
    if (!currentStore) return;
    setCsvDownloading(true);
    try {
      await productsApi.downloadCsv(Number(currentStore.id));
      showToast('CSV fayl yuklab olindi', 'download');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'CSV eksportda xatolik'), 'error');
    } finally {
      setCsvDownloading(false);
    }
  };

  const handleCsvUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !currentStore) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      showToast('Faqat .csv formatidagi fayl yuklash mumkin', 'error');
      return;
    }
    setCsvUploading(true);
    try {
      const res = await productsApi.uploadCsv(Number(currentStore.id), file);
      const okCount = Number(res?.success_count ?? 0);
      const errCount = Number(res?.error_count ?? 0);
      if (errCount > 0) {
        const firstErr = Array.isArray(res?.errors) && res.errors[0] ? ` (${res.errors[0]})` : '';
        showToast(
          `CSV import: ${okCount} ta qo‘shildi, ${errCount} ta xato${firstErr}`,
          'warning'
        );
      } else {
        showToast(`CSV import: ${okCount} ta mahsulot qo‘shildi`, 'check_circle');
      }
      await refreshProducts(currentStore.id);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'CSV faylni yuklab bo‘lmadi'), 'error');
    } finally {
      setCsvUploading(false);
    }
  };

  const handleQuickToggleInStock = async (product: Product) => {
    setTogglingStockId(product.id);
    try {
      await toggleProductInStock(product.id, !product.inStock);
    } finally {
      setTogglingStockId(null);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Do‘kon mahsulotlari"
      rightAction={
        <button
          type="button"
          aria-label="Mahsulot qo‘shish"
          onClick={() => navigate('add-product')}
          className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center text-primary hover:bg-secondary-container/40 transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[24px]">add</span>
        </button>
      }
    >
      <div className="flex flex-col gap-4 pb-24">
        {/* Search & Barcode Scan Header */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-outline text-[20px]">
              search
            </span>
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mahsulot nomi yoki shtrix-kod..."
              className="w-full h-12 pl-10 pr-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-on-surface dark:text-white text-sm shadow-sm outline-none placeholder:text-outline transition-all focus:ring-2 focus:ring-primary/40"
            />
            <button
              type="button"
              aria-label="Shtrix-kod skanerlash"
              onClick={() => setScannerModalOpen(true)}
              className="absolute right-1 top-1/2 -translate-y-1/2 w-10 h-10 rounded-lg flex items-center justify-center text-primary hover:bg-secondary-container/30 active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">barcode_scanner</span>
            </button>
          </div>

          <button
            type="button"
            aria-label="Filtrlar"
            onClick={() => setFilterSheetOpen(true)}
            className="w-12 h-12 rounded-xl bg-surface-container-lowest dark:bg-slate-900 shadow-sm flex items-center justify-center text-on-surface dark:text-slate-100 hover:bg-surface-container dark:hover:bg-slate-800 active:scale-95 transition-all relative cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">tune</span>
            {hasCustomSheetFilters && (
              <span className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-primary ring-2 ring-surface-container-lowest dark:ring-slate-900" />
            )}
          </button>
        </div>

        {/* Horizontally Scrollable Status & Dynamic Category Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5 -mx-4 px-4 lg:mx-0 lg:px-0">
          {chips.map((chip) => {
            const isSelected = activeChip === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => setActiveChip(chip.id)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold shrink-0 shadow-sm active:scale-95 transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container dark:hover:bg-slate-800'
                }`}
              >
                {chip.dotColor && (
                  <span
                    className={`w-2 h-2 rounded-full ${chip.dotColor} ${
                      chip.pulse ? 'animate-pulse' : ''
                    }`}
                  />
                )}
                {chip.icon && (
                  <span
                    className={`material-symbols-outlined text-[16px] ${
                      isSelected ? 'text-on-primary' : 'text-outline'
                    }`}
                  >
                    {chip.icon}
                  </span>
                )}
                <span>{chip.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold tabular-nums ${
                    isSelected
                      ? 'bg-white/20 text-white'
                      : chip.badgeTone === 'amber'
                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                      : chip.badgeTone === 'error'
                      ? 'bg-error-container text-on-error-container dark:bg-red-950/60 dark:text-red-300'
                      : 'text-outline dark:text-slate-400'
                  }`}
                >
                  {chip.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Store Summary Banner & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-gradient-to-r from-surface-container-low to-secondary-container/20 dark:from-slate-900 dark:to-emerald-950/40 shadow-sm border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center text-primary shrink-0">
              <span className="material-symbols-outlined text-[20px]">store</span>
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <select
                  aria-label="Do‘konni tanlang"
                  value={currentStore?.id || ''}
                  onChange={(e) => selectStore(e.target.value)}
                  className="bg-transparent font-bold text-sm text-on-surface dark:text-white focus:outline-none cursor-pointer pr-1"
                >
                  {stores.map((s) => (
                    <option key={s.id} value={s.id} className="text-slate-900">
                      {s.name}
                    </option>
                  ))}
                </select>
                {currentStore && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      currentStore.isPaused
                        ? 'bg-error-container text-on-error-container'
                        : 'bg-primary/15 text-primary dark:bg-emerald-900/50 dark:text-emerald-300'
                    }`}
                  >
                    {currentStore.isPaused ? 'Pauzada' : 'Ochiq'}
                  </span>
                )}
              </div>
              <span className="text-xs text-on-surface-variant dark:text-slate-400">
                Jami {counts.all} ta mahsulot ·{' '}
                <strong className="text-amber-700 dark:text-amber-400 font-semibold">
                  {counts.lowStock} ta kam
                </strong>
                {counts.outOfStock > 0 && ` · ${counts.outOfStock} ta tugagan`}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => navigate('master-catalog', { storeId: currentStore?.id })}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-primary/10 text-primary hover:bg-primary/15"
            >
              <span className="material-symbols-outlined text-[16px]">library_books</span>
              <span>Master katalog</span>
            </button>

            <button
              type="button"
              onClick={() => navigate('warehouse', { storeId: currentStore?.id })}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-secondary-container/70 text-on-secondary-container hover:bg-secondary-container"
            >
              <span className="material-symbols-outlined text-[16px]">warehouse</span>
              <span>Ombor</span>
            </button>

            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={(e) => void handleCsvUpload(e)}
            />
            <button
              type="button"
              disabled={csvUploading}
              onClick={() => csvInputRef.current?.click()}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-white disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">upload_file</span>
              <span>{csvUploading ? 'Yuklanmoqda...' : 'CSV Import'}</span>
            </button>

            <button
              type="button"
              disabled={csvDownloading}
              onClick={() => void handleCsvExport()}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-white disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[16px]">download</span>
              <span>{csvDownloading ? 'Yuklanmoqda...' : 'CSV Eksport'}</span>
            </button>

            <button
              type="button"
              disabled={productsLoading || !currentStore}
              onClick={() => void refreshProducts(currentStore?.id)}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-white disabled:opacity-50"
            >
              <span
                className={`material-symbols-outlined text-[16px] ${
                  productsLoading ? 'animate-spin' : ''
                }`}
              >
                refresh
              </span>
              <span>{productsLoading ? 'Yangilanmoqda...' : 'Yangilash'}</span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudit}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer ${
                auditMode
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-800 text-primary dark:text-emerald-400 hover:bg-white'
              }`}
            >
              <span className="material-symbols-outlined text-[16px]">sync_alt</span>
              <span>{auditMode ? 'Taftish faol' : 'Taftish'}</span>
            </button>
          </div>
        </div>

        {/* Audit Mode Helper Strip */}
        {auditMode && (
          <div className="px-4 py-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[18px] text-amber-600">
                fact_check
              </span>
              <span className="font-medium">
                Ombor taftishi yoqilgan — har bir mahsulot qoldig‘ini bosing va darhol yangilang.
              </span>
            </div>
            <button
              type="button"
              onClick={handleToggleAudit}
              className="font-bold underline shrink-0 cursor-pointer"
            >
              Tugatish
            </button>
          </div>
        )}

        {(productsError || storesError) && (
          <ErrorRetryBanner
            message={productsError || storesError || 'Mahsulotlarni yuklashda xatolik'}
            onRetry={() => void refreshProducts(currentStore?.id)}
          />
        )}

        {/* Products Feed */}
        {(productsLoading || storesLoading) && storeProducts.length === 0 ? (
          <CardGridSkeleton count={4} />
        ) : filteredProducts.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center shadow-sm flex flex-col items-center gap-3">
            <div className="w-14 h-14 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center text-outline">
              <span className="material-symbols-outlined text-[28px]">inventory_2</span>
            </div>
            <div>
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                {storeProducts.length === 0 ? 'Mahsulotlar topilmadi' : 'Mos mahsulot topilmadi'}
              </h3>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-1">
                {storeProducts.length === 0
                  ? 'Tanlangan do‘kon uchun mahsulotlar yuklanmadi yoki hali qo‘shilmagan.'
                  : 'Qidiruv so‘zini o‘zgartiring yoki filtrlarni tozalang.'}
              </p>
            </div>
            <div className="flex items-center gap-2 mt-1">
              {storeProducts.length === 0 ? (
                <button
                  type="button"
                  onClick={() => void refreshProducts(currentStore?.id)}
                  className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Yangilash
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setActiveChip('all');
                  }}
                  className="px-4 py-2 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Tozalash
                </button>
              )}
              <button
                type="button"
                onClick={() => navigate('add-product')}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold cursor-pointer"
              >
                + Yangi mahsulot
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {filteredProducts.map((product) => {
              const isOut = isProductOutOfStock(product);
              const isLow = isProductLowStock(product);
              const finalPrice = getFinalPrice(product);
              const modBadge = getModerationBadgeMeta(product.moderationStatus);
              const isStopListed = !product.inStock;

              return (
                <div
                  key={product.id}
                  className={`relative bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 shadow-sm flex flex-col justify-between gap-3 border border-surface-container/60 dark:border-slate-800 transition-all ${
                    isOut ? 'opacity-90' : 'hover:shadow-md'
                  }`}
                >
                  <div className="flex gap-3">
                    <div
                      onClick={() => navigate('edit-product', { productId: product.id })}
                      className="relative w-[76px] h-[76px] shrink-0 rounded-xl overflow-hidden bg-surface-container dark:bg-slate-800 cursor-pointer"
                    >
                      <SafeImage
                        src={product.images[0]}
                        alt={product.name.uz}
                        className={`w-full h-full object-cover ${
                          isOut ? 'grayscale contrast-75' : ''
                        }`}
                        fallbackIcon="fastfood"
                      />
                      {product.discountPercent > 0 && !isOut && (
                        <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-error text-on-error text-[10px] font-bold tracking-tight">
                          -{product.discountPercent}%
                        </span>
                      )}
                      {isOut ? (
                        <div className="absolute inset-0 bg-inverse-surface/45 flex items-center justify-center">
                          <span className="text-[10px] text-white font-bold bg-error/90 px-1.5 py-0.5 rounded">
                            {isStopListed ? 'Stop-list' : 'Tugadi'}
                          </span>
                        </div>
                      ) : (
                        <span
                          className={`absolute bottom-1 right-1 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-900 ${
                            !product.isActive
                              ? 'bg-outline'
                              : isLow
                              ? 'bg-amber-500'
                              : 'bg-primary'
                          }`}
                        />
                      )}
                    </div>

                    <div className="flex flex-col flex-1 min-w-0 justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1.5 flex-wrap">
                          <span className="text-[11px] font-semibold text-outline dark:text-slate-400 uppercase tracking-wider truncate">
                            {product.category}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {product.productType === 'set' && (
                              <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">
                                SET
                              </span>
                            )}
                            {product.hasVariations && (product.variationsCount ?? 0) > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-secondary-container/70 text-on-secondary-container text-[10px] font-semibold">
                                {product.variationsCount} var.
                              </span>
                            )}
                            {product.moderationStatus !== 'approved' && (
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                                  modBadge.tone === 'red'
                                    ? 'bg-error-container text-on-error-container'
                                    : modBadge.tone === 'amber'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300'
                                    : 'bg-surface-container text-on-surface-variant'
                                }`}
                              >
                                {modBadge.label}
                              </span>
                            )}
                          </div>
                        </div>
                        <h3
                          onClick={() => navigate('edit-product', { productId: product.id })}
                          className="text-[15px] font-semibold text-on-surface dark:text-white truncate mt-0.5 cursor-pointer hover:text-primary transition-colors"
                        >
                          {product.name.uz}
                        </h3>
                        {product.moderationStatus === 'rejected' && product.rejectionReason && (
                          <p className="text-[11px] text-error truncate mt-0.5">
                            Sabab: {product.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex items-baseline justify-between gap-2 mt-1">
                        <div className="flex items-baseline gap-1.5">
                          <span
                            className={`text-[15px] font-bold tabular-nums ${
                              isOut
                                ? 'text-outline dark:text-slate-400'
                                : 'text-primary dark:text-emerald-400'
                            }`}
                          >
                            {formatSum(finalPrice)}{' '}
                            <span className="text-xs font-normal text-outline">so‘m</span>
                          </span>
                          {product.discountPercent > 0 && (
                            <span className="text-xs text-outline line-through tabular-nums">
                              {formatSum(product.price)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-xs text-on-surface-variant dark:text-slate-400 shrink-0">
                          <span className="material-symbols-outlined text-[15px] text-outline">
                            shopping_bag
                          </span>
                          <span className="tabular-nums">{formatSum(product.soldCount)} sotilgan</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Status-Driven Footer Row */}
                  {isOut ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-error-container/25 dark:bg-red-950/40 -mx-3.5 -mb-3.5 p-3 rounded-b-2xl">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-error" />
                        <span className="text-xs font-bold text-error dark:text-red-400 tabular-nums">
                          {product.isStockTracked ? `0 ${product.unit}` : 'Stop-list'}
                        </span>
                        <span className="text-[11px] text-on-error-container dark:text-red-200 bg-error-container dark:bg-red-900/60 px-2 py-0.5 rounded-full font-semibold">
                          {isStopListed ? 'Vaqtincha tugagan' : 'Tugagan'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {isStopListed && (
                          <button
                            type="button"
                            disabled={togglingStockId === product.id}
                            onClick={() => void handleQuickToggleInStock(product)}
                            className="px-2.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-semibold hover:bg-primary-container active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                          >
                            Sotuvga qaytarish
                          </button>
                        )}
                        <label className="flex items-center gap-1.5 cursor-pointer select-none">
                          <span className="text-[11px] font-semibold text-outline dark:text-slate-400">
                            Faol:
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={product.isActive}
                            onClick={() => toggleProductActive(product.id)}
                            className={`relative w-11 h-6 rounded-full transition-colors p-0.5 cursor-pointer ${
                              product.isActive
                                ? 'bg-primary'
                                : 'bg-outline-variant/60 dark:bg-slate-700'
                            }`}
                          >
                            <span
                              className={`block w-5 h-5 bg-white rounded-full shadow-sm transition-transform ${
                                product.isActive ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </label>
                        <button
                          type="button"
                          onClick={() => openQuickStock(product.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-100 text-xs font-semibold hover:bg-surface-container-high active:scale-95 transition-all cursor-pointer"
                        >
                          + Zaxira
                        </button>
                      </div>
                    </div>
                  ) : isLow ? (
                    <div className="flex items-center justify-between gap-2 bg-amber-500/10 dark:bg-amber-950/30 -mx-3.5 -mb-3.5 p-3 rounded-b-2xl">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="material-symbols-outlined text-[18px] text-amber-700 dark:text-amber-400">
                          warning
                        </span>
                        <span className="text-xs font-bold text-amber-900 dark:text-amber-200 tabular-nums">
                          {product.stock} {product.unit} qoldi
                        </span>
                        <span className="text-[11px] text-amber-800 dark:text-amber-200 bg-amber-200/70 dark:bg-amber-900/50 px-2 py-0.5 rounded-full font-semibold shrink-0">
                          Zaxira kam
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={togglingStockId === product.id}
                          onClick={() => void handleQuickToggleInStock(product)}
                          title="Stop-listga olish"
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container-lowest dark:bg-slate-800 text-error text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                        >
                          Stop
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuickStock(product.id)}
                          className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px]">add_circle</span>
                          <span>To‘ldirish</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Tahrirlash"
                          onClick={() => navigate('edit-product', { productId: product.id })}
                          className="w-8 h-8 rounded-lg bg-surface-container-lowest dark:bg-slate-800 text-on-surface dark:text-slate-100 flex items-center justify-center hover:bg-surface-container-high active:scale-95 transition-all shadow-sm cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 bg-surface-container-low/60 dark:bg-slate-800/70 -mx-3.5 -mb-3.5 p-3 rounded-b-2xl">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            product.isActive ? 'bg-primary' : 'bg-outline'
                          }`}
                        />
                        <span className="text-xs font-semibold text-on-surface dark:text-slate-200 tabular-nums">
                          {product.isStockTracked ? `${product.stock} ${product.unit}` : 'Mavjud'}
                        </span>
                        <span
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold ${
                            product.isActive
                              ? 'text-primary bg-primary/10 dark:text-emerald-300 dark:bg-emerald-900/40'
                              : 'text-outline bg-surface-container dark:bg-slate-700'
                          }`}
                        >
                          {product.isActive ? 'Faol' : 'Nofaol'}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={togglingStockId === product.id}
                          onClick={() => void handleQuickToggleInStock(product)}
                          title="Vaqtincha stop-listga olish"
                          className="px-2.5 py-1.5 rounded-lg bg-surface-container dark:bg-slate-700 text-error text-xs font-semibold hover:bg-error-container/40 active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                        >
                          Stop-list
                        </button>
                        <button
                          type="button"
                          onClick={() => openQuickStock(product.id)}
                          className="px-3 py-1.5 rounded-lg bg-surface-container dark:bg-slate-700 text-on-surface dark:text-slate-100 text-xs font-semibold hover:bg-surface-container-high active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[16px] text-outline dark:text-slate-300">
                            inventory_2
                          </span>
                          <span>Qoldiq</span>
                        </button>
                        <button
                          type="button"
                          aria-label="Tahrirlash"
                          onClick={() => navigate('edit-product', { productId: product.id })}
                          className="w-8 h-8 rounded-lg bg-surface-container dark:bg-slate-700 text-on-surface dark:text-slate-100 flex items-center justify-center hover:bg-surface-container-high active:scale-95 transition-all cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[18px]">edit</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Sticky Bottom Quick Create CTA */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-30 bg-surface/90 dark:bg-slate-950/90 backdrop-blur-md px-4 py-3 border-t border-surface-container/60 dark:border-slate-800 pb-safe">
        <div className="max-w-xl mx-auto">
          <button
            type="button"
            onClick={() => navigate('add-product')}
            className="w-full h-12 rounded-2xl bg-primary hover:bg-primary-container text-on-primary text-base font-bold flex items-center justify-center gap-2 shadow-[0_8px_20px_-4px_rgba(0,105,72,0.4)] active:scale-[0.98] transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[22px]">add_circle</span>
            <span>Yangi mahsulot qo‘shish</span>
          </button>
        </div>
      </div>

      {/* Barcode Quick Scan Simulator Modal */}
      {scannerModalOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/60 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[22px]">
                  barcode_scanner
                </span>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Shtrix-kod skaneri
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setScannerModalOpen(false)}
                className="w-9 h-9 rounded-full bg-surface-container dark:bg-slate-800 flex items-center justify-center cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">close</span>
              </button>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Tezkor tekshiruv uchun mahsulot shtrix-kodini tanlang yoki qidiruvga kiriting:
            </p>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {storeProducts.filter((p) => p.barcode).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    setSearch(p.barcode);
                    setScannerModalOpen(false);
                    showToast(`Skanerlandi: ${p.barcode} (${p.name.uz})`, 'qr_code_scanner');
                  }}
                  className="w-full flex items-center justify-between p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors text-left cursor-pointer"
                >
                  <div className="min-w-0 pr-2">
                    <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                      {p.name.uz}
                    </div>
                    <div className="text-[11px] font-mono text-outline mt-0.5">{p.barcode}</div>
                  </div>
                  <span className="text-xs font-bold text-primary shrink-0">Tanlash</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
