import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { PosStepBar } from '../components/PosStepBar';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { roundQuantity } from '../utils/orderItems';

export const PosCartScreen: React.FC = () => {
  const {
    products,
    posCart,
    posDiscount,
    posOrderNote,
    posCurrentShift,
    updatePosCartQty,
    removePosCartItem,
    clearPosCart,
    setPosDiscount,
    setPosOrderNote,
    navigate,
    showToast,
  } = useApp();

  const [discountOpen, setDiscountOpen] = useState(posDiscount > 0);
  const [customDiscountText, setCustomDiscountText] = useState(
    posDiscount > 0 ? String(posDiscount) : ''
  );

  const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
  const finalTotal = Math.max(0, subtotal - effectiveDiscount);
  const totalQty = roundQuantity(posCart.reduce((acc, item) => acc + item.qty, 0));

  const applyPresetDiscount = (amount: number) => {
    const capped = Math.min(subtotal, amount);
    setPosDiscount(capped);
    setCustomDiscountText(capped > 0 ? String(capped) : '');
  };

  const handleCustomDiscountChange = (val: string) => {
    const digits = val.replace(/\D/g, '');
    setCustomDiscountText(digits);
    const num = Number(digits || 0);
    setPosDiscount(Math.min(subtotal, num));
  };

  return (
    <AppShell
      mode="stack"
      title={`POS Savatcha (${totalQty})`}
      rightAction={
        posCart.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              clearPosCart();
              setCustomDiscountText('');
              setDiscountOpen(false);
              showToast('Savatcha tozalandi', 'delete_sweep');
            }}
            className="h-9 px-3 rounded-xl bg-error-container/70 text-error text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Tozalash
          </button>
        ) : undefined
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
        <PosStepBar currentStep={2} shiftOpen={Boolean(posCurrentShift?.is_open)} cartCount={totalQty} />
        {posCart.length === 0 ? (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-8 text-center border border-surface-container dark:border-slate-800 space-y-4">
            <div className="w-16 h-16 rounded-2xl bg-surface-container-low dark:bg-slate-800 text-outline mx-auto flex items-center justify-center">
              <span className="material-symbols-outlined text-[34px]">shopping_cart</span>
            </div>
            <div className="space-y-1">
              <h3 className="text-base font-bold text-on-surface dark:text-white">
                Savatcha hozircha bo‘sh
              </h3>
              <p className="text-xs text-outline">
                Savdo qilish uchun katalogdan mahsulot tanlang yoki shtrix-kodni skanerlang
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => navigate('pos')}
                className="h-10 px-4 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">point_of_sale</span>
                <span>Katalogga qaytish</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('pos-scanner')}
                className="h-10 px-4 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">
                  barcode_scanner
                </span>
                <span>Shtrix-kod skaner</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Quick Add Row */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('pos')}
                className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-primary flex items-center justify-center gap-1.5 hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">add_circle</span>
                <span>+ Mahsulot qo‘shish</span>
              </button>
              <button
                type="button"
                onClick={() => navigate('pos-scanner')}
                className="h-11 rounded-xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-1.5 hover:bg-surface-container-low cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px] text-primary">
                  barcode_scanner
                </span>
                <span>Shtrix-kod skaner</span>
              </button>
            </div>

            {/* Cart Items List */}
            <div className="space-y-2.5">
              {posCart.map((item) => {
                const prod = products.find((p) => p.id === item.productId);
                return (
                  <div
                    key={item.productId}
                    className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border border-surface-container/70 dark:border-slate-800 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <SafeImage
                        src={prod?.images[0]}
                        alt={item.name}
                        className="w-12 h-12 rounded-xl object-cover shrink-0 bg-surface-container-low"
                        fallbackIcon="inventory_2"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                          {item.name}
                        </div>
                        <div className="text-[11px] text-outline tabular-nums mt-0.5">
                          {formatSum(item.unitPrice)} so‘m · Jami:{' '}
                          <span className="font-bold text-primary dark:text-emerald-400">
                            {formatSum(item.qty * item.unitPrice)} so‘m
                          </span>
                        </div>
                        {prod && (
                          <div className="text-[10px] text-outline tabular-nums">
                            Omborda qoldiq: {prod.stock} {prod.unit}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label="Kamaytirish"
                        onClick={() => updatePosCartQty(item.productId, -1)}
                        className="w-8 h-8 rounded-xl bg-surface-container dark:bg-slate-800 font-bold text-sm flex items-center justify-center cursor-pointer"
                      >
                        -
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        aria-label="Ko‘paytirish"
                        onClick={() => updatePosCartQty(item.productId, 1)}
                        className="w-8 h-8 rounded-xl bg-primary text-on-primary font-bold text-sm flex items-center justify-center cursor-pointer"
                      >
                        +
                      </button>
                      <button
                        type="button"
                        aria-label="O‘chirish"
                        onClick={() => removePosCartItem(item.productId)}
                        className="w-8 h-8 rounded-xl text-error hover:bg-error-container/60 flex items-center justify-center cursor-pointer ml-1"
                      >
                        <span className="material-symbols-outlined text-[18px]">delete</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Discount Accordion */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-[20px] text-primary">
                    sell
                  </span>
                  <span className="text-xs font-bold text-on-surface dark:text-white">
                    Chegirma qo‘llash
                  </span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={discountOpen}
                  onClick={() => {
                    const next = !discountOpen;
                    setDiscountOpen(next);
                    if (!next) {
                      setPosDiscount(0);
                      setCustomDiscountText('');
                    }
                  }}
                  className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer ${
                    discountOpen ? 'bg-primary' : 'bg-surface-container-highest dark:bg-slate-700'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      discountOpen ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>

              {discountOpen && (
                <div className="space-y-2.5 pt-1">
                  <div className="flex flex-wrap gap-2">
                    {[3000, 5000, 10000].map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => applyPresetDiscount(preset)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold tabular-nums cursor-pointer ${
                          effectiveDiscount === Math.min(subtotal, preset)
                            ? 'bg-primary text-on-primary'
                            : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant'
                        }`}
                      >
                        -{formatSum(preset)} so‘m
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customDiscountText}
                    onChange={(e) => handleCustomDiscountChange(e.target.value)}
                    placeholder="Boshqa chegirma summasi (so‘m)"
                    className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs font-semibold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
                  />
                </div>
              )}
            </div>

            {/* Order Note */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-2">
              <label className="text-xs font-bold text-on-surface dark:text-white block">
                Savdo izohi (ixtiyoriy)
              </label>
              <input
                type="text"
                value={posOrderNote}
                onChange={(e) => setPosOrderNote(e.target.value)}
                placeholder="Masalan: Sovg‘a paketiga solish..."
                className="w-full h-10 px-3 rounded-xl bg-surface-container-low dark:bg-slate-800 text-xs focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            {/* Totals Breakdown */}
            <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 border border-surface-container/70 dark:border-slate-800 space-y-2 text-xs">
              <div className="flex items-center justify-between text-outline">
                <span>Mahsulotlar ({totalQty} dona)</span>
                <span className="font-semibold text-on-surface dark:text-slate-200 tabular-nums">
                  {formatSum(subtotal)} so‘m
                </span>
              </div>
              {effectiveDiscount > 0 && (
                <div className="flex items-center justify-between text-emerald-700 dark:text-emerald-400">
                  <span>Chegirma</span>
                  <span className="font-bold tabular-nums">-{formatSum(effectiveDiscount)} so‘m</span>
                </div>
              )}
              <div className="h-px bg-surface-container dark:bg-slate-800 my-1" />
              <div className="flex items-center justify-between text-sm font-extrabold">
                <span>To‘lanadigan summa</span>
                <span className="text-lg text-primary dark:text-emerald-400 tabular-nums">
                  {formatSum(finalTotal)} so‘m
                </span>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Bottom Sticky CTA */}
      {posCart.length > 0 && (
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
          <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] text-outline">Jami to‘lov</div>
              <div className="text-lg font-extrabold text-primary dark:text-emerald-400 tabular-nums">
                {formatSum(finalTotal)} so‘m
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('pos-checkout')}
              className="h-12 px-6 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold flex items-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>To‘lovga o‘tish</span>
              <span className="material-symbols-outlined text-[19px]">arrow_forward</span>
            </button>
          </div>
        </div>
      )}
    </AppShell>
  );
};
