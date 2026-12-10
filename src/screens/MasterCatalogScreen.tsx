import React, { useCallback, useEffect, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { productsApi } from '../services/productsApi';
import { MasterProductItem, normalizeMasterProducts } from '../utils/reportNormalizers';

const PAGE_LIMIT = 24;

export const MasterCatalogScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast, refreshProducts } = useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [skip, setSkip] = useState(0);
  const [items, setItems] = useState<MasterProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedMaster, setSelectedMaster] = useState<MasterProductItem | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [inStock, setInStock] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const loadMasterProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const raw = await productsApi.getMasterProducts({
        q: query.trim() || undefined,
        skip,
        limit: PAGE_LIMIT,
      });
      const normalized = normalizeMasterProducts(raw);
      setItems(normalized.items);
      setTotal(normalized.total);
    } catch (err) {
      setError(getReadableErrorMessage(err, 'Master katalog mahsulotlarini yuklab bo‘lmadi'));
    } finally {
      setLoading(false);
    }
  }, [query, skip]);

  useEffect(() => {
    void loadMasterProducts();
  }, [loadMasterProducts]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSkip(0);
    setQuery(searchInput);
  };

  const openImportModal = (item: MasterProductItem) => {
    setSelectedMaster(item);
    setPriceInput(item.suggestedPrice ? String(item.suggestedPrice) : '');
    setDiscountInput('0');
    setInStock(true);
    setImportError(null);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMaster || !store) return;

    const parsedPrice = Number(priceInput.replace(/\s+/g, ''));
    const parsedDiscount = Number(discountInput || '0');
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setImportError('Mahsulot narxini to‘g‘ri kiriting');
      return;
    }
    if (!Number.isFinite(parsedDiscount) || parsedDiscount < 0 || parsedDiscount > 95) {
      setImportError('Chegirma 0% dan 95% gacha bo‘lishi kerak');
      return;
    }

    setImporting(true);
    setImportError(null);
    try {
      await productsApi.createFromMaster({
        master_product_id: selectedMaster.id,
        store_id: Number(store.id),
        price: parsedPrice,
        discount: parsedDiscount,
        in_stock: inStock,
      });
      showToast(`"${selectedMaster.name}" do‘konga qo‘shildi`, 'success');
      setSelectedMaster(null);
      void refreshProducts(store.id);
    } catch (err) {
      setImportError(getReadableErrorMessage(err, 'Mahsulotni do‘konga qo‘shib bo‘lmadi'));
    } finally {
      setImporting(false);
    }
  };

  if (!store) {
    return (
      <AppShell mode="stack" title="Master katalog" subtitle="Do‘kon tanlanmagan">
        <EmptyStateCard
          icon="inventory_2"
          title="Do‘kon topilmadi"
          description="Master katalogdan mahsulot qo‘shish uchun avval do‘kon tanlang."
          actionLabel="Do‘konlar ro‘yxati"
          onAction={() => navigate('stores')}
        />
      </AppShell>
    );
  }

  return (
    <AppShell
      mode="stack"
      title="Master katalog"
      subtitle={`${store.name} • Tayyor mahsulotlar bazasi`}
      rightAction={
        <button
          type="button"
          onClick={() => navigate('add-product', { storeId: store.id })}
          className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 cursor-pointer inline-flex items-center gap-1.5"
        >
          <span className="material-symbols-outlined text-[16px]">add</span>
          <span className="hidden sm:inline">Yangi yaratish</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Search Bar */}
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2.5 bg-surface-container-lowest dark:bg-slate-900 p-3 rounded-2xl border border-surface-container/80 dark:border-slate-800"
        >
          <div className="relative flex-1">
            <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
              search
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Mahsulot nomi, shtrix-kod yoki brend bo‘yicha qidirish..."
              className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="h-11 px-5 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-container transition-colors cursor-pointer"
            >
              Qidirish
            </button>
            {query && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setQuery('');
                  setSkip(0);
                }}
                className="h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface-variant dark:text-slate-300 cursor-pointer"
              >
                Tozalash
              </button>
            )}
          </div>
        </form>

        {error && <ErrorRetryBanner message={error} onRetry={loadMasterProducts} />}

        {loading ? (
          <CardGridSkeleton count={6} />
        ) : items.length === 0 ? (
          <EmptyStateCard
            icon="search_off"
            title="Master katalogda mahsulot topilmadi"
            description="Boshqa kalit so‘z bilan qidirib ko‘ring yoki yangi mahsulotni qo‘lda qo‘shing."
            actionLabel="Yangi mahsulot qo‘shish"
            onAction={() => navigate('add-product', { storeId: store.id })}
          />
        ) : (
          <>
            <div className="flex items-center justify-between text-xs text-on-surface-variant dark:text-slate-400">
              <span className="tabular-nums">
                Topildi: <strong className="text-on-surface dark:text-white">{total}</strong> ta mahsulot
              </span>
              <span>
                Qo‘shish do‘koni: <strong className="text-on-surface dark:text-white">{store.name}</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/80 dark:border-slate-800 flex flex-col justify-between gap-3.5 hover:border-primary/40 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="w-16 h-16 rounded-xl bg-surface-container-low dark:bg-slate-800 overflow-hidden shrink-0 border border-surface-container/70 dark:border-slate-700">
                      <SafeImage
                        src={resolveMediaUrl(item.imageUrl)}
                        alt={item.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-primary truncate">
                        {item.categoryName}
                      </div>
                      <h3 className="text-sm font-bold text-on-surface dark:text-white line-clamp-2 leading-snug mt-0.5">
                        {item.name}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant dark:text-slate-400">
                        {item.barcode && <span className="font-mono">{item.barcode}</span>}
                        <span>• {item.unit}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2.5 border-t border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-2">
                    <div className="text-xs text-on-surface-variant dark:text-slate-400 tabular-nums">
                      {item.suggestedPrice !== null ? (
                        <>
                          Tavsiya:{' '}
                          <strong className="text-on-surface dark:text-white">
                            {formatSum(item.suggestedPrice)}
                          </strong>
                        </>
                      ) : (
                        <span>Narx do‘konda belgilanadi</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => openImportModal(item)}
                      className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">add_shopping_cart</span>
                      <span>Qo‘shish</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            {total > PAGE_LIMIT && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={skip === 0}
                  onClick={() => setSkip((s) => Math.max(0, s - PAGE_LIMIT))}
                  className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Oldingi
                </button>
                <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400 tabular-nums px-2">
                  {Math.floor(skip / PAGE_LIMIT) + 1} / {Math.max(1, Math.ceil(total / PAGE_LIMIT))}
                </span>
                <button
                  type="button"
                  disabled={skip + PAGE_LIMIT >= total}
                  onClick={() => setSkip((s) => s + PAGE_LIMIT)}
                  className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Keyingi
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Import to Store Modal */}
      {selectedMaster && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Do‘konga qo‘shish
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                  {selectedMaster.name} → {store.name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMaster(null)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-outline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {importError && (
              <div className="p-3 rounded-xl bg-error-container/80 text-on-error-container text-xs font-medium">
                {importError}
              </div>
            )}

            <form onSubmit={handleImportSubmit} className="space-y-3.5">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                  Sotuv narxi (so‘m)
                </label>
                <input
                  type="number"
                  min={100}
                  step={100}
                  required
                  value={priceInput}
                  onChange={(e) => setPriceInput(e.target.value)}
                  placeholder="Masalan: 15000"
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                  Chegirma (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={95}
                  value={discountInput}
                  onChange={(e) => setDiscountInput(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
                />
              </div>

              <label className="flex items-center justify-between p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800/70 cursor-pointer">
                <span className="text-xs font-semibold text-on-surface dark:text-white">
                  Sotuvda mavjud (In stock)
                </span>
                <input
                  type="checkbox"
                  checked={inStock}
                  onChange={(e) => setInStock(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
              </label>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedMaster(null)}
                  className="h-10 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={importing}
                  className="h-10 px-5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {importing ? 'Qo‘shilmoqda...' : 'Do‘konga qo‘shish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
