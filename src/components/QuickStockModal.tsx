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
  } = useApp();

  const product = products.find((p) => p.id === quickStockProductId);
  const store = stores.find((s) => s.id === product?.storeId);

  const [stock, setStock] = useState(0);
  const [threshold, setThreshold] = useState(5);

  useEffect(() => {
    if (product) {
      setStock(product.stock);
      setThreshold(product.threshold);
    }
  }, [product]);

  if (!quickStockProductId || !product) return null;

  const finalPrice =
    product.discountPercent > 0
      ? Math.round(product.price * (1 - product.discountPercent / 100))
      : product.price;

  const statusMeta =
    stock === 0
      ? {
          boxClass: 'bg-error-container/40 dark:bg-red-950/50',
          textClass: 'text-on-error-container dark:text-red-200',
          icon: 'cancel',
          iconClass: 'text-error',
          label: 'Yangi holat: Tugagan (Faol emas)',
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
          label: 'Yangi holat: Yetarli zaxira (Faol)',
        };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-inverse-surface/50 backdrop-blur-sm p-0 sm:p-4">
      <div className="w-full max-w-md bg-surface-container-lowest dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden">
        {/* Drag Handle */}
        <div className="w-full flex justify-center pt-3 pb-1">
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
              Tezkor qoldiq yangilash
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

          {product.stock <= product.threshold && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-error-container/35 dark:bg-red-950/50 text-on-error-container dark:text-red-200">
              <span className="material-symbols-outlined text-[16px] text-error shrink-0 animate-pulse">
                warning
              </span>
              <span className="text-xs font-semibold truncate">
                {product.stock === 0
                  ? 'Zaxira tugagan (0 dona)'
                  : `Zaxira kam (${product.stock} ${product.unit} qoldi)`}
              </span>
            </div>
          )}
        </div>

        {/* Main Stepper */}
        <div className="px-4 py-3 flex flex-col items-center">
          <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 uppercase tracking-wider mb-2">
            Yangi mavjud miqdor
          </span>

          <div className="flex items-center justify-center gap-4 w-full max-w-[280px]">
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

          {/* Quick Shortcuts */}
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
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={() => updateProductStock(product.id, stock, threshold)}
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
