import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Language, Product } from '../types';

const CATEGORY_CHOICES = [
  { key: 'lavash', label: 'Lavash & Fast Food' },
  { key: 'burgers', label: 'Burgerlar' },
  { key: 'pizza', label: 'Pitsa' },
  { key: 'drinks', label: 'Ichimliklar' },
  { key: 'desserts', label: 'Desertlar' },
];

export const EditProductScreen: React.FC = () => {
  const {
    products,
    selectedProductId,
    updateProduct,
    archiveProduct,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const product = products.find((p) => p.id === selectedProductId) || products[0];

  const [images, setImages] = useState<string[]>(product?.images ?? []);
  const [activeLang, setActiveLang] = useState<Language>('uz');
  const [names, setNames] = useState(
    product?.name ?? { uz: '', ru: '', en: '' }
  );
  const [descriptions, setDescriptions] = useState(
    product?.description ?? { uz: '', ru: '', en: '' }
  );
  const [categoryKey, setCategoryKey] = useState(product?.categoryKey ?? 'lavash');
  const [categoryLabel, setCategoryLabel] = useState(product?.category ?? 'Lavash & Fast Food');
  const [unit, setUnit] = useState<Product['unit']>(product?.unit ?? 'dona');
  const [price, setPrice] = useState(product?.price ?? 38000);
  const [discountPercent, setDiscountPercent] = useState(product?.discountPercent ?? 0);
  const [stock, setStock] = useState(product?.stock ?? 0);
  const [threshold, setThreshold] = useState(product?.threshold ?? 5);
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [prepTime, setPrepTime] = useState(product?.prepTimeMinutes ?? 15);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  if (!product) {
    return (
      <AppShell mode="stack" title="Mahsulot topilmadi" useCloseIcon>
        <div className="p-8 text-center">
          <button
            type="button"
            onClick={() => navigate('products')}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary font-semibold"
          >
            Katalogga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  const finalPrice =
    discountPercent > 0 ? Math.round(price - price * (discountPercent / 100)) : price;
  const savings = Math.max(0, price - finalPrice);

  const handleSetPrimary = (idx: number) => {
    setImages((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
    showToast('Asosiy muqova rasmi yangilandi', 'star');
  };

  const handleDeleteImage = (idx: number) => {
    if (images.length <= 1) {
      showToast('Kamida 1 ta rasm qolishi kerak', 'info');
      return;
    }
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUploadImage = (e: React.ChangeEvent<HTMLInputElement>, replaceIdx?: number) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (replaceIdx !== undefined) {
          setImages((prev) =>
            prev.map((item, i) => (i === replaceIdx ? (reader.result as string) : item))
          );
        } else {
          setImages((prev) => (prev.length < 5 ? [...prev, reader.result as string] : prev));
        }
        showToast('Surat yangilandi', 'add_a_photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = () => {
    if (!names.uz.trim()) {
      showToast('Mahsulot nomi bo‘sh bo‘lishi mumkin emas', 'error');
      return;
    }
    updateProduct(product.id, {
      images,
      name: names,
      description: descriptions,
      categoryKey,
      category: categoryLabel,
      unit,
      price: Math.max(0, price),
      discountPercent: Math.min(90, Math.max(0, discountPercent)),
      stock: Math.max(0, stock),
      threshold: Math.max(1, threshold),
      isActive,
      prepTimeMinutes: prepTime,
    });
    goBack();
  };

  const handleArchive = () => {
    archiveProduct(product.id);
    setArchiveConfirmOpen(false);
    navigate('products');
  };

  return (
    <AppShell mode="stack" title="Mahsulotni tahrirlash" useCloseIcon>
      <div className="flex flex-col gap-4 pb-12 max-w-3xl mx-auto">
        {/* Top SKU Action Strip */}
        <div className="flex items-center justify-between px-4 py-2.5 rounded-2xl bg-surface-container-low/80 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <span className="text-[11px] bg-secondary-container text-on-secondary-container px-2.5 py-0.5 rounded-full font-bold">
              SKU: {product.sku}
            </span>
            <span className="text-xs text-on-surface-variant dark:text-slate-400">
              • {categoryLabel}
            </span>
          </div>
          <button
            type="button"
            aria-label="Mahsulotni arxivlash"
            onClick={() => setArchiveConfirmOpen(true)}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-error-container text-error active:scale-95 transition-transform cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">delete</span>
          </button>
        </div>

        {/* Section 1: Photos Management */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                photo_library
              </span>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Mahsulot fotosuratlari
              </h2>
            </div>
            <span className="text-[11px] text-primary dark:text-emerald-300 font-bold bg-primary-fixed/40 dark:bg-emerald-900/40 px-2.5 py-0.5 rounded-full tabular-nums">
              {images.length} / 5 ta yuklangan
            </span>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-slate-400">
            Birinchi rasm qidiruv va katalogda asosiy muqova sifatida ko‘rinadi.
          </p>

          <div className="flex gap-2.5 overflow-x-auto pb-1 pt-1 no-scrollbar">
            {images.map((url, idx) => (
              <div
                key={idx}
                className="relative shrink-0 w-28 h-28 rounded-xl overflow-hidden shadow-sm bg-surface-container"
              >
                <SafeImage src={url} alt={names.uz} className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/25 pointer-events-none" />
                {idx === 0 && (
                  <div className="absolute top-1.5 left-1.5 bg-primary text-on-primary text-[10px] font-bold px-1.5 py-0.5 rounded-full flex items-center gap-0.5 shadow-sm">
                    <span className="material-symbols-outlined material-symbols-filled text-[12px]">
                      star
                    </span>
                    <span>Asosiy</span>
                  </div>
                )}
                <div className="absolute bottom-1.5 inset-x-1.5 flex justify-between items-center">
                  {idx === 0 ? (
                    <label
                      title="Almashtirish"
                      className="w-7 h-7 rounded-full bg-surface-container-lowest/90 text-on-surface flex items-center justify-center shadow hover:bg-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">sync</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImage(e, 0)}
                      />
                    </label>
                  ) : (
                    <button
                      type="button"
                      title="Asosiy qilish"
                      onClick={() => handleSetPrimary(idx)}
                      className="w-7 h-7 rounded-full bg-surface-container-lowest/90 text-on-surface flex items-center justify-center shadow hover:bg-white cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[15px]">star_border</span>
                    </button>
                  )}
                  <button
                    type="button"
                    title="O‘chirish"
                    onClick={() => handleDeleteImage(idx)}
                    className="w-7 h-7 rounded-full bg-surface-container-lowest/90 text-error flex items-center justify-center shadow hover:bg-white cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[15px]">delete_outline</span>
                  </button>
                </div>
              </div>
            ))}

            {images.length < 5 && (
              <label className="shrink-0 w-28 h-28 rounded-xl bg-surface-container dark:bg-slate-800 flex flex-col items-center justify-center gap-1.5 text-on-surface-variant dark:text-slate-300 hover:bg-surface-container-high transition-colors cursor-pointer">
                <div className="w-9 h-9 rounded-full bg-primary-fixed-dim/40 flex items-center justify-center text-primary">
                  <span className="material-symbols-outlined text-[22px]">add_a_photo</span>
                </div>
                <span className="text-[11px] font-semibold text-center leading-tight">
                  + Rasm
                  <br />
                  qo‘shish
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e)}
                />
              </label>
            )}
          </div>
        </section>

        {/* Section 2: Multilingual Content */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">translate</span>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Ko‘p tilli ma'lumotlar
              </h2>
            </div>
            <span className="text-[11px] text-secondary dark:text-emerald-400 font-medium">
              Barchasi to‘ldirilgan
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-surface-container-low dark:bg-slate-800 rounded-lg">
            {[
              { id: 'uz' as Language, label: '🇺🇿 O‘zbekcha' },
              { id: 'ru' as Language, label: '🇷🇺 Русский' },
              { id: 'en' as Language, label: '🇬🇧 English' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLang(tab.id)}
                className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  activeLang === tab.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary dark:text-emerald-400 shadow-sm font-bold'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Mahsulot nomi ({activeLang.toUpperCase()})
              </label>
              <input
                type="text"
                maxLength={80}
                value={names[activeLang]}
                onChange={(e) => setNames((prev) => ({ ...prev, [activeLang]: e.target.value }))}
                className="w-full h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Tarkibi va qisqa tavsifi
              </label>
              <textarea
                rows={3}
                maxLength={300}
                value={descriptions[activeLang]}
                onChange={(e) =>
                  setDescriptions((prev) => ({ ...prev, [activeLang]: e.target.value }))
                }
                className="w-full p-3 bg-surface-container-low dark:bg-slate-800 rounded-lg text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />
              <div className="flex justify-between text-xs text-on-surface-variant dark:text-slate-400 px-1 mt-1">
                <span>Mijozlar buyurtma ilovasida o‘qiydi</span>
                <span className="tabular-nums">{descriptions[activeLang].length} / 300 belgi</span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 3: Category & Unit */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">category</span>
            <h2 className="text-base font-semibold text-on-surface dark:text-white">
              Kategoriya va birlik
            </h2>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
              Kategoriya
            </label>
            <div className="relative">
              <select
                value={categoryKey}
                onChange={(e) => {
                  const found = CATEGORY_CHOICES.find((c) => c.key === e.target.value);
                  setCategoryKey(e.target.value);
                  if (found) setCategoryLabel(found.label);
                }}
                className="w-full h-12 pl-3 pr-10 bg-surface-container-low dark:bg-slate-800 rounded-lg text-sm font-medium text-on-surface dark:text-white appearance-none focus:outline-none focus:ring-2 focus:ring-primary"
              >
                {CATEGORY_CHOICES.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.label}
                  </option>
                ))}
              </select>
              <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-primary">
                expand_more
              </span>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1.5">
              O‘lchov birligi
            </label>
            <div className="grid grid-cols-4 gap-2">
              {(['dona', 'kg', 'porsiya', 'litr'] as Product['unit'][]).map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => setUnit(u)}
                  className={`py-2 rounded-lg text-xs text-center transition-all cursor-pointer ${
                    unit === u
                      ? 'bg-primary text-on-primary font-bold shadow-sm'
                      : 'bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 font-medium'
                  }`}
                >
                  {u}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Section 4: Price & Discount */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Narx va chegirma
              </h2>
            </div>
            {discountPercent > 0 && (
              <div className="flex items-center gap-1 bg-secondary-container px-2.5 py-1 rounded-full text-on-secondary-container text-[11px] font-bold">
                <span className="material-symbols-outlined text-[15px]">percent</span>
                <span>{discountPercent}% Chegirma faol</span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Asosiy narx
              </label>
              <div className="h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center">
                <input
                  type="number"
                  min={0}
                  value={price}
                  onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-transparent text-sm font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Chegirma (%)
              </label>
              <div className="h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(Math.min(90, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-full bg-transparent text-sm font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                />
                <span className="text-xs text-outline">%</span>
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-primary dark:text-emerald-400 block mb-1">
                Mijoz narxi
              </label>
              <div className="h-12 px-3 bg-secondary-container/40 dark:bg-emerald-950/50 rounded-lg flex items-center justify-between">
                <span className="text-sm font-bold text-primary dark:text-emerald-300 tabular-nums">
                  {formatSum(finalPrice)}
                </span>
                <span className="text-[11px] text-primary font-semibold">so‘m</span>
              </div>
            </div>
          </div>

          {discountPercent > 0 && (
            <div className="p-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="line-through text-on-surface-variant dark:text-slate-400 text-sm tabular-nums">
                  {formatSum(price)} so‘m
                </span>
                <span className="material-symbols-outlined text-[16px] text-primary">
                  arrow_forward
                </span>
                <span className="text-sm font-bold text-primary dark:text-emerald-400 tabular-nums">
                  {formatSum(finalPrice)} so‘m
                </span>
              </div>
              <span className="text-[11px] font-bold text-primary dark:text-emerald-400 tabular-nums">
                Foyda: {formatSum(savings)} so‘m chegirma
              </span>
            </div>
          )}
        </section>

        {/* Section 5: Inventory & Barcode */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary text-[20px]">
                inventory_2
              </span>
              <h2 className="text-base font-semibold text-on-surface dark:text-white">
                Zaxira va ombor nazorati
              </h2>
            </div>
            <span
              className={`text-[11px] font-bold flex items-center gap-1 ${
                stock === 0
                  ? 'text-error'
                  : stock <= threshold
                  ? 'text-amber-600'
                  : 'text-primary dark:text-emerald-400'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full animate-pulse ${
                  stock === 0 ? 'bg-error' : stock <= threshold ? 'bg-amber-500' : 'bg-primary'
                }`}
              />
              {stock === 0 ? 'Tugagan' : stock <= threshold ? 'Zaxira kam' : 'Yetarli miqdorda'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Hozirgi qoldiq
              </label>
              <div className="h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center justify-between">
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full bg-transparent text-base font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                />
                <span className="text-xs text-on-surface-variant">{unit}</span>
              </div>
            </div>
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Ogohlantirish chegarasi
              </label>
              <div className="h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center justify-between">
                <input
                  type="number"
                  min={1}
                  value={threshold}
                  onChange={(e) => setThreshold(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full bg-transparent text-base font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
                />
                <span className="text-xs text-on-surface-variant">{unit}</span>
              </div>
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
              Shtrix-kod (EAN-13)
            </label>
            <div className="h-12 px-3 bg-surface-container-low dark:bg-slate-800 rounded-lg flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-primary text-[20px]">
                  barcode_scanner
                </span>
                <span className="text-sm font-mono font-semibold tracking-wider text-on-surface dark:text-white">
                  {product.barcode}
                </span>
              </div>
              <span className="text-[11px] bg-secondary-container text-on-secondary-container font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="material-symbols-outlined text-[14px]">verified</span>
                Skanerlangan
              </span>
            </div>
          </div>
        </section>

        {/* Section 6: Status & Logistics */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">tune</span>
            <h2 className="text-base font-semibold text-on-surface dark:text-white">
              Holat va sozlamalar
            </h2>
          </div>

          <div className="flex items-center justify-between p-3 bg-surface-container-low dark:bg-slate-800 rounded-xl">
            <div>
              <div className="text-sm font-semibold text-on-surface dark:text-white">
                Sotuvda faol
              </div>
              <div className="text-xs text-on-surface-variant dark:text-slate-400">
                Mijozlar buyurtma berishi mumkin
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={isActive}
              onClick={() => setIsActive((a) => !a)}
              className={`w-12 h-7 rounded-full p-0.5 flex items-center transition-colors cursor-pointer ${
                isActive ? 'bg-primary' : 'bg-surface-container-highest dark:bg-slate-700'
              }`}
            >
              <span
                className={`w-6 h-6 rounded-full bg-white shadow-md transform transition-transform ${
                  isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          <div className="flex items-center justify-between p-3 bg-surface-container-low dark:bg-slate-800 rounded-xl">
            <div className="flex items-center gap-2.5">
              <span className="material-symbols-outlined text-primary text-[22px]">timer</span>
              <div>
                <div className="text-sm font-semibold text-on-surface dark:text-white">
                  Tayyorlanish vaqti
                </div>
                <div className="text-xs text-on-surface-variant dark:text-slate-400">
                  Oshxona tayyorgarligi
                </div>
              </div>
            </div>
            <select
              aria-label="Tayyorlanish vaqti"
              value={prepTime}
              onChange={(e) => setPrepTime(Number(e.target.value))}
              className="bg-surface-container-lowest dark:bg-slate-900 px-3 py-1.5 rounded-lg shadow-sm text-xs font-bold text-on-surface dark:text-white focus:outline-none cursor-pointer"
            >
              <option value={5}>5-10 daqiqa</option>
              <option value={15}>10-15 daqiqa</option>
              <option value={25}>20-25 daqiqa</option>
              <option value={35}>30-35 daqiqa</option>
            </select>
          </div>
        </section>

        {/* Section 7: Destructive Archive Zone */}
        <section className="p-4 rounded-2xl bg-error-container/30 dark:bg-red-950/30 space-y-3">
          <div className="flex items-start gap-3">
            <span className="material-symbols-outlined text-error text-[24px] mt-0.5">warning</span>
            <div>
              <h3 className="text-sm font-bold text-error dark:text-red-400">
                Katalogdan o‘chirish yoki arxivlash
              </h3>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mt-0.5">
                O‘chirilgan mahsulot arxivga o‘tadi va mijozlarga ko‘rinmaydi. Tarixiy hisobotlar o‘zgarmay qoladi.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setArchiveConfirmOpen(true)}
            className="w-full py-2.5 px-3 rounded-xl bg-surface-container-lowest dark:bg-slate-900 text-error text-sm font-semibold shadow-sm hover:bg-error-container/60 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[18px]">archive</span>
            <span>Mahsulotni arxivlash</span>
          </button>
        </section>
      </div>

      {/* Bottom Sticky Actions Dock */}
      <div className="fixed bottom-0 inset-x-0 lg:left-72 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] z-40 pb-safe">
        <div className="flex items-center gap-3 max-w-3xl mx-auto">
          <button
            type="button"
            onClick={goBack}
            className="w-1/3 h-12 rounded-xl bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-100 text-sm font-semibold active:scale-95 transition-transform flex items-center justify-center cursor-pointer"
          >
            Bekor qilish
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="w-2/3 h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">save</span>
            <span>O‘zgarishlarni saqlash</span>
          </button>
        </div>
      </div>

      {/* Archive Confirmation Modal */}
      {archiveConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">archive</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Mahsulotni arxivlaysizmi?
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {names.uz} katalogdan yashiriladi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setArchiveConfirmOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleArchive}
                className="h-11 rounded-xl bg-error text-on-error text-sm font-bold cursor-pointer"
              >
                Arxivlash
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
