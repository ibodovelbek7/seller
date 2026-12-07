import React, { useMemo, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Product } from '../types';

export const PosScannerScreen: React.FC = () => {
  const {
    stores,
    products,
    selectedStoreId,
    posCart,
    posDiscount,
    addPosCartItem,
    updatePosCartQty,
    navigate,
    showToast,
  } = useApp();

  const store = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const storeProducts = useMemo(
    () => products.filter((p) => p.storeId === store.id && p.isActive && p.stock > 0),
    [products, store.id]
  );

  const [torchOn, setTorchOn] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const [continuousMode, setContinuousMode] = useState(true);
  const [lastScanned, setLastScanned] = useState<Product | null>(
    () => storeProducts[0] || null
  );

  const cartItemCount = posCart.reduce((acc, item) => acc + item.qty, 0);
  const cartSubtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
  const cartTotal = Math.max(0, cartSubtotal - Math.min(cartSubtotal, posDiscount));

  const handleSimulateScan = (prod: Product) => {
    setLastScanned(prod);
    const added = addPosCartItem(prod.id, 1);
    if (added) {
      showToast(
        `${prod.name.uz} (+1) skanerlandi${soundOn ? ' • Bip' : ''}`,
        'barcode_scanner'
      );
      if (!continuousMode) {
        navigate('pos-cart');
      }
    }
  };

  const handleUndoLast = () => {
    if (!lastScanned) return;
    updatePosCartQty(lastScanned.id, -1);
    showToast(`${lastScanned.name.uz} (-1) bekor qilindi`, 'undo');
  };

  return (
    <AppShell
      mode="stack"
      title="Shtrix-kod skaneri"
      rightAction={
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Fonar"
            onClick={() => setTorchOn((v) => !v)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              torchOn
                ? 'bg-amber-400 text-slate-950'
                : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {torchOn ? 'flashlight_on' : 'flashlight_off'}
            </span>
          </button>
          <button
            type="button"
            aria-label="Ovozli signal"
            onClick={() => setSoundOn((v) => !v)}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              soundOn
                ? 'bg-secondary-container text-primary'
                : 'bg-surface-container-low dark:bg-slate-800 text-on-surface-variant'
            }`}
          >
            <span className="material-symbols-outlined text-[20px]">
              {soundOn ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>
      }
    >
      <div className="max-w-2xl mx-auto flex flex-col gap-4 pb-28">
        {/* Continuous Scan Toggle */}
        <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-3.5 border border-surface-container/60 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-secondary-container text-primary flex items-center justify-center shrink-0">
              <span className="material-symbols-outlined text-[20px]">all_inclusive</span>
            </div>
            <div>
              <div className="text-xs font-bold text-on-surface dark:text-white">
                Uzluksiz skanerlash rejimi
              </div>
              <div className="text-[11px] text-outline">
                {continuousMode
                  ? 'Har bir skan savatchaga avtomatik +1 qo‘shadi'
                  : 'Bir mahsulot skanerlangach savatchaga o‘tadi'}
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={continuousMode}
            onClick={() => setContinuousMode((v) => !v)}
            className={`w-11 h-6 rounded-full p-0.5 transition-colors cursor-pointer shrink-0 ${
              continuousMode ? 'bg-primary' : 'bg-surface-container-highest dark:bg-slate-700'
            }`}
          >
            <div
              className={`w-5 h-5 rounded-full bg-white shadow transition-transform ${
                continuousMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Camera Viewfinder Frame */}
        <div
          className={`relative rounded-3xl overflow-hidden border transition-colors ${
            torchOn
              ? 'bg-slate-800 border-amber-400/50'
              : 'bg-slate-950 border-slate-800'
          } p-6 sm:p-8 flex flex-col items-center justify-center min-h-[260px]`}
        >
          <div className="relative w-64 max-w-full h-40 rounded-2xl border border-white/15 bg-black/30 flex items-center justify-center">
            {/* Viewfinder Corners */}
            <span className="absolute -top-0.5 -left-0.5 w-6 h-6 border-t-3 border-l-3 border-emerald-400 rounded-tl-xl" />
            <span className="absolute -top-0.5 -right-0.5 w-6 h-6 border-t-3 border-r-3 border-emerald-400 rounded-tr-xl" />
            <span className="absolute -bottom-0.5 -left-0.5 w-6 h-6 border-b-3 border-l-3 border-emerald-400 rounded-bl-xl" />
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 border-b-3 border-r-3 border-emerald-400 rounded-br-xl" />

            {/* Laser Line */}
            <div className="w-[88%] h-0.5 bg-gradient-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399]" />

            <div className="absolute bottom-2.5 inset-x-0 text-center text-[11px] font-medium text-emerald-200/90 tabular-nums">
              {lastScanned ? `EAN: ${lastScanned.barcode}` : 'Shtrix-kodni ramkaga tuting'}
            </div>
          </div>

          <p className="text-xs text-slate-300 mt-4 text-center">
            Pastdagi mahsulot shtrix-kodlaridan birini bosib skanerni sinab ko‘ring
          </p>

          <div className="flex flex-wrap justify-center gap-2 mt-3">
            {storeProducts.slice(0, 4).map((prod) => (
              <button
                key={prod.id}
                type="button"
                onClick={() => handleSimulateScan(prod)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-emerald-500/25 border border-white/15 text-white text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[15px] text-emerald-300">
                  qr_code_scanner
                </span>
                <span className="truncate max-w-[130px]">{prod.name.uz}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Last Detected Product Card */}
        {lastScanned && (
          <div className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm border border-primary/25 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="inline-flex items-center gap-1.5 font-bold text-primary">
                <span className="material-symbols-outlined text-[16px]">check_circle</span>
                <span>Oxirgi aniqlangan mahsulot</span>
              </span>
              <span className="font-mono text-[11px] text-outline tabular-nums">
                {lastScanned.barcode}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <SafeImage
                src={lastScanned.images[0]}
                alt={lastScanned.name.uz}
                className="w-14 h-14 rounded-xl object-cover shrink-0 bg-surface-container-low"
                fallbackIcon="inventory_2"
              />
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-bold text-on-surface dark:text-white truncate">
                  {lastScanned.name.uz}
                </h4>
                <div className="flex items-center gap-2 mt-0.5 text-xs">
                  <span className="font-extrabold text-primary tabular-nums">
                    {formatSum(
                      Math.round(lastScanned.price * (1 - lastScanned.discountPercent / 100))
                    )}{' '}
                    so‘m
                  </span>
                  <span className="text-outline">•</span>
                  <span className="text-outline tabular-nums">
                    Omborda: {lastScanned.stock} {lastScanned.unit}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => handleSimulateScan(lastScanned)}
                className="flex-1 h-10 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[17px]">add</span>
                <span>Yana +1 qo‘shish</span>
              </button>
              <button
                type="button"
                onClick={handleUndoLast}
                className="h-10 px-3.5 rounded-xl bg-surface-container dark:bg-slate-800 text-xs font-semibold text-error flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <span className="material-symbols-outlined text-[17px]">undo</span>
                <span>Bekor qilish</span>
              </button>
            </div>
          </div>
        )}

        {/* Manual Code Search Action */}
        <button
          type="button"
          onClick={() => navigate('pos-search')}
          className="h-11 rounded-2xl bg-surface-container-lowest dark:bg-slate-900 border border-surface-container dark:border-slate-800 text-xs font-bold text-on-surface dark:text-white flex items-center justify-center gap-2 hover:bg-surface-container-low transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-[18px] text-primary">keyboard</span>
          <span>Shtrix-kodni qo‘lda kiritish (Tezkor qidiruv)</span>
        </button>
      </div>

      {/* Bottom Sticky Cart Bar */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 p-3.5 pb-safe bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-xl border-t border-surface-container dark:border-slate-800">
        <div className="max-w-2xl mx-auto flex items-center justify-between gap-3">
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
            <span>Savatchaga o‘tish</span>
            <span className="material-symbols-outlined text-[18px]">arrow_forward</span>
          </button>
        </div>
      </div>
    </AppShell>
  );
};
