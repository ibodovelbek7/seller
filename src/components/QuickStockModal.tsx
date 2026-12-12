import React, { useEffect, useState } from 'react';
import { SafeImage } from './SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';

export const QuickStockModal: React.FC = () => {
  const {
    quickStockProductId,
    closeQuickStock,
    products,
    stores,
    updateProductStock,
    toggleProductInStock,
  } = useApp();

  const product = products.find((p) => p.id === quickStockProductId);
  const store = stores.find((s) => s.id === product?.storeId);

  const [stock, setStock] = useState(0);
  const [threshold, setThreshold] = useState(5);
  const [stopNotes, setStopNotes] = useState('');
  const [togglingStop, setTogglingStop] = useState(false);

  useEffect(() => {
    if (product) {
      setStock(product.stock);
      setThreshold(product.threshold);
      setStopNotes('');
    }
  }, [product]);

  if (!quickStockProductId || !product) return null;

  const finalPrice =
    product.finalPrice !== undefined
      ? product.finalPrice
      : product.discountPercent > 0
      ? Math.round(product.price * (1 - product.discountPercent / 100))
      : product.price;

  const statusMeta = !product.inStock
    ? {
        boxClass: 'bg-error-container/40 dark:bg-red-950/50',
        textClass: 'text-on-error-container dark:text-red-200',
        icon: 'block',
        iconClass: 'text-error',
        label: 'Stop-listda (Mijozlarga vaqtincha yopiq)',
      }
    : stock === 0
    ? {
        boxClass: 'bg-error-container/40 dark:bg-red-950/50',
        textClass: 'text-on-error-container dark:text-red-200',
        icon: 'cancel',
        iconClass: 'text-error',
        label: 'Yangi holat: Tugagan (0 qoldiq)',
      }
    : stock <= threshold
    ? {
        boxClass: 'bg-tertiary-fixed/60 dark:bg-amber-950/50',
        textClass: 'text-on-tertiary-fixed dark:text-amber-200',
        icon: 'error',
        iconClass: 'text-amber-600',
        label: 'Yangi holat: Zaxira kam (Ogohlantirish)',
      }
    : {
        boxClass: 'bg-secondary-container/50 dark:bg-emerald-950/50',
        textClass: 'text-on-secondary-container dark:text-emerald-200',
        icon: 'check_circle',
        iconClass: 'text-primary dark:text-emerald-400',
        label: 'Yangi holat: Sotuvda mavjud (Faol)',
      };

  const handleToggleStopList = async () => {
    setTogglingStop(true);
    try {
      await toggleProductInStock(product.id, !product.inStock, stopNotes.trim() || undefined);
    } finally {
      setTogglingStop(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-inverse-surface/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden max-h-[92vh] overflow-y-auto">
        {/* Drag Handle */}
        <div className="w-full flex justify-center pt-3 pb-1 shrink-0">
          <div className="w-12 h-1.5 rounded-full bg-outline-variant/60 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="px-4 pt-1 pb-3 flex items-start justify-between">
          <div className="min-w-0 pr-2">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-[11px] font-semibold">
              <span className="material-symbols-outlined text-[14px] mr-1 text-primary">
                storefront
              </span>
              {store?.name || 'Do‘kon'}
            </span>
            <h2 className="text-lg font-bold text-on-surface dark:text-white tracking-tight mt-1">
              Stop-list va qoldiq
            </h2>
          </div>

          <button
            type="button"
            aria-label="Yopish"
            onClick={closeQuickStock}
            className="w-10 h-10 rounded-full flex items-center justify-center text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high dark:hover:bg-slate-800 active:scale-95 transition-all cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">close</span>
          </button>
        </div>

        {/* Product Summary Card */}
        <div className="mx-4 mb-2 p-2.5 rounded-xl bg-surface-container-low dark:bg-slate-800/80 space-y-2">
          <div className="flex items-center gap-2.5">
            <SafeImage
              src={product.images[0]}
              alt={product.name.uz}
              className="w-16 h-16 rounded-lg object-cover bg-surface-container-high shrink-0"
              fallbackIcon="fastfood"
            />
            <div className="min-w-0 flex-1">
              <span className="text-[11px] text-on-surface-variant dark:text-slate-400 truncate block">
                {product.category}
              </span>
              <div className="text-sm font-semibold text-on-surface dark:text-white truncate">
                {product.name.uz}
              </div>
              <div className="text-base font-bold text-primary dark:text-emerald-400 mt-0.5 tabular-nums">
                {formatSum(finalPrice)} so‘m
              </div>
            </div>
          </div>

          {/* Instant Stop-List Toggle */}
          <div className="p-2.5 rounded-lg bg-white dark:bg-slate-900 border border-surface-container dark:border-slate-700 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="text-xs font-bold text-on-surface dark:text-white">
                  Stop-list holati (Tezkor)
                </div>
                <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
                  {product.inStock
                    ? 'Hozir sotuvda bor — tugagan bo‘lsa to‘xtating'
                    : 'Stop-listda — qayta yoqish mumkin'}
                </div>
              </div>
              <button
                type="button"
                disabled={togglingStop}
                onClick={() => void handleToggleStopList()}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer shrink-0 disabled:opacity-50 ${
                  product.inStock
                    ? 'bg-error text-on-error hover:opacity-90'
                    : 'bg-primary text-on-primary hover:bg-primary-container'
                }`}
              >
                {togglingStop
                  ? 'Saqlanmoqda...'
                  : product.inStock
                  ? 'Stop-listga olish'
                  : 'Sotuvga qaytarish'}
              </button>
            </div>
            <input
              type="text"
              value={stopNotes}
              onChange={(e) => setStopNotes(e.target.value)}
              placeholder="Izoh (ixtiyoriy, masalan: Kechga tayyor bo‘ladi)"
              className="w-full h-8 px-2.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-xs text-on-surface dark:text-white outline-none"
            />
          </div>
        </div>

        {/* Warehouse 1:1 Stock Stepper */}
        <div className="px-4 py-3 flex flex-col items-center">
          <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider mb-1">
            Ombor qoldig‘i (1:1 bog‘langan mahsulotlar uchun)
          </span>
          {!product.isStockTracked && (
            <p className="text-[11px] text-amber-700 dark:text-amber-300 text-center mb-2">
              Bu mahsulotga 1:1 ombor elementi bog‘lanmagan bo‘lishi mumkin — tezkor o‘chirish uchun yuqoridagi Stop-listdan foydalaning.
            </p>
          )}

          <div className="flex items-center justify-center gap-4 w-full max-w-[280px] mt-1">
            <button
              type="button"
              aria-label="Kamaytirish"
              onClick={() => setStock((s) => Math.max(0, s - 1))}
              className="w-12 h-12 rounded-full bg-surface-container-high dark:bg-slate-800 hover:bg-surface-container-highest active:scale-90 text-on-surface dark:text-white flex items-center justify-center transition-transform shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[24px]">remove</span>
            </button>

            <div className="flex flex-col items-center flex-1">
              <input
                type="number"
                inputMode="numeric"
                min={0}
                max={9999}
                value={stock}
                onChange={(e) => setStock(Math.max(0, parseInt(e.target.value, 10) || 0))}
                className="w-full text-center text-4xl font-bold text-on-surface dark:text-white bg-transparent outline-none p-0 tabular-nums"
              />
              <span className="text-xs text-on-surface-variant dark:text-slate-400 font-medium -mt-0.5">
                {product.unit} (qoldiq)
              </span>
            </div>

            <button
              type="button"
              aria-label="Ko‘paytirish"
              onClick={() => setStock((s) => s + 1)}
              className="w-12 h-12 rounded-full bg-primary hover:bg-primary-container active:scale-90 text-on-primary flex items-center justify-center transition-transform shadow-md cursor-pointer"
            >
              <span className="material-symbols-outlined text-[24px]">add</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-4 w-full">
            {[5, 10, 25, 50].map((inc) => (
              <button
                key={inc}
                type="button"
                onClick={() => setStock((s) => s + inc)}
                className="px-3 py-1.5 rounded-full bg-surface-container-high dark:bg-slate-800 hover:bg-surface-container-highest active:scale-95 text-on-surface dark:text-slate-100 text-xs font-semibold transition-all cursor-pointer"
              >
                +{inc}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setStock(0)}
              className="px-3 py-1.5 rounded-full bg-error-container/45 hover:bg-error-container active:scale-95 text-on-error-container text-xs font-semibold flex items-center gap-1 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[15px]">block</span>
              Tugadi (0)
            </button>
          </div>
        </div>

        {/* Real-time Status Preview */}
        <div className="px-4 py-1">
          <div
            className={`w-full py-2 px-3 rounded-lg flex items-center justify-center gap-2 transition-colors ${statusMeta.boxClass}`}
          >
            <span
              className={`material-symbols-outlined material-symbols-filled text-[18px] ${statusMeta.iconClass}`}
            >
              {statusMeta.icon}
            </span>
            <span className={`text-xs font-semibold ${statusMeta.textClass}`}>
              {statusMeta.label}
            </span>
          </div>
        </div>

        {/* Threshold Micro-Stepper */}
        <div className="mx-4 my-2 p-3 rounded-xl bg-surface-container-low dark:bg-slate-800/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-on-surface dark:text-white truncate">
              Ogohlantirish chegarasi
            </div>
            <div className="text-[11px] text-on-surface-variant dark:text-slate-400">
              Kam qolganda Boshqaruvda ko‘rsatiladi
            </div>
          </div>
          <div className="flex items-center gap-1 bg-surface-container-highest dark:bg-slate-700 rounded-lg px-1.5 py-1 shrink-0">
            <button
              type="button"
              onClick={() => setThreshold((t) => Math.max(1, t - 1))}
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface dark:text-white hover:bg-surface-container active:scale-90 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">remove</span>
            </button>
            <div className="px-1.5 min-w-[48px] text-center text-xs font-bold text-on-surface dark:text-white tabular-nums">
              {threshold}{' '}
              <span className="font-normal text-on-surface-variant dark:text-slate-300">
                {product.unit}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setThreshold((t) => t + 1)}
              className="w-7 h-7 rounded flex items-center justify-center text-on-surface dark:text-white hover:bg-surface-container active:scale-90 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[16px]">add</span>
            </button>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="px-4 pt-2 pb-5 grid grid-cols-2 gap-2.5 pb-safe">
          <button
            type="button"
            onClick={closeQuickStock}
            className="h-12 rounded-xl bg-surface-container-high dark:bg-slate-800 hover:bg-surface-container-highest active:scale-[0.98] text-on-surface dark:text-slate-100 text-sm font-semibold flex items-center justify-center transition-all cursor-pointer"
          >
            Yopish
          </button>
          <button
            type="button"
            onClick={() => void updateProductStock(product.id, stock, threshold)}
            className="h-12 rounded-xl bg-primary hover:bg-primary-container active:scale-[0.98] text-on-primary text-sm font-bold flex items-center justify-center gap-1.5 transition-all shadow-md cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">check</span>
            <span>Qoldiqni saqlash</span>
          </button>
        </div>
      </div>
    </div>
  );
};
