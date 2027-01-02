import { BarcodeCamera } from '../components/BarcodeCamera';
import { BarcodeImage } from '../components/BarcodeImage';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../components/ApiStateNotice';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { AutoWarehouseItemSection } from '../components/products/AutoWarehouseItemSection';
import { CardGridSkeleton } from '../components/Skeleton';
import { useCostGuard } from '../hooks/useCostGuard';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import {
  MenuCategoryDto,
  WarehouseItemDefaultsSpec,
  WarehouseItemSpec,
  WarehouseUnit,
  productsApi,
} from '../services/productsApi';
import { LegacyWarehouseItemDto, warehouseApi } from '../services/warehouseApi';
import {
  AutoWarehouseItemDraft,
  cleanWarehouseItemSpec,
  createDefaultAutoWarehouseDraft,
  draftToWarehouseItemSpec,
  saleUnitToWarehouseUnit,
} from '../utils/productHelpers';
import { findAddedIds, isAlreadyAddedError, markAddedByBarcode } from '../utils/masterCatalog';
import { MasterProductItem, normalizeMasterProducts } from '../utils/reportNormalizers';

const PAGE_LIMIT = 24;
const ALREADY_ADDED_MESSAGE = 'Bu mahsulot avval do‘konga qo‘shilgan.';

type StoreScopeFilter = 'all' | 'shops' | 'restaurant';

interface BulkItemDraft {
  item: MasterProductItem;
  price: string;
  discount: string;
  inStock: boolean;
  warehouseEnabled: boolean;
  warehouseOverridden: boolean;
  warehouseQty: string;
  warehouseCost: string;
}

export const MasterCatalogScreen: React.FC = () => {
  const { stores, selectedStoreId, navigate, showToast, refreshProducts, refreshWarehouse } =
    useApp();
  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const costIsFine = useCostGuard();

  const [searchInput, setSearchInput] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [scopeFilter, setScopeFilter] = useState<StoreScopeFilter>('all');
  const [items, setItems] = useState<MasterProductItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [barcodeNotice, setBarcodeNotice] = useState('');
  const [barcodeSearching, setBarcodeSearching] = useState(false);

  const [menuCategories, setMenuCategories] = useState<MenuCategoryDto[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<LegacyWarehouseItemDto[]>([]);

  // Single import modal state
  const [selectedMaster, setSelectedMaster] = useState<MasterProductItem | null>(null);
  const [priceInput, setPriceInput] = useState('');
  const [discountInput, setDiscountInput] = useState('0');
  const [menuCategoryIdInput, setMenuCategoryIdInput] = useState('');
  const [mxikCodeInput, setMxikCodeInput] = useState('');
  const [customNameInput, setCustomNameInput] = useState('');
  const [customBarcodeInput, setCustomBarcodeInput] = useState('');
  const [inStock, setInStock] = useState(true);
  const [singleWarehouseDraft, setSingleWarehouseDraft] = useState<AutoWarehouseItemDraft>(() =>
    createDefaultAutoWarehouseDraft('dona')
  );
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  // Multi-select bulk import state
  const [selectedIds, setSelectedIds] = useState<Record<number, MasterProductItem>>({});
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkDrafts, setBulkDrafts] = useState<BulkItemDraft[]>([]);
  const [bulkWarehouseEnabled, setBulkWarehouseEnabled] = useState(true);
  const [bulkDefaultQty, setBulkDefaultQty] = useState('0');
  const [bulkDefaultCost, setBulkDefaultCost] = useState('');
  const [bulkDefaultUnit, setBulkDefaultUnit] = useState<WarehouseUnit>('dona');
  const [bulkDefaultMinStock, setBulkDefaultMinStock] = useState('0');
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkError, setBulkError] = useState<string | null>(null);

  useEffect(() => {
    const storeIdNum = Number(store?.id);
    if (!Number.isFinite(storeIdNum) || storeIdNum <= 0) {
      setWarehouseItems([]);
      return;
    }
    let cancelled = false;
    void warehouseApi
      .getLegacyWarehouseItems(storeIdNum)
      .then((res) => {
        if (!cancelled) setWarehouseItems(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setWarehouseItems([]);
      });
    return () => {
      cancelled = true;
    };
  }, [store?.id]);

  useEffect(() => {
    if (!store?.isRestaurant) {
      setMenuCategories([]);
      return;
    }
    let cancelled = false;
    void productsApi
      .getMenuCategories({ is_active: true })
      .then((res) => {
        if (!cancelled) setMenuCategories(Array.isArray(res) ? res : []);
      })
      .catch(() => {
        if (!cancelled) setMenuCategories([]);
      });
    return () => {
      cancelled = true;
    };
  }, [store?.isRestaurant]);

  const storeId = store?.id;
  const loadRequest = useRef(0);

  // A selection belongs to the store it was made for
  useEffect(() => {
    setSelectedIds({});
    setSelectedMaster(null);
    setBulkModalOpen(false);
    setBarcodeNotice('');
  }, [storeId]);

  const isBarcodeAdded = useCallback(
    async (barcode: string) => {
      if (!storeId) return false;
      try {
        await productsApi.getMasterProductByBarcode(barcode, storeId);
        return false;
      } catch (err) {
        return isAlreadyAddedError(err);
      }
    },
    [storeId]
  );

  const unselect = useCallback((ids: number[]) => {
    setSelectedIds((prev) => {
      if (!ids.some((id) => prev[id])) return prev;
      const next = { ...prev };
      for (const id of ids) delete next[id];
      return next;
    });
  }, []);

  const markAdded = useCallback(
    (ids: number[]) => {
      setItems((prev) =>
        prev.map((item) => (ids.includes(item.id) ? { ...item, alreadyAdded: true } : item))
      );
      unselect(ids);
    },
    [unselect]
  );

  const loadMasterProducts = useCallback(async () => {
    const request = ++loadRequest.current;
    setLoading(true);
    setError(null);
    try {
      const raw = await productsApi.getMasterProducts({
        search: query.trim() || undefined,
        store_id: storeId || undefined,
        page,
        limit: PAGE_LIMIT,
        ...(scopeFilter === 'shops' ? { is_shops: true } : {}),
        ...(scopeFilter === 'restaurant' ? { is_restaurant: true } : {}),
      });
      const { page: normalized, barcodeAdded } = await markAddedByBarcode(
        normalizeMasterProducts(raw),
        query,
        isBarcodeAdded
      );
      if (request !== loadRequest.current) return;
      setItems(normalized.items);
      setTotal(normalized.total);
      unselect(normalized.items.filter((item) => item.alreadyAdded).map((item) => item.id));
      setBarcodeNotice(barcodeAdded ? ALREADY_ADDED_MESSAGE : '');
    } catch (err) {
      if (request !== loadRequest.current) return;
      setError(getReadableErrorMessage(err, 'Master katalog mahsulotlarini yuklab bo‘lmadi'));
    } finally {
      if (request === loadRequest.current) setLoading(false);
    }
  }, [query, page, scopeFilter, storeId, isBarcodeAdded, unselect]);

  useEffect(() => {
    void loadMasterProducts();
  }, [loadMasterProducts]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    setQuery(searchInput);
  };

  const handleBarcodeLookup = async (code: string) => {
    if (!store || barcodeSearching) return;
    setBarcodeNotice('');
    setSearchInput(code);
    setBarcodeSearching(true);
    try {
      const dto = await productsApi.getMasterProductByBarcode(code, store.id);
      const normalized = normalizeMasterProducts([dto]);
      if (normalized.items.length > 0) {
        openImportModal(normalized.items[0]);
      } else {
        showToast('Shtrix-kod bo‘yicha master mahsulot topilmadi', 'search_off');
      }
    } catch (err) {
      if (isAlreadyAddedError(err)) {
        // Show the product itself, with its badge
        setScopeFilter('all');
        setPage(1);
        setQuery(code.trim());
        if (query === code.trim() && page === 1 && scopeFilter === 'all') void loadMasterProducts();
      }
      const message = getReadableErrorMessage(err, 'Shtrix-kod bo‘yicha master mahsulot topilmadi');
      setBarcodeNotice(message);
      showToast(message, 'info');
    } finally {
      setBarcodeSearching(false);
    }
  };

  const openImportModal = (item: MasterProductItem) => {
    setSelectedMaster(item);
    setPriceInput(item.suggestedPrice ? String(item.suggestedPrice) : '');
    setDiscountInput('0');
    setMenuCategoryIdInput('');
    setMxikCodeInput('');
    setCustomNameInput('');
    setCustomBarcodeInput('');
    setInStock(true);
    setSingleWarehouseDraft(createDefaultAutoWarehouseDraft(saleUnitToWarehouseUnit(item.unit)));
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

    let warehouseSpec: WarehouseItemSpec;
    try {
      warehouseSpec = draftToWarehouseItemSpec(singleWarehouseDraft);
    } catch (err) {
      setImportError(getReadableErrorMessage(err, 'Ombor ma’lumotlari noto‘g‘ri'));
      return;
    }

    setImporting(true);
    setImportError(null);
    try {
      if (
        warehouseSpec.create &&
        !(await costIsFine(store.id, [
          { name: customNameInput.trim() || selectedMaster.name, cost_price: warehouseSpec.price ?? 0, selling_price: parsedPrice },
        ]))
      )
        return;
      const created = await productsApi.createFromMaster({
        master_product_id: selectedMaster.id,
        store_id: Number(store.id),
        price: parsedPrice,
        discount: parsedDiscount,
        in_stock: inStock,
        ...(menuCategoryIdInput ? { menu_category_id: Number(menuCategoryIdInput) } : {}),
        ...(mxikCodeInput.trim() ? { mxikCode: mxikCodeInput.trim() } : {}),
        ...(customNameInput.trim() ? { custom_name: { uz: customNameInput.trim() } } : {}),
        ...(customBarcodeInput.trim() ? { custom_bar_code: customBarcodeInput.trim() } : {}),
        warehouse_item: warehouseSpec,
      });
      const isPending = created.moderation_status === 'pending';
      const whStatus = created.warehouse_item?.status;
      showToast(
        isPending
          ? `"${customNameInput.trim() || selectedMaster.name}" qo‘shildi va moderatsiyaga yuborildi`
          : whStatus === 'created'
          ? `"${selectedMaster.name}" va yangi ombor elementi qo‘shildi`
          : whStatus === 'linked'
          ? `"${selectedMaster.name}" do‘konga qo‘shildi va mavjud ombor elementiga bog‘landi`
          : `"${selectedMaster.name}" do‘konga darhol qo‘shildi`,
        'check_circle'
      );
      setSelectedMaster(null);
      markAdded([selectedMaster.id]);
      void refreshProducts(store.id);
      if (warehouseSpec.create) {
        void refreshWarehouse(store.id);
      }
    } catch (err) {
      if (isAlreadyAddedError(err)) markAdded([selectedMaster.id]);
      setImportError(getReadableErrorMessage(err, 'Mahsulotni do‘konga qo‘shib bo‘lmadi'));
    } finally {
      setImporting(false);
    }
  };

  const selectedCount = useMemo(() => Object.keys(selectedIds).length, [selectedIds]);

  const toggleSelectItem = (item: MasterProductItem) => {
    if (item.alreadyAdded) return;
    setSelectedIds((prev) => {
      if (prev[item.id]) {
        const next = { ...prev };
        delete next[item.id];
        return next;
      }
      if (Object.keys(prev).length >= 100) {
        showToast('Bir vaqtda ko‘pi bilan 100 ta mahsulot tanlash mumkin', 'warning');
        return prev;
      }
      return { ...prev, [item.id]: item };
    });
  };

  const openBulkModal = () => {
    const selectedList = Object.values(selectedIds);
    if (selectedList.length === 0) return;
    setBulkWarehouseEnabled(true);
    setBulkDefaultQty('0');
    setBulkDefaultCost('');
    setBulkDefaultUnit('dona');
    setBulkDefaultMinStock('0');
    setBulkDrafts(
      selectedList.map((item) => ({
        item,
        price: item.suggestedPrice ? String(item.suggestedPrice) : '',
        discount: '0',
        inStock: true,
        warehouseEnabled: true,
        warehouseOverridden: false,
        warehouseQty: '',
        warehouseCost: '',
      }))
    );
    setBulkError(null);
    setBulkModalOpen(true);
  };

  const toggleBulkGlobalWarehouse = () => {
    const next = !bulkWarehouseEnabled;
    setBulkWarehouseEnabled(next);
    setBulkDrafts((prev) =>
      prev.map((d) => (d.warehouseOverridden ? d : { ...d, warehouseEnabled: next }))
    );
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!store || bulkDrafts.length === 0) return;

    const defaultQty = bulkDefaultQty.trim() === '' ? 0 : Number(bulkDefaultQty);
    const defaultCost = bulkDefaultCost.trim() === '' ? null : Number(bulkDefaultCost);
    const defaultMinStock = bulkDefaultMinStock.trim() === '' ? 0 : Number(bulkDefaultMinStock);

    if (bulkWarehouseEnabled) {
      if (!Number.isFinite(defaultQty) || defaultQty < 0) {
        setBulkError('Ombor boshlang‘ich miqdori manfiy bo‘lishi mumkin emas');
        return;
      }
      if (defaultCost !== null && (!Number.isFinite(defaultCost) || defaultCost < 0)) {
        setBulkError('Ombor tannarxi manfiy bo‘lishi mumkin emas');
        return;
      }
      if (!Number.isFinite(defaultMinStock) || defaultMinStock < 0) {
        setBulkError('Minimal qoldiq chegarasi manfiy bo‘lishi mumkin emas');
        return;
      }
    }

    const warehouseDefaults: WarehouseItemDefaultsSpec = bulkWarehouseEnabled
      ? {
          create: true,
          quantity: Math.round(defaultQty * 1000) / 1000,
          price: defaultCost !== null ? Math.round(defaultCost * 100) / 100 : null,
          unit: bulkDefaultUnit,
          min_stock: Math.round(defaultMinStock * 1000) / 1000,
        }
      : { create: false };

    const payloadProducts: Array<{
      master_product_id: number;
      store_id: number;
      price: number;
      discount?: number;
      in_stock?: boolean;
      warehouse_item?: WarehouseItemSpec;
    }> = [];

    for (const draft of bulkDrafts) {
      const price = Number(draft.price.replace(/\s+/g, ''));
      const discount = Number(draft.discount || '0');
      if (!Number.isFinite(price) || price <= 0) {
        setBulkError(`"${draft.item.name}" uchun musbat narx kiriting`);
        return;
      }
      if (!Number.isFinite(discount) || discount < 0 || discount > 95) {
        setBulkError(`"${draft.item.name}" chegirmasi 0% dan 95% gacha bo‘lishi kerak`);
        return;
      }

      const hasRowOverride =
        draft.warehouseOverridden ||
        draft.warehouseEnabled !== bulkWarehouseEnabled ||
        draft.warehouseQty.trim() !== '' ||
        draft.warehouseCost.trim() !== '';

      let rowWarehouseSpec: WarehouseItemSpec | undefined;
      if (hasRowOverride) {
        if (!draft.warehouseEnabled) {
          rowWarehouseSpec = { create: false };
        } else {
          const rowQty =
            draft.warehouseQty.trim() !== '' ? Number(draft.warehouseQty) : defaultQty;
          const rowCost =
            draft.warehouseCost.trim() !== '' ? Number(draft.warehouseCost) : defaultCost;
          if (!Number.isFinite(rowQty) || rowQty < 0) {
            setBulkError(`"${draft.item.name}" uchun ombor miqdorini to‘g‘ri kiriting`);
            return;
          }
          if (rowCost !== null && (!Number.isFinite(rowCost) || rowCost < 0)) {
            setBulkError(`"${draft.item.name}" uchun tannarxni to‘g‘ri kiriting`);
            return;
          }
          rowWarehouseSpec = cleanWarehouseItemSpec({
            create: true,
            quantity: rowQty,
            price: rowCost,
            unit: saleUnitToWarehouseUnit(draft.item.unit) || bulkDefaultUnit,
            min_stock: defaultMinStock,
          });
        }
      }

      payloadProducts.push({
        master_product_id: draft.item.id,
        store_id: Number(store.id),
        price,
        discount,
        in_stock: draft.inStock,
        ...(rowWarehouseSpec ? { warehouse_item: rowWarehouseSpec } : {}),
      });
    }

    setBulkSaving(true);
    setBulkError(null);
    try {
      const costs = payloadProducts.map((p, i) => {
        const spec = p.warehouse_item ?? warehouseDefaults;
        return { name: bulkDrafts[i].item.name, cost_price: (spec.create && spec.price) || 0, selling_price: p.price };
      });
      if (!(await costIsFine(store.id, costs))) return;
      const res = await productsApi.bulkCreateFromMaster({
        store_id: Number(store.id),
        warehouse_item_defaults: warehouseDefaults,
        products: payloadProducts,
      });
      const addedItems = Array.isArray(res?.items) ? res.items : [];
      const addedCount = addedItems.length || payloadProducts.length;
      const whLinkedCount = addedItems.filter((it) => Boolean(it?.warehouse_item)).length;
      showToast(
        whLinkedCount > 0
          ? `${addedCount} ta mahsulot va ${whLinkedCount} ta ombor elementi qo‘shildi`
          : `${addedCount} ta mahsulot do‘konga qo‘shildi`,
        'check_circle'
      );
      setBulkModalOpen(false);
      markAdded(payloadProducts.map((p) => p.master_product_id));
      setSelectedIds({});
      void refreshProducts(store.id);
      if (bulkWarehouseEnabled || payloadProducts.some((p) => p.warehouse_item?.create)) {
        void refreshWarehouse(store.id);
      }
    } catch (err) {
      if (isAlreadyAddedError(err)) {
        // One such product rejects the whole request and the server does not name it
        const added = await findAddedIds(bulkDrafts.map((d) => d.item), isBarcodeAdded);
        markAdded(added);
        setBulkDrafts((prev) => prev.filter((d) => !added.includes(d.item.id)));
        setBulkError(
          added.length > 0
            ? `${added.length} ta mahsulot do‘konda avvaldan bor, ro‘yxatdan olib tashlandi. Qolganini qo‘shish uchun qayta yuboring.`
            : 'Tanlangan mahsulotlardan ba’zilari do‘konda avvaldan bor. Ularni olib tashlab, qayta yuboring.'
        );
        return;
      }
      setBulkError(
        getReadableErrorMessage(err, 'Ko‘p mahsulotlarni qo‘shishda xatolik yuz berdi')
      );
    } finally {
      setBulkSaving(false);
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

  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT));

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
      <div className="space-y-5 pb-20">
        {/* Search Bar + Store Scope Filter */}
        <div className="space-y-2.5 bg-surface-container-lowest dark:bg-slate-900 p-3 rounded-2xl border border-surface-container/80 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <span className="material-symbols-outlined text-[20px] text-outline absolute left-3.5 top-1/2 -translate-y-1/2">
                search
              </span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => { setSearchInput(e.target.value); setBarcodeNotice(''); }}
                placeholder="Mahsulot nomi, shtrix-kod yoki brend bo‘yicha qidirish..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary"
              />
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="submit"
                className="h-11 px-4 rounded-xl bg-primary text-on-primary text-sm font-bold hover:bg-primary-container transition-colors cursor-pointer"
              >
                Qidirish
              </button>
              <button
                type="button"
                disabled={barcodeSearching}
                onClick={() => setCameraOpen(true)}
                className="h-11 px-3.5 rounded-xl bg-secondary-container/70 text-on-secondary-container text-xs font-bold hover:bg-secondary-container transition-colors cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <span className="material-symbols-outlined text-[18px]">qr_code_scanner</span>
                <span>{barcodeSearching ? 'Izlanmoqda...' : 'Shtrix-kod'}</span>
              </button>
              {cameraOpen && <BarcodeCamera onClose={() => setCameraOpen(false)} onCode={handleBarcodeLookup} />}
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput('');
                    setQuery('');
                    setPage(1);
                  }}
                  className="h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface-variant dark:text-slate-300 cursor-pointer"
                >
                  Tozalash
                </button>
              )}
            </div>
          </form>
          {barcodeNotice && <p role="alert" className="text-sm font-semibold text-primary">{barcodeNotice}</p>}

          <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-surface-container/60 dark:border-slate-800">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Barcha shablonlar' },
                  { id: 'shops', label: 'Do‘kon / Market' },
                  { id: 'restaurant', label: 'Restoran / Kafe' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setScopeFilter(tab.id);
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    scopeFilter === tab.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {selectedCount > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds({})}
                className="text-xs font-semibold text-error hover:underline cursor-pointer"
              >
                Tanlovni tozalash ({selectedCount})
              </button>
            )}
          </div>
        </div>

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

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
              {items.map((item) => {
                const isSelected = Boolean(selectedIds[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border flex flex-col justify-between gap-3.5 transition-colors ${
                      isSelected
                        ? 'border-primary ring-2 ring-primary/25'
                        : 'border-surface-container/80 dark:border-slate-800 hover:border-primary/40'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div className="relative w-16 h-16 rounded-xl bg-surface-container-low dark:bg-slate-800 overflow-hidden shrink-0 border border-surface-container/70 dark:border-slate-700">
                        <SafeImage
                          src={resolveMediaUrl(item.imageUrl)}
                          alt={item.name}
                          className="w-full h-full object-cover"
                        />
                        {!item.alreadyAdded && (
                          <label
                            title="Ko‘pini qo‘shish uchun tanlash"
                            className="absolute top-1 left-1 w-5 h-5 rounded bg-white/95 dark:bg-slate-900/95 border border-outline-variant flex items-center justify-center cursor-pointer shadow-xs"
                          >
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectItem(item)}
                              className="w-3.5 h-3.5 accent-primary cursor-pointer"
                            />
                          </label>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-primary truncate">
                          {item.categoryName}
                        </div>
                        <h3 className="text-sm font-bold text-on-surface dark:text-white line-clamp-2 leading-snug mt-0.5">
                          {item.name}
                        </h3>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-on-surface-variant dark:text-slate-400">
                          <span>{item.unit}</span>
                          {item.brand && <span>• {item.brand}</span>}
                        </div>
                      </div>
                    </div>

                    {item.barcode && <BarcodeImage value={item.barcode} />}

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
                      {item.alreadyAdded ? (
                        <span className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold inline-flex items-center gap-1 shrink-0">
                          <span className="material-symbols-outlined text-[16px]">check_circle</span>
                          <span>Avval qo‘shilgan</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openImportModal(item)}
                          className="h-9 px-3.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                        >
                          <span className="material-symbols-outlined text-[16px]">
                            add_shopping_cart
                          </span>
                          <span>Qo‘shish</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {total > PAGE_LIMIT && (
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Oldingi
                </button>
                <span className="text-xs font-semibold text-on-surface-variant dark:text-slate-400 tabular-nums px-2">
                  {page} / {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-9 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Keyingi
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Floating Bulk Import Bar */}
      {selectedCount > 0 && (
        <div className="fixed bottom-4 inset-x-4 lg:left-76 z-30 flex justify-center pointer-events-none">
          <div className="pointer-events-auto w-full max-w-xl rounded-2xl bg-slate-900 dark:bg-slate-800 text-white px-4 py-3 shadow-2xl border border-slate-700 flex items-center justify-between gap-3">
            <div className="text-xs sm:text-sm font-semibold">
              <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-lg bg-primary text-on-primary font-bold mr-2 tabular-nums">
                {selectedCount}
              </span>
              ta master mahsulot tanlandi
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds({})}
                className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold cursor-pointer"
              >
                Bekor
              </button>
              <button
                type="button"
                onClick={openBulkModal}
                className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold cursor-pointer inline-flex items-center gap-1.5"
              >
                <span className="material-symbols-outlined text-[16px]">playlist_add</span>
                <span>Ko‘pini qo‘shish</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Single Import Modal */}
      {selectedMaster && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-3xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-6 shadow-xl space-y-4">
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
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                    Sotuv narxi (so‘m) *
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="any"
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
              </div>

              {store.isRestaurant && menuCategories.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                    Menyu bo‘limi (ixtiyoriy)
                  </label>
                  <select
                    value={menuCategoryIdInput}
                    onChange={(e) => setMenuCategoryIdInput(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-sm text-on-surface dark:text-white"
                  >
                    <option value="">Master katalogdagisi</option>
                    {menuCategories.map((mc) => (
                      <option key={mc.id} value={String(mc.id)}>
                        {typeof mc.name === 'string'
                          ? mc.name
                          : mc.name?.uz || mc.name?.ru || `Bo‘lim #${mc.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                    MXIK kodi (ixtiyoriy)
                  </label>
                  <input
                    type="text"
                    value={mxikCodeInput}
                    onChange={(e) => setMxikCodeInput(e.target.value)}
                    placeholder="Masalan: 07020000001000000"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-mono text-on-surface dark:text-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                    Shaxsiy shtrix-kod
                  </label>
                  <input
                    type="text"
                    value={customBarcodeInput}
                    onChange={(e) => setCustomBarcodeInput(e.target.value)}
                    placeholder={selectedMaster.barcode || 'Ixtiyoriy'}
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs font-mono text-on-surface dark:text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-on-surface dark:text-slate-200">
                  Maxsus nom (ixtiyoriy — yuborilsa moderatsiyaga tushadi)
                </label>
                <input
                  type="text"
                  value={customNameInput}
                  onChange={(e) => setCustomNameInput(e.target.value)}
                  placeholder="Bo‘sh qolsa darhol tasdiqlanadi"
                  className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-surface-container dark:border-slate-700 text-xs text-on-surface dark:text-white"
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

              <AutoWarehouseItemSection
                draft={singleWarehouseDraft}
                onChange={setSingleWarehouseDraft}
                warehouseItems={warehouseItems}
                defaultNamePlaceholder={customNameInput.trim() || selectedMaster.name}
                defaultImagePreviewUrl={resolveMediaUrl(selectedMaster.imageUrl)}
                allowImageUpload={false}
                compact
              />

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

      {/* Bulk Import Modal */}
      {bulkModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-3xl max-h-[90vh] flex flex-col rounded-3xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3 shrink-0">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Ko‘p mahsulotni qo‘shish ({bulkDrafts.length} ta)
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                  Har bir mahsulot uchun sotuv narxi va ombor parametrlarini belgilang — hammasi bitta tranzaksiyada {store.name} katalogiga qo‘shiladi.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="w-8 h-8 rounded-lg hover:bg-surface-container dark:hover:bg-slate-800 flex items-center justify-center text-outline cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {bulkError && (
              <div className="p-3 rounded-xl bg-error-container/80 text-on-error-container text-xs font-medium shrink-0">
                {bulkError}
              </div>
            )}

            <form onSubmit={handleBulkSubmit} className="flex-1 min-h-0 flex flex-col gap-3">
              {/* Global Warehouse Defaults Bar */}
              <div className="p-3.5 rounded-2xl bg-surface-container-low dark:bg-slate-800/70 border border-outline-variant/30 dark:border-slate-700 space-y-2.5 shrink-0">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-on-surface dark:text-white">
                      Barchasi uchun ombor elementi yaratish
                    </div>
                    <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                      Standart qiymatlar belgilanadi; quyida har bir mahsulotni alohida tahrirlash mumkin
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={bulkWarehouseEnabled}
                    aria-label="Barchasi uchun ombor elementi yaratish"
                    onClick={toggleBulkGlobalWarehouse}
                    className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                      bulkWarehouseEnabled
                        ? 'bg-primary'
                        : 'bg-surface-container-high dark:bg-slate-700'
                    }`}
                  >
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
                        bulkWarehouseEnabled ? 'translate-x-6' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </div>

                {bulkWarehouseEnabled && (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                      <div>
                        <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 mb-0.5">
                          Boshlang‘ich miqdor
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.001"
                          value={bulkDefaultQty}
                          onChange={(e) => setBulkDefaultQty(e.target.value)}
                          placeholder="0"
                          className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 mb-0.5">
                          Tannarx (ixtiyoriy)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={bulkDefaultCost}
                          onChange={(e) => setBulkDefaultCost(e.target.value)}
                          placeholder="Noma’lum"
                          className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 mb-0.5">
                          Default birlik
                        </label>
                        <select
                          value={bulkDefaultUnit}
                          onChange={(e) => setBulkDefaultUnit(e.target.value as WarehouseUnit)}
                          className="w-full h-9 px-2 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-white"
                        >
                          <option value="dona">Dona</option>
                          <option value="piece">Piece</option>
                          <option value="kg">Kilogramm (kg)</option>
                          <option value="liter">Litr (liter)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 mb-0.5">
                          Minimal qoldiq
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.001"
                          value={bulkDefaultMinStock}
                          onChange={(e) => setBulkDefaultMinStock(e.target.value)}
                          placeholder="0"
                          className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                        />
                      </div>
                    </div>

                    {(bulkDefaultQty.trim() === '' || Number(bulkDefaultQty) === 0) && (
                      <div className="flex items-center gap-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                        <span className="material-symbols-outlined text-[15px] text-amber-600 shrink-0">
                          warning
                        </span>
                        <span>
                          Miqdor 0 — qoldiq kiritilmagan mahsulotlar sotuvda «tugagan» ko‘rinadi.
                        </span>
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
                {bulkDrafts.map((draft, idx) => (
                  <div
                    key={draft.item.id}
                    className="p-3 rounded-2xl bg-surface-container-low dark:bg-slate-800/70 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                      <div className="sm:col-span-5 min-w-0">
                        <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                          {draft.item.name}
                        </div>
                        <div className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate">
                          {draft.item.categoryName} · {draft.item.unit}
                        </div>
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="number"
                          min={1}
                          step="any"
                          required
                          placeholder="Sotuv narxi *"
                          value={draft.price}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBulkDrafts((prev) =>
                              prev.map((d, i) => (i === idx ? { ...d, price: v } : d))
                            );
                          }}
                          className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={0}
                          max={95}
                          placeholder="%"
                          value={draft.discount}
                          onChange={(e) => {
                            const v = e.target.value;
                            setBulkDrafts((prev) =>
                              prev.map((d, i) => (i === idx ? { ...d, discount: v } : d))
                            );
                          }}
                          className="w-full h-9 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                        />
                      </div>
                      <div className="sm:col-span-2 flex items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface dark:text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={draft.inStock}
                            onChange={(e) => {
                              const checked = e.target.checked;
                              setBulkDrafts((prev) =>
                                prev.map((d, i) => (i === idx ? { ...d, inStock: checked } : d))
                              );
                            }}
                            className="w-3.5 h-3.5 accent-emerald-600"
                          />
                          <span>Mavjud</span>
                        </label>
                        <button
                          type="button"
                          onClick={() =>
                            setBulkDrafts((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="text-outline hover:text-error cursor-pointer"
                          title="Olib tashlash"
                        >
                          <span className="material-symbols-outlined text-[18px]">close</span>
                        </button>
                      </div>
                    </div>

                    {/* Per-item warehouse override controls */}
                    <div className="pt-2 border-t border-outline-variant/25 dark:border-slate-700/70 flex flex-wrap items-center gap-2.5">
                      <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-on-surface dark:text-slate-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={draft.warehouseEnabled}
                          onChange={(e) => {
                            const checked = e.target.checked;
                            setBulkDrafts((prev) =>
                              prev.map((d, i) =>
                                i === idx
                                  ? { ...d, warehouseEnabled: checked, warehouseOverridden: true }
                                  : d
                              )
                            );
                          }}
                          className="w-3.5 h-3.5 accent-primary"
                        />
                        <span>Omborga</span>
                      </label>

                      {draft.warehouseEnabled && (
                        <div className="flex flex-1 flex-wrap items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            step="0.001"
                            placeholder={`Miqdor (${bulkDefaultQty || '0'})`}
                            value={draft.warehouseQty}
                            onChange={(e) => {
                              const v = e.target.value;
                              setBulkDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === idx
                                    ? { ...d, warehouseQty: v, warehouseOverridden: true }
                                    : d
                                )
                              );
                            }}
                            className="w-32 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                          />
                          <input
                            type="number"
                            min={0}
                            step="0.01"
                            placeholder={
                              bulkDefaultCost ? `Tannarx (${bulkDefaultCost})` : 'Tannarx (ixtiyoriy)'
                            }
                            value={draft.warehouseCost}
                            onChange={(e) => {
                              const v = e.target.value;
                              setBulkDrafts((prev) =>
                                prev.map((d, i) =>
                                  i === idx
                                    ? { ...d, warehouseCost: v, warehouseOverridden: true }
                                    : d
                                )
                              );
                            }}
                            className="w-36 h-8 px-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                          />
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 border-t border-surface-container dark:border-slate-800 flex items-center justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(false)}
                  className="h-10 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={bulkSaving || bulkDrafts.length === 0}
                  className="h-10 px-5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:bg-primary-container disabled:opacity-50 cursor-pointer"
                >
                  {bulkSaving
                    ? 'Saqlanmoqda...'
                    : `Hammasini qo‘shish (${bulkDrafts.length})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
};
