import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosStepBar } from '../components/PosStepBar';
import { SafeImage } from '../components/SafeImage';
import { ListRowSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { roundQuantity } from '../utils/orderItems';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import { posApi, PosSyncProductDto } from '../services/posApi';

type SearchFilter = 'all' | 'in_stock' | 'low_stock' | 'price_asc';

interface SearchResultItem {
  id: string;
  name: string;
  price: number;
  stockQty: number | null;
  inStock: boolean;
  unit: string;
  sku: string;
  barcode: string;
  categoryLabel: string;
  imageUrl: string | null;
  threshold: number;
}

export const PosSearchScreen: React.FC = () => {
  const {
    stores,
    products,
    posCatalog,
    posCurrentShift,
    selectedStoreId,
    posCart,
    posDiscount,
    addPosCartItem,
    updatePosCartQty,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isShiftOpen = Boolean(posCurrentShift?.is_open);

  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<SearchFilter>('all');
  const [recentQueries, setRecentQueries] = useState<string[]>([
    'Coca-Cola',
    'Non',
    'Shakar',
    'Choy',
  ]);
  const [serverItems, setServerItems] = useState<PosSyncProductDto[] | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    const t = window.setTimeout(async () => {
      try {
        const res = await posApi.searchProducts(store.id, {
          q: query.trim() || undefined,
          in_stock_only: filter === 'in_stock' ? true : undefined,
          limit: 50,
        });
        if (!cancelled) {
          setServerItems(res.items || []);
        }
      } catch {
        if (!cancelled) {
          setServerItems(null);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(t);
    };
  }, [store.id, query, filter]);

  const productMetaMap = useMemo(() => {
    const map = new Map<string, (typeof products)[number]>();
    products.filter((p) => p.storeId === store.id).forEach((p) => map.set(p.id, p));
    return map;
  }, [products, store.id]);

  const results = useMemo<SearchResultItem[]>(() => {
    const source: SearchResultItem[] =
      serverItems !== null
        ? serverItems
            .filter((c) => c.is_active)
            .map((c) => {
              const matched = productMetaMap.get(String(c.id));
              return {
                id: String(c.id),
                name: c.name,
                price: Number(c.price),
                stockQty: c.stock_qty,
                inStock: c.in_stock,
                unit: c.unit || matched?.unit || 'dona',
                sku: c.sku || matched?.sku || `#${c.id}`,
                barcode: c.barcode || matched?.barcode || '',
                categoryLabel: matched?.category || '',
                imageUrl: resolveMediaUrl(c.image_url) || matched?.images[0] || null,
                threshold: matched?.threshold ?? 5,
              };
            })
        : posCatalog.length > 0
        ? posCatalog
            .filter((c) => c.is_active)
            .map((c) => {
              const matched = productMetaMap.get(String(c.id));
              return {
                id: String(c.id),
                name: c.name,
                price: Number(c.price),
                stockQty: c.stock_qty,
                inStock: c.in_stock,
                unit: c.unit || matched?.unit || 'dona',
                sku: c.sku || matched?.sku || `#${c.id}`,
                barcode: c.barcode || matched?.barcode || '',
                categoryLabel: matched?.category || '',
                imageUrl: resolveMediaUrl(c.image_url) || matched?.images[0] || null,
                threshold: matched?.threshold ?? 5,
              };
            })
        : products
            .filter((p) => p.storeId === store.id && p.isActive)
            .map((p) => ({
              id: p.id,
              name: p.name.uz,
              price: Math.round(p.price * (1 - p.discountPercent / 100)),
              stockQty: p.isStockTracked === false ? null : p.stock,
              inStock: p.inStock ?? p.stock > 0,
              unit: p.unit,
              sku: p.sku,
              barcode: p.barcode,
              categoryLabel: p.category,
              imageUrl: p.images[0] || null,
              threshold: p.threshold,
            }));

    const q = query.trim().toLowerCase();
    let list =
      serverItems !== null
        ? source
        : source.filter((p) => {
            if (!q) return true;
            return (
              p.name.toLowerCase().includes(q) ||
              p.sku.toLowerCase().includes(q) ||
              p.barcode.toLowerCase().includes(q) ||
              p.categoryLabel.toLowerCase().includes(q)
            );
          });

    if (filter === 'in_stock') {
      list = list.filter((p) => (p.stockQty !== null ? p.stockQty > 0 : p.inStock));
    } else if (filter === 'low_stock') {
      list = list.filter(
        (p) => p.stockQty !== null && p.stockQty > 0 && p.stockQty <= p.threshold
      );
    } else if (filter === 'price_asc') {
      list = [...list].sort((a, b) => a.price - b.price);
    }
    return list;
  }, [serverItems, posCatalog, products, productMetaMap, store.id, query, filter]);

  const cartItemCount = roundQuantity(posCart.reduce((acc, item) => acc + item.qty, 0));
  const cartSubtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const cartTotal = Math.max(0, cartSubtotal - Math.min(cartSubtotal, posDiscount));

  const handleAdd = (prod: SearchResultItem) => {
    if (!isShiftOpen) {
      showToast('Avval kassa smenasini oching', 'lock');
      return;
    }
    const ok = addPosCartItem(prod.id, 1, {
      name: prod.name,
      price: prod.price,
      sku: prod.sku,
      stock: prod.stockQty ?? undefined,
    });
    if (ok) {
      if (query.trim() && !recentQueries.includes(query.trim())) {
        setRecentQueries((prev) => [query.trim(), ...prev.slice(0, 5)]);
      }
      showToast(`${prod.name} savatchaga qo‘shildi`, 'add_shopping_cart');
    }
  };

  const handleBarcodeEnter = async (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter') return;
    const code = query.trim();
    if (!code) return;
    e.preventDefault();
    try {
      const res = await posApi.lookupBarcode(store.id, code);
      const item = res.item;
      if (!isShiftOpen) {
        showToast('Avval kassa smenasini oching', 'lock');
        return;
      }
      const ok = addPosCartItem(String(item.id), 1, {
        name: item.name,
        price: Number(item.price),
        sku: item.sku || undefined,
        stock: item.stock_qty ?? undefined,
      });
      if (ok) {
        showToast(`${item.name} (+1) savatchaga qo‘shildi`, 'barcode_scanner');
      }
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 409) {
        showToast('Bir nechta tovarda bir xil shtrix-kod — ro‘yxatdan tanlang', 'warning');
      } else if (!(err instanceof ApiClientError && err.status === 404)) {
        showToast(getReadableErrorMessage(err, 'Qidiruvda xatolik'), 'error');
      }
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Tezkor qidiruv"
      rightAction={
        <button
          type="button"
          aria-label="Skanerni ochish"
          onClick={() => navigate('pos-scanner')}
          className="w-10 h-10 rounded-full bg-secondary-container/70 text-primary flex items-center justify-center cursor-pointer"
        >
          <span className="material-symbols-outlined text-[20px]">barcode_scanner</span>
        </button>
      }
    >
      <div className="max-w-3xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={2} shiftOpen={isShiftOpen} cartCount={cartItemCount} />

        {/* Search Bar */}
        <div className="relative">
          <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
            search
          </span>
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleBarcodeEnter}
            placeholder="Mahsulot nomi, SKU yoki shtrix-kod + Enter..."
            className="w-full h-12 pl-10 pr-20 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40 shadow-xs"
          />
          {query && (
            <button
              type="button"
              aria-label="Tozalash"
              onClick={() => setQuery('')}
              className="absolute right-11 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-outline hover:bg-surface-container-low cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">close</span>
            </button>
          )}
          <button
            type="button"
            aria-label="Skaner"
            onClick={() => navigate('pos-scanner')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg bg-secondary-container/70 text-primary flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">barcode_scanner</span>
          </button>
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'Barchasi' },
              { id: 'in_stock', label: 'Mavjud' },
              { id: 'low_stock', label: 'Kam qolgan' },
              { id: 'price_asc', label: 'Arzonidan qimmatiga' },
            ] as { id: SearchFilter; label: string }[]
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilter(f.id)}
              className={`h-8 px-3.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                filter === f.id
                  ? 'bg-primary text-on-primary'
                  : 'bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-on-surface-variant'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Recent Search Pills */}
        {!query && recentQueries.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-semibold text-outline flex items-center gap-1">
              <span className="material-symbols-outlined text-[15px]">history</span>
              <span>So‘nggi:</span>
            </span>
            {recentQueries.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQuery(q)}
                className="px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs font-medium text-on-surface dark:text-slate-200 hover:bg-surface-container cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        )}

        {/* Instant Results List */}
        {loading ? (
          <ListRowSkeleton rows={5} />
        ) : results.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-dashed border-surface-container-highest dark:border-slate-700 space-y-2">
            <span className="material-symbols-outlined text-[34px] text-outline">search_off</span>
            <div className="text-sm font-bold text-on-surface dark:text-white">
              “{query || 'Filtr'}” bo‘yicha mahsulot topilmadi
            </div>
            <p className="text-xs text-outline">
              Boshqa kalit so‘z kiriting yoki shtrix-kodni skanerlang
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {results.map((prod) => {
              const inCart = posCart.find((c) => c.productId === prod.id);
              const isOut = prod.stockQty !== null ? prod.stockQty <= 0 : !prod.inStock;
              const isLow =
                prod.stockQty !== null && prod.stockQty > 0 && prod.stockQty <= prod.threshold;

              return (
                <div
                  key={prod.id}
                  className={`bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border flex items-center justify-between gap-3 transition-colors ${
                    inCart
                      ? 'border-primary/40 ring-1 ring-primary/15'
                      : 'border-surface-container/70 dark:border-slate-800'
                  } ${isOut ? 'opacity-65' : ''}`}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <SafeImage
                      src={prod.imageUrl}
                      alt={prod.name}
                      className="w-12 h-12 rounded-xl object-cover shrink-0 bg-surface-container-low"
                      fallbackIcon="inventory_2"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                        {prod.name}
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-outline mt-0.5">
                        <span className="font-mono">{prod.barcode || prod.sku}</span>
                        <span>•</span>
                        <span
                          className={`font-semibold tabular-nums ${
                            isOut
                              ? 'text-error'
                              : isLow
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {isOut
                            ? 'Omborda tugagan'
                            : prod.stockQty !== null
                            ? `${prod.stockQty} ${prod.unit} bor`
                            : 'Mavjud'}
                        </span>
                      </div>
                      <div className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums mt-0.5">
                        {formatSum(prod.price)} so‘m
                      </div>
                    </div>
                  </div>

                  {inCart ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => updatePosCartQty(prod.id, -1)}
                        className="w-8 h-8 rounded-xl bg-surface-container dark:bg-slate-800 font-bold text-sm flex items-center justify-center cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">
                        {inCart.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAdd(prod)}
                        className="w-8 h-8 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center justify-center cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={() => handleAdd(prod)}
                      className="h-9 px-3.5 rounded-xl bg-secondary-container text-primary hover:bg-primary hover:text-on-primary disabled:opacity-40 text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <span className="material-symbols-outlined text-[16px]">add</span>
                      <span>Savatchaga</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom Sticky Cart Bar */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] text-outline">
              Savatcha · {cartItemCount} ta mahsulot
            </div>
            <div className="text-base font-extrabold text-on-surface dark:text-white tabular-nums">
              {formatSum(cartTotal)} so‘m
            </div>
          </div>
          <button
            type="button"
            disabled={posCart.length === 0}
            onClick={() => navigate('pos-cart')}
            className="h-11 px-5 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <span>Savatcha</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
