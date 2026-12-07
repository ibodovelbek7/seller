import React, { useEffect, useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { CardGridSkeleton } from '../components/Skeleton';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const PosScreen: React.FC = () => {
  const {
    stores,
    products,
    selectedStoreId,
    posTransactions,
    posShiftOpen,
    posCart,
    posDiscount,
    togglePosShift,
    addPosCartItem,
    updatePosCartQty,
    clearPosCart,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isShiftOpen = posShiftOpen[store.id] ?? true;

  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === store.id && p.isActive),
    [products, store.id]
  );

  const categories = useMemo(() => {
    const map = new Map<string, string>();
    storeProducts.forEach((p) => {
      if (p.categoryKey && p.category) {
        map.set(p.categoryKey, p.category);
      }
    });
    return [{ key: 'all', label: 'Barchasi' }].concat(
      Array.from(map.entries()).map(([key, label]) => ({ key, label }))
    );
  }, [storeProducts]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [inlineQuery, setInlineQuery] = useState<string>('');
  const [loadingCat, setLoadingCat] = useState<boolean>(false);

  useEffect(() => {
    setLoadingCat(true);
    const t = window.setTimeout(() => setLoadingCat(false), 120);
    return () => window.clearTimeout(t);
  }, [selectedCategory, selectedStoreId]);

  const fastMovingProducts = useMemo(
    () =>
      [...storeProducts]
        .filter((p) => p.stock > 0)
        .sort((a, b) => b.soldCount - a.soldCount)
        .slice(0, 4),
    [storeProducts]
  );

  const filteredProducts = useMemo(() => {
    const q = inlineQuery.trim().toLowerCase();
    return storeProducts.filter((p) => {
      const catMatch = selectedCategory === 'all' || p.categoryKey === selectedCategory;
      const queryMatch =
        !q ||
        p.name.uz.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q);
      return catMatch && queryMatch;
    });
  }, [storeProducts, selectedCategory, inlineQuery]);

  const storeReceipts = posTransactions.filter((t) => t.storeId === store.id);
  const shiftRevenue = storeReceipts
    .filter((t) => (t.dateBucket ?? 'today') === 'today' && t.status !== 'refunded')
    .reduce((acc, r) => acc + r.totalAmount, 0);

  const cartItemCount = posCart.reduce((acc, item) => acc + item.qty, 0);
  const cartSubtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const cartTotal = Math.max(0, cartSubtotal - Math.min(cartSubtotal, posDiscount));

  const handleAdd = (productId: string, name: string) => {
    if (!isShiftOpen) {
      showToast('Avval kassa smenasini oching', 'lock');
      return;
    }
    const ok = addPosCartItem(productId, 1);
    if (ok) {
      showToast(`${name} savatchaga qo‘shildi`, 'add_shopping_cart');
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa Asosiy (POS)"
      headerBadge={
        <button
          type="button"
          onClick={() => togglePosShift(store.id)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
            isShiftOpen
              ? 'bg-secondary-container text-on-secondary-container'
              : 'bg-error-container text-error'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${isShiftOpen ? 'bg-primary' : 'bg-error'}`}
          />
          <span>{isShiftOpen ? 'Smena ochiq' : 'Smena yopiq'}</span>
        </button>
      }
      rightAction={
        <button
          type="button"
          aria-label="Shtrix-kod skaneri"
          onClick={() => navigate('pos-scanner')}
          className="w-10 h-10 rounded-full bg-secondary-container/70 text-primary flex items-center justify-center hover:bg-secondary-container transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[21px]">barcode_scanner</span>
        </button>
      }
    >
      <div className="flex flex-col gap-5 pb-28 lg:pb-10">
        {/* Store Shift Banner + Quick Terminal Nav */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">point_of_sale</span>
            </div>
            <div className="min-w-0">
              <div className="text-xs text-outline dark:text-slate-400 truncate">
                {store.name} · Kassa #01
              </div>
              <div className="text-lg font-bold text-on-surface dark:text-white tabular-nums">
                {formatSum(shiftRevenue)} so‘m{' '}
                <span className="text-xs font-normal text-outline">
                  ({storeReceipts.filter((t) => (t.dateBucket ?? 'today') === 'today').length} ta chek)
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('pos-history')}
              className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">receipt_long</span>
              <span>Tarix</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('pos-analytics')}
              className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">analytics</span>
              <span>Tahlil</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('pos-shift')}
              className="h-9 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold flex items-center gap-1.5 hover:bg-surface-container transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span className="material-symbols-outlined text-[17px] text-primary">
                assignment_turned_in
              </span>
              <span>Smena / Z</span>
            </button>
            <button
              type="button"
              onClick={() => togglePosShift(store.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer whitespace-nowrap shrink-0 ${
                isShiftOpen
                  ? 'bg-error-container text-error'
                  : 'bg-primary text-on-primary'
              }`}
            >
              {isShiftOpen ? 'Smenani yopish' : 'Smenani ochish'}
            </button>
          </div>
        </section>

        {!isShiftOpen && (
          <div className="p-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-amber-900 dark:text-amber-200 font-semibold">
              <span className="material-symbols-outlined text-[20px]">lock</span>
              <span>Smena yopiq. Savdo boshlash uchun kassa smenasini oching.</span>
            </div>
            <button
              type="button"
              onClick={() => togglePosShift(store.id)}
              className="px-3 py-1.5 rounded-xl bg-primary text-on-primary text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              Smenani ochish
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Main POS Catalog Column */}
          <div className="lg:col-span-8 space-y-5">
            {/* Search & Scanner Quick Strip */}
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                  search
                </span>
                <input
                  type="text"
                  value={inlineQuery}
                  onChange={(e) => setInlineQuery(e.target.value)}
                  placeholder="Mahsulot nomi, SKU yoki shtrix-kod..."
                  className="w-full h-11 pl-10 pr-24 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="button"
                  onClick={() => navigate('pos-search')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 px-2.5 py-1 rounded-lg bg-surface-container-low dark:bg-slate-800 text-[11px] font-bold text-primary hover:bg-surface-container cursor-pointer whitespace-nowrap"
                >
                  Tez qidiruv
                </button>
              </div>
              <button
                type="button"
                onClick={() => navigate('pos-scanner')}
                className="h-11 px-3.5 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-primary font-bold text-xs flex items-center gap-1.5 hover:border-primary/40 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <span className="material-symbols-outlined text-[20px]">barcode_scanner</span>
                <span className="hidden sm:inline">Skaner</span>
              </button>
            </div>

            {/* Fast Moving 2x2 Grid */}
            {!inlineQuery && selectedCategory === 'all' && fastMovingProducts.length > 0 && (
              <section className="space-y-2.5">
                <div className="flex items-center justify-between px-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[18px] text-amber-500 material-symbols-filled">
                      bolt
                    </span>
                    <h2 className="text-sm font-bold text-on-surface dark:text-white">
                      Tez-tez sotiladiganlar
                    </h2>
                  </div>
                  <span className="text-[11px] font-medium text-outline">
                    1 bosish bilan savatga
                  </span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {fastMovingProducts.map((prod) => {
                    const price = Math.round(prod.price * (1 - prod.discountPercent / 100));
                    const inCart = posCart.find((c) => c.productId === prod.id);
                    return (
                      <button
                        key={prod.id}
                        type="button"
                        disabled={!isShiftOpen || prod.stock <= 0}
                        onClick={() => handleAdd(prod.id, prod.name.uz)}
                        className={`text-left p-3 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all cursor-pointer disabled:opacity-45 active:scale-[0.98] ${
                          inCart
                            ? 'border-primary ring-2 ring-primary/15'
                            : 'border-surface-container/70 dark:border-slate-800 hover:border-primary/30'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-1.5">
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-surface-container-low dark:bg-slate-800 text-outline">
                            {prod.category}
                          </span>
                          {inCart && (
                            <span className="px-1.5 py-0.5 rounded-full bg-primary text-on-primary text-[10px] font-bold tabular-nums">
                              {inCart.qty}×
                            </span>
                          )}
                        </div>
                        <div className="text-xs font-bold text-on-surface dark:text-white line-clamp-1">
                          {prod.name.uz}
                        </div>
                        <div className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums mt-1">
                          {formatSum(price)} so‘m
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Category Filter Chips */}
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
              {categories.map((cat) => {
                const active = selectedCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => setSelectedCategory(cat.key)}
                    className={`h-9 px-3.5 rounded-full text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-primary text-on-primary shadow-xs'
                        : 'bg-surface-container-lowest dark:bg-slate-900 text-on-surface-variant dark:text-slate-300 border border-surface-container dark:border-slate-800 hover:bg-surface-container-low'
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>

            {/* Product Catalog Grid */}
            {loadingCat ? (
              <CardGridSkeleton count={6} />
            ) : filteredProducts.length === 0 ? (
              <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-8 text-center border border-dashed border-surface-container-highest dark:border-slate-700 space-y-2">
                <span className="material-symbols-outlined text-[36px] text-outline">
                  search_off
                </span>
                <p className="text-sm font-semibold text-on-surface dark:text-white">
                  Mos mahsulot topilmadi
                </p>
                <p className="text-xs text-outline">
                  Qidiruv so‘zini o‘zgartiring yoki shtrix-kod skanerini ishlating
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {filteredProducts.map((prod) => {
                  const price = Math.round(prod.price * (1 - prod.discountPercent / 100));
                  const inCart = posCart.find((c) => c.productId === prod.id);
                  const isLow = prod.stock > 0 && prod.stock <= prod.threshold;
                  const isOut = prod.stock <= 0;

                  return (
                    <div
                      key={prod.id}
                      className={`flex flex-col justify-between p-2.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all ${
                        inCart
                          ? 'border-primary ring-2 ring-primary/15'
                          : 'border-surface-container/70 dark:border-slate-800 hover:shadow-sm'
                      } ${isOut ? 'opacity-60' : ''}`}
                    >
                      <button
                        type="button"
                        disabled={!isShiftOpen || isOut}
                        onClick={() => handleAdd(prod.id, prod.name.uz)}
                        className="text-left cursor-pointer disabled:cursor-not-allowed"
                      >
                        <div className="relative h-24 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 mb-2">
                          <SafeImage
                            src={prod.images[0]}
                            alt={prod.name.uz}
                            className="w-full h-full object-cover"
                            fallbackIcon="inventory_2"
                          />
                          {inCart && (
                            <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold tabular-nums shadow-sm">
                              {inCart.qty}×
                            </span>
                          )}
                          <span
                            className={`absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold backdrop-blur-sm tabular-nums ${
                              isOut
                                ? 'bg-error text-on-error'
                                : isLow
                                ? 'bg-amber-500/90 text-white'
                                : 'bg-slate-900/65 text-white'
                            }`}
                          >
                            {isOut ? 'Tugagan' : `${prod.stock} ${prod.unit}`}
                          </span>
                        </div>

                        <h4 className="text-xs font-bold text-on-surface dark:text-white line-clamp-2 min-h-[32px]">
                          {prod.name.uz}
                        </h4>
                      </button>

                      <div className="flex items-center justify-between gap-2 mt-2 pt-1.5 border-t border-surface-container/60 dark:border-slate-800">
                        <span className="text-xs font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                          {formatSum(price)} so‘m
                        </span>
                        {inCart ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              aria-label="Kamaytirish"
                              onClick={() => updatePosCartQty(prod.id, -1)}
                              className="w-6 h-6 rounded-lg bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                              -
                            </button>
                            <button
                              type="button"
                              aria-label="Ko‘paytirish"
                              onClick={() => handleAdd(prod.id, prod.name.uz)}
                              className="w-6 h-6 rounded-lg bg-primary text-on-primary text-xs font-bold flex items-center justify-center cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={!isShiftOpen || isOut}
                            onClick={() => handleAdd(prod.id, prod.name.uz)}
                            className="w-7 h-7 rounded-lg bg-secondary-container text-primary flex items-center justify-center hover:bg-primary hover:text-on-primary disabled:opacity-40 transition-colors cursor-pointer"
                            aria-label="Savatchaga qo‘shish"
                          >
                            <span className="material-symbols-outlined text-[18px]">add</span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Desktop Side-Cart Preview */}
          <aside className="hidden lg:flex lg:col-span-4 flex-col bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4 sticky top-20">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Joriy savatcha
                </h3>
                <p className="text-xs text-outline">{cartItemCount} ta mahsulot tanlandi</p>
              </div>
              {posCart.length > 0 && (
                <button
                  type="button"
                  onClick={clearPosCart}
                  className="text-xs font-semibold text-error hover:underline cursor-pointer"
                >
                  Tozalash
                </button>
              )}
            </div>

            {posCart.length === 0 ? (
              <div className="py-10 text-center space-y-2 border border-dashed border-surface-container-highest dark:border-slate-700 rounded-xl">
                <span className="material-symbols-outlined text-[32px] text-outline">
                  shopping_basket
                </span>
                <p className="text-xs text-outline px-4">
                  Savdo boshlash uchun mahsulot kartasini bosing yoki skanerni oching
                </p>
              </div>
            ) : (
              <div className="divide-y divide-surface-container dark:divide-slate-800 max-h-72 overflow-y-auto pr-1">
                {posCart.map((item) => (
                  <div key={item.productId} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-on-surface dark:text-white truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-outline tabular-nums">
                        {formatSum(item.unitPrice)} × {item.qty} ={' '}
                        <span className="font-semibold text-on-surface dark:text-slate-200">
                          {formatSum(item.qty * item.unitPrice)} so‘m
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => updatePosCartQty(item.productId, -1)}
                        className="w-7 h-7 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center font-bold text-xs cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updatePosCartQty(item.productId, 1)}
                        className="w-7 h-7 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center font-bold text-xs cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-surface-container dark:border-slate-800 space-y-3">
              {posDiscount > 0 && (
                <div className="flex items-center justify-between text-xs text-emerald-700 dark:text-emerald-400">
                  <span>Chegirma</span>
                  <span className="font-bold tabular-nums">-{formatSum(posDiscount)} so‘m</span>
                </div>
              )}
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-outline">Jami summa</span>
                <span className="text-xl font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                  {formatSum(cartTotal)} so‘m
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={posCart.length === 0}
                  onClick={() => navigate('pos-cart')}
                  className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold text-on-surface dark:text-white disabled:opacity-40 hover:bg-surface-container-high cursor-pointer"
                >
                  Savatcha ({cartItemCount})
                </button>
                <button
                  type="button"
                  disabled={!isShiftOpen || posCart.length === 0}
                  onClick={() => navigate('pos-checkout')}
                  className="h-11 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
                >
                  <span>To‘lov</span>
                  <span className="material-symbols-outlined text-[17px]">arrow_forward</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Mobile / Tablet Sticky Bottom Cart Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800 shadow-[0_-4px_20px_rgba(0,0,0,0.08)]">
        <div className="max-w-lg mx-auto flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-medium text-outline">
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
            className="h-11 px-4 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-xs font-bold flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <span className="material-symbols-outlined text-[18px]">shopping_bag</span>
            <span>Savatcha</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
