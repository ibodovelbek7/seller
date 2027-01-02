import { useCostGuard } from '../../hooks/useCostGuard';
import { useLatestRequest } from '../../hooks/useLatestRequest';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { EmptyStateCard, ErrorRetryBanner } from '../ApiStateNotice';
import { SafeImage } from '../SafeImage';
import { ListRowSkeleton } from '../Skeleton';
import { formatSum } from '../../data/seedData';
import {
  generateIdempotencyKey,
  getReadableErrorMessage,
  resolveMediaUrl,
} from '../../services/apiClient';
import type { WarehouseUnit } from '../../services/productsApi';
import {
  AutoCreateWarehouseItemsPayload,
  AutoCreateWarehouseItemsResultDto,
  AutoWarehouseItemOverridePayload,
  LegacyWarehouseItemDto,
  ProductWithoutIngredientsDto,
  warehouseApi,
} from '../../services/warehouseApi';
import { extractLocalizedText } from '../../utils/reportNormalizers';

interface RowOverrideDraft {
  quantity: string;
  price: string;
  unit: '' | WarehouseUnit;
  minStock: string;
  existingItemId: string;
}

interface UnlinkedProductsPanelProps {
  storeId: string;
  search: string;
  onSummaryCountChange: (total: number) => void;
  onAutoLinkSuccess: () => void;
  showToast: (msg: string, icon?: string) => void;
}

const VALID_UNITS: ReadonlyArray<{ value: WarehouseUnit; label: string }> = [
  { value: 'dona', label: 'dona' },
  { value: 'piece', label: 'piece' },
  { value: 'kg', label: 'kg' },
  { value: 'liter', label: 'liter' },
];

export const UnlinkedProductsPanel: React.FC<UnlinkedProductsPanelProps> = ({
  storeId,
  search,
  onSummaryCountChange,
  onAutoLinkSuccess,
  showToast,
}) => {
  const [items, setItems] = useState<ProductWithoutIngredientsDto[]>([]);
  const [legacyWarehouseItems, setLegacyWarehouseItems] = useState<LegacyWarehouseItemDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [includeInactive, setIncludeInactive] = useState(false);

  const costIsFine = useCostGuard();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Selection & per-row overrides
  const [selectedMap, setSelectedMap] = useState<Record<number, ProductWithoutIngredientsDto>>({});
  const [rowOverrides, setRowOverrides] = useState<Record<number, RowOverrideDraft>>({});

  // Global defaults for bulk creation
  const [defaultQty, setDefaultQty] = useState('0');
  const [defaultPrice, setDefaultPrice] = useState('');
  const [defaultUnit, setDefaultUnit] = useState<'' | WarehouseUnit>('');
  const [defaultMinStock, setDefaultMinStock] = useState('0');

  // Submission & Idempotency-Key retry tracking
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [pendingRetry, setPendingRetry] = useState<{
    idempotencyKey: string;
    payload: AutoCreateWarehouseItemsPayload;
    nameLookup: Record<number, string>;
  } | null>(null);
  const [lastResult, setLastResult] = useState<{
    result: AutoCreateWarehouseItemsResultDto;
    nameLookup: Record<number, string>;
  } | null>(null);

  useEffect(() => {
    setPage(1);
  }, [search, includeInactive, storeId]);

  const requests = useLatestRequest();
  const fetchUnlinkedProducts = useCallback(async () => {
    const { isLatest } = requests.start();
    setLoading(true);
    setLoadError(null);
    try {
      const res = await warehouseApi.getProductsWithoutIngredients(storeId, {
        search: search.trim() || undefined,
        include_inactive: includeInactive,
        page,
        limit: 20,
      });
      if (!isLatest()) return;
      const fetchedItems = Array.isArray(res?.items) ? res.items : [];
      const pag = res?.pagination;
      setItems(fetchedItems);
      setTotalItems(Number(pag?.total_items ?? fetchedItems.length));
      setTotalPages(Math.max(1, Number(pag?.total_pages ?? 1)));
      setHasNext(Boolean(pag?.has_next));
      onSummaryCountChange(Number(pag?.total_items ?? fetchedItems.length));
    } catch (err) {
      if (!isLatest()) return;
      setLoadError(getReadableErrorMessage(err, 'Bog‘lanmagan mahsulotlarni yuklab bo‘lmadi'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [storeId, search, includeInactive, page, onSummaryCountChange]);

  const itemRequests = useLatestRequest();
  const fetchLegacyWarehouseItems = useCallback(async () => {
    const storeIdNum = Number(storeId);
    if (!Number.isFinite(storeIdNum) || storeIdNum <= 0) {
      setLegacyWarehouseItems([]);
      itemRequests.cancel();
      return;
    }
    const { isLatest } = itemRequests.start();
    try {
      const list = await warehouseApi.getLegacyWarehouseItems(storeIdNum);
      if (!isLatest()) return;
      setLegacyWarehouseItems(Array.isArray(list) ? list : []);
    } catch {
      if (!isLatest()) return;
      setLegacyWarehouseItems([]);
    }
  }, [storeId]);

  useEffect(() => {
    void fetchLegacyWarehouseItems();
  }, [fetchLegacyWarehouseItems]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchUnlinkedProducts();
    }, search ? 250 : 0);
    return () => window.clearTimeout(timer);
  }, [fetchUnlinkedProducts, search]);

  const selectedIds = useMemo(
    () =>
      Object.keys(selectedMap)
        .map(Number)
        .filter((n) => Number.isFinite(n) && n > 0),
    [selectedMap]
  );

  const allCurrentPageSelected =
    items.length > 0 && items.every((item) => Boolean(selectedMap[item.product_id]));

  const toggleSelectPage = () => {
    if (allCurrentPageSelected) {
      setSelectedMap((prev) => {
        const next = { ...prev };
        items.forEach((it) => {
          delete next[it.product_id];
        });
        return next;
      });
    } else {
      setSelectedMap((prev) => {
        const next = { ...prev };
        items.slice(0, 500 - Object.keys(prev).length).forEach((it) => {
          next[it.product_id] = it;
        });
        return next;
      });
    }
  };

  const toggleItem = (item: ProductWithoutIngredientsDto) => {
    setSelectedMap((prev) => {
      if (prev[item.product_id]) {
        const next = { ...prev };
        delete next[item.product_id];
        return next;
      }
      if (Object.keys(prev).length >= 500) {
        showToast('Bir so‘rovda ko‘pi bilan 500 ta mahsulot tanlash mumkin', 'warning');
        return prev;
      }
      return { ...prev, [item.product_id]: item };
    });
  };

  const updateRowOverride = (productId: number, patch: Partial<RowOverrideDraft>) => {
    setRowOverrides((prev) => {
      const current: RowOverrideDraft = prev[productId] || {
        quantity: '',
        price: '',
        unit: '',
        minStock: '',
        existingItemId: '',
      };
      return {
        ...prev,
        [productId]: { ...current, ...patch },
      };
    });
  };

  const buildPayload = (
    mode: 'selected' | 'all'
  ): { payload: AutoCreateWarehouseItemsPayload; nameLookup: Record<number, string> } => {
    const qtyNum = defaultQty.trim() === '' ? 0 : Number(defaultQty);
    const priceNum = defaultPrice.trim() === '' ? null : Number(defaultPrice);
    const minStockNum = defaultMinStock.trim() === '' ? 0 : Number(defaultMinStock);

    if (!Number.isFinite(qtyNum) || qtyNum < 0) {
      throw new Error('Boshlang‘ich miqdor manfiy bo‘lishi mumkin emas');
    }
    if (priceNum !== null && (!Number.isFinite(priceNum) || priceNum < 0)) {
      throw new Error('Tannarx manfiy bo‘lishi mumkin emas');
    }
    if (!Number.isFinite(minStockNum) || minStockNum < 0) {
      throw new Error('Minimal qoldiq manfiy bo‘lishi mumkin emas');
    }

    const defaultsPayload: NonNullable<AutoCreateWarehouseItemsPayload['defaults']> = {
      quantity: Math.round(qtyNum * 1000) / 1000,
      price: priceNum !== null ? Math.round(priceNum * 100) / 100 : null,
      unit: defaultUnit || null,
      min_stock: Math.round(minStockNum * 1000) / 1000,
    };

    const allowedProductIdSet = mode === 'selected' ? new Set(selectedIds) : null;
    const overridesPayload: AutoWarehouseItemOverridePayload[] = [];

    for (const [rawPid, draft] of Object.entries(rowOverrides)) {
      const pid = Number(rawPid);
      if (!Number.isFinite(pid) || pid <= 0) continue;
      if (allowedProductIdSet && !allowedProductIdSet.has(pid)) continue;

      const hasAny =
        draft.quantity.trim() !== '' ||
        draft.price.trim() !== '' ||
        draft.unit !== '' ||
        draft.minStock.trim() !== '' ||
        draft.existingItemId !== '';

      if (!hasAny) continue;

      const ov: AutoWarehouseItemOverridePayload = { product_id: pid };
      if (draft.quantity.trim() !== '') {
        const q = Number(draft.quantity);
        if (!Number.isFinite(q) || q < 0) {
          throw new Error(`Mahsulot #${pid} uchun miqdor manfiy bo‘lishi mumkin emas`);
        }
        ov.quantity = Math.round(q * 1000) / 1000;
      }
      if (draft.price.trim() !== '') {
        const p = Number(draft.price);
        if (!Number.isFinite(p) || p < 0) {
          throw new Error(`Mahsulot #${pid} uchun tannarx manfiy bo‘lishi mumkin emas`);
        }
        ov.price = Math.round(p * 100) / 100;
      }
      if (draft.unit) {
        ov.unit = draft.unit;
      }
      if (draft.minStock.trim() !== '') {
        const m = Number(draft.minStock);
        if (!Number.isFinite(m) || m < 0) {
          throw new Error(`Mahsulot #${pid} uchun min qoldiq manfiy bo‘lishi mumkin emas`);
        }
        ov.min_stock = Math.round(m * 1000) / 1000;
      }
      if (draft.existingItemId) {
        const exId = Number(draft.existingItemId);
        if (Number.isFinite(exId) && exId > 0) {
          ov.existing_item_id = exId;
        }
      }
      overridesPayload.push(ov);
    }

    const nameLookup: Record<number, string> = {};
    items.forEach((it) => {
      nameLookup[it.product_id] = it.name;
    });
    Object.values(selectedMap).forEach((it) => {
      nameLookup[it.product_id] = it.name;
    });

    const payload: AutoCreateWarehouseItemsPayload = {
      ...(mode === 'selected' ? { product_ids: selectedIds } : { all: true }),
      defaults: defaultsPayload,
      ...(overridesPayload.length > 0 ? { overrides: overridesPayload.slice(0, 500) } : {}),
    };

    return { payload, nameLookup };
  };

  const executeAutoCreate = async (
    payload: AutoCreateWarehouseItemsPayload,
    idempotencyKey: string,
    nameLookup: Record<number, string>
  ) => {
    setSubmitting(true);
    setSubmitError(null);
    setPendingRetry({ idempotencyKey, payload, nameLookup });
    try {
      const result = await warehouseApi.autoCreateItems(storeId, payload, idempotencyKey);
      setPendingRetry(null);
      setLastResult({ result, nameLookup });
      setSelectedMap({});
      showToast(
        `${result.created_count + result.linked_count} ta mahsulot omborga bog‘landi`,
        'check_circle'
      );
      onAutoLinkSuccess();
      void fetchUnlinkedProducts();
      void fetchLegacyWarehouseItems();
    } catch (err) {
      setSubmitError(
        getReadableErrorMessage(
          err,
          'Ombor elementlarini yaratishda xatolik — o‘sha so‘rovni qayta yuborishingiz mumkin'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (mode: 'selected' | 'all') => {
    if (mode === 'selected' && selectedIds.length === 0) {
      showToast('Avval kamida bitta mahsulotni tanlang', 'warning');
      return;
    }
    try {
      const { payload, nameLookup } = buildPayload(mode);
      const costs = (mode === 'selected' ? Object.values(selectedMap) : items).map((it) => ({
        name: it.name,
        product_id: it.product_id,
        cost_price: payload.overrides?.find((o) => o.product_id === it.product_id)?.price ?? payload.defaults?.price ?? 0,
      }));
      setSubmitting(true);
      const fine = await costIsFine(storeId, costs);
      setSubmitting(false);
      if (!fine) return;
      const idempotencyKey = generateIdempotencyKey();
      void executeAutoCreate(payload, idempotencyKey, nameLookup);
    } catch (err) {
      setSubmitError(getReadableErrorMessage(err, 'Kiritilgan qiymatlarni tekshiring'));
    }
  };

  const handleRetrySameKey = () => {
    if (!pendingRetry) return;
    void executeAutoCreate(
      pendingRetry.payload,
      pendingRetry.idempotencyKey,
      pendingRetry.nameLookup
    );
  };

  const zeroDefaultQty = defaultQty.trim() === '' || Number(defaultQty) === 0;

  return (
    <div className="space-y-4">
      {/* Defaults & Bulk Action Bar */}
      <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-on-surface dark:text-white">
              Omborga ommaviy bog‘lash sozlamalari
            </h2>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Quyidagi standart qiymatlar individual tahrirlanmagan barcha mahsulotlarga qo‘llanadi
            </p>
          </div>

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-on-surface dark:text-slate-200 cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={includeInactive}
              onChange={(e) => setIncludeInactive(e.target.checked)}
              className="w-4 h-4 accent-primary"
            />
            <span>Nofaol mahsulotlar ham</span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
              Boshlang‘ich miqdor
            </label>
            <input
              type="number"
              min={0}
              step="0.001"
              value={defaultQty}
              onChange={(e) => setDefaultQty(e.target.value)}
              placeholder="0"
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
              Default tannarx
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={defaultPrice}
              onChange={(e) => setDefaultPrice(e.target.value)}
              placeholder="Noma’lum"
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
              Default birlik
            </label>
            <select
              value={defaultUnit}
              onChange={(e) => setDefaultUnit(e.target.value as '' | WarehouseUnit)}
              className="w-full h-10 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary"
            >
              <option value="">Sotuv birligidan (auto)</option>
              {VALID_UNITS.map((u) => (
                <option key={u.value} value={u.value}>
                  {u.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mb-1">
              Minimal qoldiq
            </label>
            <input
              type="number"
              min={0}
              step="0.001"
              value={defaultMinStock}
              onChange={(e) => setDefaultMinStock(e.target.value)}
              placeholder="0"
              className="w-full h-10 px-3 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs sm:text-sm font-semibold tabular-nums text-on-surface dark:text-white focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {zeroDefaultQty && (
          <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/70 flex items-center gap-2 text-xs text-amber-900 dark:text-amber-200">
            <span className="material-symbols-outlined text-[17px] text-amber-600 shrink-0">
              warning
            </span>
            <span>
              Miqdor 0 — mahsulotlar sotuvda «tugagan» ko‘rinadi, toki omborga kirim qilinmaguncha.
            </span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-outline-variant/30 dark:border-slate-800">
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={toggleSelectPage}
              disabled={items.length === 0}
              className="font-semibold text-primary hover:underline cursor-pointer disabled:opacity-40"
            >
              {allCurrentPageSelected ? 'Sahifadagilarni yechish' : 'Sahifadagilarni tanlash'}
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedMap({})}
                className="font-semibold text-error hover:underline cursor-pointer tabular-nums"
              >
                Tanlovni tozalash ({selectedIds.length})
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={submitting || selectedIds.length === 0}
              onClick={() => void handleSubmit('selected')}
              className="h-10 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-on-surface dark:text-white text-xs font-bold hover:bg-surface-container disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              Tanlanganlarga yaratish ({selectedIds.length})
            </button>
            <button
              type="button"
              disabled={submitting || totalItems === 0}
              onClick={() => void handleSubmit('all')}
              className="h-10 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-xs font-bold disabled:opacity-45 cursor-pointer whitespace-nowrap"
            >
              {submitting ? 'Yaratilmoqda...' : `Hammasiga yaratish (${totalItems})`}
            </button>
          </div>
        </div>
      </section>

      {/* Retryable Submission Error */}
      {submitError && (
        <div className="p-3.5 rounded-xl bg-error-container/80 text-on-error-container text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 font-semibold">
            <span className="material-symbols-outlined text-[18px] text-error shrink-0">error</span>
            <span>{submitError}</span>
          </div>
          {pendingRetry && (
            <button
              type="button"
              disabled={submitting}
              onClick={handleRetrySameKey}
              className="h-9 px-3.5 rounded-lg bg-error text-on-error text-xs font-bold hover:opacity-90 cursor-pointer shrink-0"
            >
              Qayta yuborish
            </button>
          )}
        </div>
      )}

      {/* Batch Execution Result Summary */}
      {lastResult && (
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-emerald-200 dark:border-emerald-900/70 space-y-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-on-surface dark:text-white">
                Bog‘lash natijasi (jami {lastResult.result.processed} ta ko‘rildi)
              </h3>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs tabular-nums">
                <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                  Yaratildi: {lastResult.result.created_count}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-primary">
                  Mavjudiga bog‘landi: {lastResult.result.linked_count}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-on-surface-variant dark:text-slate-400">
                  O‘tkazib yuborildi: {lastResult.result.skipped_count}
                </span>
                {lastResult.result.failed_count > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-error">
                      Xato: {lastResult.result.failed_count}
                    </span>
                  </>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastResult(null)}
              className="text-xs font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
            >
              Yopish
            </button>
          </div>

          {lastResult.result.remaining > 0 && (
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/30 flex items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
              <span className="tabular-nums">
                Yana {lastResult.result.remaining} ta bog‘lanmagan mahsulot qoldi (500 ta limit).
              </span>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit('all')}
                className="h-8 px-3 rounded-lg bg-primary text-on-primary font-bold cursor-pointer shrink-0"
              >
                Qolganini davom ettirish
              </button>
            </div>
          )}

          {lastResult.result.results.length > 0 && (
            <div className="max-h-48 overflow-y-auto divide-y divide-outline-variant/25 dark:divide-slate-800 border-t border-outline-variant/30 dark:border-slate-800">
              {lastResult.result.results.map((r) => {
                const title = lastResult.nameLookup[r.product_id] || `Mahsulot #${r.product_id}`;
                const statusText =
                  r.status === 'created'
                    ? 'Yaratildi'
                    : r.status === 'linked'
                    ? 'Bog‘landi'
                    : r.status === 'skipped'
                    ? 'O‘tkazildi'
                    : 'Xatolik';
                const statusColor =
                  r.status === 'created' || r.status === 'linked'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : r.status === 'skipped'
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-error';
                return (
                  <div
                    key={r.product_id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-on-surface dark:text-white truncate block">
                        {title}
                      </span>
                      {r.error && (
                        <span className="text-[11px] text-error block">{r.error.message}</span>
                      )}
                    </div>
                    <div className="text-right shrink-0 tabular-nums">
                      <span className={`font-semibold ${statusColor}`}>{statusText}</span>
                      {r.warehouse_item && (
                        <span className="block text-[11px] text-on-surface-variant dark:text-slate-400">
                          Ombor #{r.warehouse_item.id} · {r.warehouse_item.current_quantity}{' '}
                          {r.warehouse_item.unit}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {loadError && <ErrorRetryBanner message={loadError} onRetry={fetchUnlinkedProducts} />}

      {loading && items.length === 0 ? (
        <ListRowSkeleton rows={4} />
      ) : items.length === 0 ? (
        <EmptyStateCard
          icon="check_circle"
          title="Bog‘lanmagan mahsulotlar yo‘q"
          description={
            search.trim()
              ? 'Qidiruv bo‘yicha mos mahsulot topilmadi.'
              : 'Katalogdagi barcha faol mahsulotlar allaqachon ombor elementlariga bog‘langan.'
          }
        />
      ) : (
        <>
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl border border-outline-variant/40 dark:border-slate-800 divide-y divide-outline-variant/30 dark:divide-slate-800 overflow-hidden">
            {items.map((item) => {
              const checked = Boolean(selectedMap[item.product_id]);
              const ov = rowOverrides[item.product_id] || {
                quantity: '',
                price: '',
                unit: '',
                minStock: '',
                existingItemId: '',
              };
              const match = item.suggested_item?.existing_match;

              return (
                <article key={item.product_id} className="p-4 space-y-3">
                  <div className="flex items-start gap-3">
                    <input
                      type="checkbox"
                      aria-label={`${item.name} ni tanlash`}
                      checked={checked}
                      onChange={() => toggleItem(item)}
                      className="mt-1 w-4 h-4 accent-primary cursor-pointer shrink-0"
                    />

                    <SafeImage
                      src={resolveMediaUrl(item.image_url)}
                      alt={item.name}
                      className="w-12 h-12 rounded-xl object-cover bg-surface-container-low dark:bg-slate-800 shrink-0 border border-outline-variant/30 dark:border-slate-700"
                      fallbackIcon="inventory_2"
                    />

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {item.name}
                        </h3>
                        <span className="text-xs font-bold text-on-surface dark:text-slate-200 tabular-nums">
                          {formatSum(item.price)} so‘m
                        </span>
                      </div>

                      <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-on-surface-variant dark:text-slate-400">
                        <span>Sotuv birligi: {item.sale_unit}</span>
                        {item.barcode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">{item.barcode}</span>
                          </>
                        )}
                        {item.sku && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono">SKU: {item.sku}</span>
                          </>
                        )}
                        {!item.is_active && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 dark:text-amber-400 font-semibold">
                              Nofaol
                            </span>
                          </>
                        )}
                      </div>

                      <div className="mt-1 text-xs">
                        {match ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                            <span className="material-symbols-outlined text-[15px]">link</span>
                            <span>
                              Mavjud elementga bog‘lanadi: {match.name} (qoldiq:{' '}
                              {match.current_quantity} {match.unit})
                            </span>
                          </span>
                        ) : (
                          <span className="text-on-surface-variant dark:text-slate-400">
                            Yangi yaratiladi: {item.suggested_item.name} ({item.suggested_item.unit})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Per-product inline override fields */}
                  <div className="pl-7 grid grid-cols-2 sm:grid-cols-5 gap-2">
                    <input
                      type="number"
                      min={0}
                      step="0.001"
                      value={ov.quantity}
                      onChange={(e) =>
                        updateRowOverride(item.product_id, { quantity: e.target.value })
                      }
                      placeholder={`Miqdor (${defaultQty || '0'})`}
                      className="h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                    />
                    <input
                      type="number"
                      min={0}
                      step="0.01"
                      value={ov.price}
                      onChange={(e) =>
                        updateRowOverride(item.product_id, { price: e.target.value })
                      }
                      placeholder={
                        defaultPrice ? `Tannarx (${defaultPrice})` : 'Tannarx (ixtiyoriy)'
                      }
                      className="h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                    />
                    <select
                      value={ov.unit}
                      onChange={(e) =>
                        updateRowOverride(item.product_id, {
                          unit: e.target.value as '' | WarehouseUnit,
                        })
                      }
                      className="h-9 px-2 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs font-semibold text-on-surface dark:text-white"
                    >
                      <option value="">
                        Birlik ({defaultUnit || item.suggested_item.unit || 'dona'})
                      </option>
                      {VALID_UNITS.map((u) => (
                        <option key={u.value} value={u.value}>
                          {u.label}
                        </option>
                      ))}
                    </select>
                    <input
                      type="number"
                      min={0}
                      step="0.001"
                      value={ov.minStock}
                      onChange={(e) =>
                        updateRowOverride(item.product_id, { minStock: e.target.value })
                      }
                      placeholder={`Min (${defaultMinStock || '0'})`}
                      className="h-9 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs font-semibold tabular-nums text-on-surface dark:text-white"
                    />
                    <select
                      value={ov.existingItemId}
                      onChange={(e) =>
                        updateRowOverride(item.product_id, { existingItemId: e.target.value })
                      }
                      className="col-span-2 sm:col-span-1 h-9 px-2 rounded-lg bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 text-xs text-on-surface dark:text-white"
                    >
                      <option value="">Avtomatik moslash</option>
                      {legacyWarehouseItems.map((wi) => (
                        <option key={wi.id} value={String(wi.id)}>
                          {extractLocalizedText(wi.name, `Ombor #${wi.id}`)} ({wi.current_quantity}{' '}
                          {wi.unit || 'dona'})
                        </option>
                      ))}
                    </select>
                  </div>
                </article>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-on-surface-variant dark:text-slate-400 tabular-nums">
                Sahifa {page} / {totalPages} (Jami: {totalItems})
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="h-9 px-3 rounded-lg border border-outline-variant/60 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Oldingi
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => setPage((p) => p + 1)}
                  className="h-9 px-3 rounded-lg border border-outline-variant/60 dark:border-slate-700 font-semibold disabled:opacity-40 cursor-pointer"
                >
                  Keyingi
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
