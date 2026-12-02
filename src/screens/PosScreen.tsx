import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { PosReceiptItem, PosTransaction } from '../types';

export const PosScreen: React.FC = () => {
  const {
    stores,
    products,
    selectedStoreId,
    posTransactions,
    posShiftOpen,
    togglePosShift,
    createPosSale,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isShiftOpen = posShiftOpen[store.id] ?? true;

  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === store.id && p.isActive),
    [products, store.id]
  );

  const [tab, setTab] = useState<'terminal' | 'history'>('terminal');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<PosReceiptItem[]>([]);
  const [customerName, setCustomerName] = useState('');
  const [paymentMethod, setPaymentMethod] =
    useState<PosTransaction['paymentMethod']>('Uzcard / Humo');
  const [lastReceipt, setLastReceipt] = useState<PosTransaction | null>(null);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return storeProducts;
    return storeProducts.filter(
      (p) =>
        p.name.uz.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.barcode.includes(q)
    );
  }, [storeProducts, search]);

  const addToCart = (productId: string) => {
    if (!isShiftOpen) return;
    const prod = storeProducts.find((p) => p.id === productId);
    if (!prod) return;
    const finalPrice = Math.round(prod.price * (1 - prod.discountPercent / 100));
    setCart((prev) => {
      const exists = prev.find((item) => item.productId === prod.id);
      if (exists) {
        return prev.map((item) =>
          item.productId === prod.id ? { ...item, qty: item.qty + 1 } : item
        );
      }
      return [...prev, { productId: prod.id, name: prod.name.uz, qty: 1, unitPrice: finalPrice }];
    });
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const cartTotal = cart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const storeReceipts = posTransactions.filter((t) => t.storeId === store.id);
  const shiftRevenue = storeReceipts.reduce((acc, r) => acc + r.totalAmount, 0);

  const handleCheckout = () => {
    if (!isShiftOpen || cart.length === 0) return;
    const receipt = createPosSale({
      storeId: store.id,
      customerName,
      paymentMethod,
      items: cart,
    });
    setCart([]);
    setCustomerName('');
    setLastReceipt(receipt);
  };

  return (
    <AppShell
      mode="stack"
      title="Kassa & POS Savdo"
      headerBadge={
        <button
          type="button"
          onClick={() => togglePosShift(store.id)}
          className={`px-2.5 py-1 rounded-full text-[11px] font-bold flex items-center gap-1.5 cursor-pointer ${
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
    >
      <div className="flex flex-col gap-5 pb-8">
        {/* Top Shift Summary & View Toggle */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[24px]">point_of_sale</span>
            </div>
            <div>
              <div className="text-xs text-outline">{store.name} · Joriy smena</div>
              <div className="text-lg font-bold text-on-surface dark:text-white tabular-nums">
                {formatSum(shiftRevenue)} so‘m{' '}
                <span className="text-xs font-normal text-outline">
                  ({storeReceipts.length} ta chek)
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex bg-surface-container-high dark:bg-slate-800 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setTab('terminal')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'terminal'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Terminal
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === 'history'
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary shadow-xs'
                    : 'text-on-surface-variant'
                }`}
              >
                Cheklar ({storeReceipts.length})
              </button>
            </div>

            <button
              type="button"
              onClick={() => togglePosShift(store.id)}
              className={`h-9 px-3.5 rounded-xl text-xs font-bold cursor-pointer ${
                isShiftOpen
                  ? 'bg-error-container text-error'
                  : 'bg-primary text-on-primary'
              }`}
            >
              {isShiftOpen ? 'Smenani yopish' : 'Smenani ochish'}
            </button>
          </div>
        </div>

        {tab === 'terminal' ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Catalog Grid */}
            <div className="lg:col-span-7 space-y-3">
              <div className="relative">
                <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[20px] text-outline">
                  search
                </span>
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Mahsulot nomi, SKU yoki shtrix-kod..."
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-sm border border-surface-container dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              {!isShiftOpen && (
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs text-amber-900 dark:text-amber-200 font-semibold">
                  Smena yopiq. Savdo qilish uchun yuqoridagi “Smenani ochish” tugmasini bosing.
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {filteredProducts.map((prod) => {
                  const price = Math.round(prod.price * (1 - prod.discountPercent / 100));
                  const inCart = cart.find((c) => c.productId === prod.id);
                  return (
                    <button
                      key={prod.id}
                      type="button"
                      disabled={!isShiftOpen || prod.stock === 0}
                      onClick={() => addToCart(prod.id)}
                      className={`text-left p-2.5 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border transition-all cursor-pointer disabled:opacity-50 ${
                        inCart
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-surface-container/70 dark:border-slate-800 hover:shadow-md'
                      }`}
                    >
                      <div className="relative h-24 rounded-xl overflow-hidden bg-surface-container-low mb-2">
                        <SafeImage
                          src={prod.images[0]}
                          alt={prod.name.uz}
                          className="w-full h-full object-cover"
                          fallbackIcon="lunch_dining"
                        />
                        {inCart && (
                          <span className="absolute top-1.5 right-1.5 px-2 py-0.5 rounded-full bg-primary text-on-primary text-[11px] font-bold">
                            {inCart.qty}×
                          </span>
                        )}
                      </div>
                      <h4 className="text-xs font-bold text-on-surface dark:text-white line-clamp-2 min-h-[32px]">
                        {prod.name.uz}
                      </h4>
                      <div className="flex items-center justify-between mt-1.5">
                        <span className="text-xs font-bold text-primary tabular-nums">
                          {formatSum(price)} so‘m
                        </span>
                        <span className="text-[10px] text-outline tabular-nums">
                          {prod.stock} {prod.unit}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right POS Receipt / Cart */}
            <div className="lg:col-span-5 bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-4 sticky top-20">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Joriy chek
                </h3>
                {cart.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setCart([])}
                    className="text-xs font-semibold text-error cursor-pointer"
                  >
                    Tozalash
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="py-8 text-center space-y-2 border border-dashed border-surface-container-highest dark:border-slate-700 rounded-xl">
                  <span className="material-symbols-outlined text-[32px] text-outline">
                    shopping_basket
                  </span>
                  <p className="text-xs text-outline">
                    Chap tarafdan mahsulotlarni bosib chekka qo‘shing
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-surface-container dark:divide-slate-800 max-h-64 overflow-y-auto">
                  {cart.map((item) => (
                    <div
                      key={item.productId}
                      className="py-2.5 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold truncate">{item.name}</div>
                        <div className="text-[11px] text-outline tabular-nums">
                          {formatSum(item.unitPrice)} so‘m
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, -1)}
                          className="w-7 h-7 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center font-bold cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-6 text-center text-xs font-bold tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.productId, 1)}
                          className="w-7 h-7 rounded-lg bg-surface-container dark:bg-slate-800 flex items-center justify-center font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-3 pt-2 border-t border-surface-container dark:border-slate-800">
                <div>
                  <label className="text-[11px] font-semibold text-outline block mb-1">
                    Mijoz (ixtiyoriy / Nasiya uchun majburiy)
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Zal mijozi"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-outline block mb-1.5">
                    To‘lov turi
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    {(
                      ['Naqd', 'Uzcard / Humo', 'Click / Payme', 'Nasiya'] as PosTransaction['paymentMethod'][]
                    ).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`h-9 rounded-xl text-xs font-semibold cursor-pointer ${
                          paymentMethod === m
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs font-semibold text-outline">Jami to‘lov:</span>
                  <span className="text-xl font-bold text-primary dark:text-emerald-400 tabular-nums">
                    {formatSum(cartTotal)} so‘m
                  </span>
                </div>

                <button
                  type="button"
                  disabled={!isShiftOpen || cart.length === 0}
                  onClick={handleCheckout}
                  className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-40 text-on-primary text-sm font-bold flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[20px]">receipt_long</span>
                  <span>Savdoni yakunlash (Chek)</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {storeReceipts.map((rec) => (
              <div
                key={rec.id}
                className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-surface-container/60 dark:border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-sm font-bold">{rec.receiptNumber}</span>
                    <span className="text-xs text-outline ml-2">{rec.timeLabel}</span>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container text-[11px] font-bold">
                    {rec.paymentMethod}
                  </span>
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-300">
                  Mijoz: <strong>{rec.customerName}</strong> · Kassir: {rec.cashierName}
                </div>
                <div className="p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800 space-y-1 text-xs">
                  {rec.items.map((it, idx) => (
                    <div key={idx} className="flex justify-between">
                      <span className="truncate pr-2">
                        {it.qty}× {it.name}
                      </span>
                      <span className="font-semibold shrink-0 tabular-nums">
                        {formatSum(it.qty * it.unitPrice)} so‘m
                      </span>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-xs text-outline">Jami chek</span>
                  <span className="text-base font-bold text-primary tabular-nums">
                    {formatSum(rec.totalAmount)} so‘m
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Receipt Preview Modal */}
      {lastReceipt && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/55 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="text-center space-y-1">
              <div className="w-12 h-12 rounded-full bg-secondary-container text-primary mx-auto flex items-center justify-center">
                <span className="material-symbols-outlined text-[26px]">check_circle</span>
              </div>
              <h3 className="text-base font-bold">{lastReceipt.receiptNumber} tayyor!</h3>
              <p className="text-xs text-outline">
                {store.name} · {lastReceipt.paymentMethod}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-surface-container-low dark:bg-slate-800 space-y-1.5 text-xs">
              {lastReceipt.items.map((it, i) => (
                <div key={i} className="flex justify-between">
                  <span>
                    {it.qty}× {it.name}
                  </span>
                  <span className="font-bold tabular-nums">
                    {formatSum(it.qty * it.unitPrice)} so‘m
                  </span>
                </div>
              ))}
              <div className="h-px bg-surface-container dark:bg-slate-700 my-1" />
              <div className="flex justify-between text-sm font-bold text-primary">
                <span>Jami</span>
                <span className="tabular-nums">{formatSum(lastReceipt.totalAmount)} so‘m</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setLastReceipt(null)}
              className="w-full h-11 rounded-xl bg-primary text-on-primary text-sm font-bold cursor-pointer"
            >
              Yangi savdoga o‘tish
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
