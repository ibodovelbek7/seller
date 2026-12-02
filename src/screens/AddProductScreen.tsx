import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { Language } from '../types';

const DEFAULT_PRIMARY_IMG =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDr9LuoFW3tRRltYxeysBTEfHzDRyWQmyR0cmEbLqhlcGHMwMsBELFHlxASN7DFvnmuEO4fk4rnOu4GKoVugzLRtxwtBpBZhMH75tNGAkIYoTsR-o8pe0rjyhRJXLfMX1JnLaCUL4IGwpHYqlPQ82nIHy06Ag5Rhmr0Khm7dm6pbHHmd_tuS1qtd04TdurrORL45NZgpZhz8JuiF2TfasWekiOyXs_vEyXN8s6tMoY';

const DEFAULT_EXTRA_IMG =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDj7ovsGu3fxCZcwBaQowNAxKnvyyQ9yGpmQcmpETL_QVLhJlrLMT6NFbJHEwsaYlkBhvu1k8Bim1f5vC3ztNdLuCQag2qyJTXA2oZZF4w9LqECzAEQqaEtKgqy8FYEjVP_i0M8g0DXOJ9wN6lDB3YzUck07jtjJ6LSONz4rywYnh8v-QVfCVPXnS0PepZOSeM8_qBcYelfk5CuZ5RJkF5vmrofCj-yb3m1-yO996M';

const CATEGORY_MAP: Record<string, { label: string; categoryKey: string }> = {
  fastfood: { label: 'Lavash & Fast Food', categoryKey: 'lavash' },
  burgers: { label: 'Burgerlar', categoryKey: 'burgers' },
  ichimlik: { label: 'Ichimliklar', categoryKey: 'drinks' },
  shirinlik: { label: 'Desertlar va shirinliklar', categoryKey: 'desserts' },
};

export const AddProductScreen: React.FC = () => {
  const { selectedStoreId, addProduct, navigate, showToast } = useApp();

  const [images, setImages] = useState<string[]>([DEFAULT_PRIMARY_IMG, DEFAULT_EXTRA_IMG]);
  const [activeLang, setActiveLang] = useState<Language>('uz');
  const [names, setNames] = useState({
    uz: 'Pishloqli Tandir Lavash',
    ru: 'Сырный тандырный лаваш',
    en: 'Cheese Tandoor Lavash',
  });
  const [descriptions, setDescriptions] = useState({
    uz: "Mazali tandir noni, mol go'shti, sersuv pomidor va golland pishlog'i. Maxsus sous bilan tayyorlanadi.",
    ru: 'Хрустящий лаваш из тандыра, отборная говядина, спелые помидоры и сыр гауда с фирменным соусом.',
    en: 'Fresh tandoor wrap loaded with juicy seasoned beef, melted Dutch cheese, and ripe fresh tomatoes.',
  });
  const [catOption, setCatOption] = useState('fastfood');
  const [subcategory, setSubcategory] = useState('Lavashlar (Katta, Kichik, Tandir)');
  const [price, setPrice] = useState(38000);
  const [discountPercent, setDiscountPercent] = useState(0);
  const [stock, setStock] = useState(50);
  const [threshold, setThreshold] = useState(5);
  const [sku, setSku] = useState('LV-9945');
  const [prepTime, setPrepTime] = useState(15);
  const [isActive, setIsActive] = useState(true);
  const [draftSavedAt, setDraftSavedAt] = useState('Avtomatik qoralama saqlandi');

  const finalPrice =
    discountPercent > 0 ? Math.round(price - price * (discountPercent / 100)) : price;

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>, replacePrimary = false) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (replacePrimary) {
          setImages((prev) => [reader.result as string, ...prev.slice(1)]);
        } else {
          setImages((prev) => (prev.length < 5 ? [...prev, reader.result as string] : prev));
        }
        showToast('Surat yuklandi', 'add_a_photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const removeExtraImage = (idx: number) => {
    setImages((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!names.uz.trim()) {
      showToast('Iltimos, mahsulot nomini kiriting', 'error');
      return;
    }
    const cat = CATEGORY_MAP[catOption] || CATEGORY_MAP.fastfood;
    const formattedSku = sku.startsWith('#') ? sku : `#${sku}`;
    addProduct({
      storeId: selectedStoreId,
      sku: formattedSku,
      barcode: `47800${Math.floor(10000000 + Math.random() * 89999999)}`,
      category: cat.label,
      categoryKey: cat.categoryKey,
      subcategory,
      unit: 'dona',
      name: names,
      description: descriptions,
      price: Math.max(0, price),
      discountPercent: Math.min(90, Math.max(0, discountPercent)),
      stock: Math.max(0, stock),
      threshold: Math.max(1, threshold),
      prepTimeMinutes: prepTime,
      isActive,
      images,
    });
    navigate('products');
  };

  return (
    <AppShell mode="stack" title="Yangi mahsulot qo‘shish" useCloseIcon>
      <form onSubmit={handleSubmit} className="flex flex-col gap-5 pb-12 max-w-3xl mx-auto">
        {/* Draft Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-on-surface-variant dark:text-slate-400">
            <span className="material-symbols-outlined material-symbols-filled text-[18px] text-primary">
              cloud_done
            </span>
            <span className="text-xs font-semibold">{draftSavedAt}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDraftSavedAt('Qoralama saqlandi (hozir)');
              showToast('Mahsulot qoralama sifatida saqlandi', 'bookmark');
            }}
            className="px-3.5 py-1.5 rounded-full bg-surface-container-high dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container-highest transition-colors text-xs font-semibold flex items-center gap-1 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[16px]">bookmark_border</span>
            <span>Qoralama</span>
          </button>
        </div>

        {/* Section 1: Media */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-4 rounded-full bg-primary" />
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Rasmlar va media
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800 px-2.5 py-0.5 rounded-full tabular-nums">
              {images.length}/5 rasm
            </span>
          </div>
          <p className="text-xs text-on-surface-variant dark:text-slate-400">
            Mijozlar birinchi navbatda mahsulot fotosiga qaraydi. Jonli, yuqori sifatli rasm qo‘shing.
          </p>

          <div className="relative w-full aspect-square max-h-60 bg-surface-container-low dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm">
            <SafeImage
              src={images[0]}
              alt={names.uz}
              className="w-full h-full object-cover"
              fallbackIcon="add_a_photo"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-inverse-surface/80 via-inverse-surface/25 to-transparent flex flex-col justify-end p-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="inline-flex items-center gap-1 bg-primary text-on-primary text-[11px] font-semibold px-2 py-0.5 rounded-md mb-1">
                    <span className="material-symbols-outlined material-symbols-filled text-[14px]">
                      star
                    </span>
                    Asosiy muqova
                  </span>
                  <p className="text-sm font-semibold text-white">Asosiy rasm qo‘shildi</p>
                  <p className="text-xs text-white/80">Tavsiya: 1:1 kvadrat, 800x800px</p>
                </div>
                <label className="w-10 h-10 rounded-full bg-surface-container-lowest text-on-surface flex items-center justify-center shadow-md cursor-pointer active:scale-95 transition-transform">
                  <span className="material-symbols-outlined text-[20px] text-primary">
                    add_a_photo
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageUpload(e, true)}
                  />
                </label>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Qo‘shimcha suratlar
              </span>
              <span className="text-[11px] text-on-surface-variant dark:text-slate-400">
                4 tagacha
              </span>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {images.slice(1).map((img, i) => (
                <div
                  key={i}
                  className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-surface-container shadow-sm"
                >
                  <SafeImage src={img} alt="Qo‘shimcha" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    aria-label="O‘chirish"
                    onClick={() => removeExtraImage(i + 1)}
                    className="absolute top-1 right-1 w-5 h-5 rounded-full bg-error text-on-error flex items-center justify-center shadow cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[13px]">close</span>
                  </button>
                </div>
              ))}
              {images.length < 5 &&
                Array.from({ length: 5 - images.length }).map((_, slotIdx) => (
                  <label
                    key={slotIdx}
                    className="w-20 h-20 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container transition-colors flex flex-col items-center justify-center text-on-surface-variant dark:text-slate-400 cursor-pointer shrink-0"
                  >
                    <span className="material-symbols-outlined text-[22px] text-primary">
                      add_photo_alternate
                    </span>
                    <span className="text-[11px] font-semibold mt-0.5">
                      Surat {images.length + slotIdx + 1}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleImageUpload(e, false)}
                    />
                  </label>
                ))}
            </div>
          </div>
        </section>

        {/* Section 2: Multilingual Basic Details */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="w-2 h-4 rounded-full bg-primary" />
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Asosiy ma'lumotlar
              </h2>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Har bir til uchun alohida nom va tavsif kiriting
            </p>
          </div>

          <div className="grid grid-cols-3 bg-surface-container-low dark:bg-slate-800 p-1 rounded-xl gap-1">
            {[
              { id: 'uz' as Language, label: 'O‘zbekcha' },
              { id: 'ru' as Language, label: 'Русский' },
              { id: 'en' as Language, label: 'English' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLang(tab.id)}
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeLang === tab.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant dark:text-slate-400 hover:text-on-surface'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between">
              <span>
                Mahsulot nomi <span className="text-error font-bold">*</span>
              </span>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {names[activeLang].length} / 80
              </span>
            </label>
            <input
              type="text"
              maxLength={80}
              value={names[activeLang]}
              onChange={(e) => setNames((prev) => ({ ...prev, [activeLang]: e.target.value }))}
              placeholder="Masalan: Pishloqli Tandir Lavash"
              className="w-full h-12 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between">
              <span>Tavsifi</span>
              <span className="text-[11px] text-on-surface-variant tabular-nums">
                {descriptions[activeLang].length} / 300
              </span>
            </label>
            <textarea
              rows={3}
              maxLength={300}
              value={descriptions[activeLang]}
              onChange={(e) =>
                setDescriptions((prev) => ({ ...prev, [activeLang]: e.target.value }))
              }
              className="w-full p-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>
        </section>

        {/* Section 3: Categories */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Kategoriya va turlar
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Kategoriyani tanlang <span className="text-error font-bold">*</span>
              </label>
              <div className="relative">
                <select
                  value={catOption}
                  onChange={(e) => setCatOption(e.target.value)}
                  className="w-full h-12 pl-4 pr-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="fastfood">Fast Food &amp; Lavash</option>
                  <option value="burgers">Burgerlar</option>
                  <option value="ichimlik">Ichimliklar va sharbatlar</option>
                  <option value="shirinlik">Desertlar va shirinliklar</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                  expand_more
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Kichik kategoriya
              </label>
              <div className="relative">
                <select
                  value={subcategory}
                  onChange={(e) => setSubcategory(e.target.value)}
                  className="w-full h-12 pl-4 pr-10 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm appearance-none focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="Lavashlar (Katta, Kichik, Tandir)">
                    Lavashlar (Katta, Kichik, Tandir)
                  </option>
                  <option value="Burger va Sendvichlar">Burger va Sendvichlar</option>
                  <option value="Hot-doglar">Hot-doglar</option>
                  <option value="Doner va Shaurma">Doner va Shaurma</option>
                </select>
                <span className="material-symbols-outlined absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-on-surface-variant">
                  expand_more
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Section 4: Price & Discount */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Narx va chegirma
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Sotuv narxi (so‘m) <span className="text-error font-bold">*</span>
              </label>
              <input
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(Math.max(0, Number(e.target.value) || 0))}
                className="w-full h-12 px-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Chegirma (%)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={90}
                  value={discountPercent}
                  onChange={(e) =>
                    setDiscountPercent(Math.min(90, Math.max(0, Number(e.target.value) || 0)))
                  }
                  className="w-full h-12 pl-4 pr-8 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant">
                  %
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-400 mr-1">
              Tezkor aksiya:
            </span>
            {[0, 10, 15, 20].map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => setDiscountPercent(val)}
                className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  discountPercent === val
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container-high'
                }`}
              >
                {val === 0 ? '0%' : `-${val}%`}
              </button>
            ))}
          </div>

          <div className="p-4 rounded-xl bg-secondary-container/40 dark:bg-emerald-950/50 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-on-secondary-container">
                <span className="material-symbols-outlined material-symbols-filled text-[20px]">
                  payments
                </span>
              </div>
              <div>
                <p className="text-xs text-on-secondary-container dark:text-emerald-300">
                  Mijoz ko‘radigan narx
                </p>
                <p className="text-lg font-bold text-on-secondary-container dark:text-emerald-100 tabular-nums">
                  {formatSum(finalPrice)} so‘m
                </p>
              </div>
            </div>
            {discountPercent > 0 && (
              <span className="px-2.5 py-1 rounded-md bg-error text-on-error text-xs font-bold">
                -{discountPercent}%
              </span>
            )}
          </div>
        </section>

        {/* Section 5: Inventory & SKU */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Ombor va zaxira hisobi
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Boshlang‘ich qoldiq <span className="text-error font-bold">*</span>
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  value={stock}
                  onChange={(e) => setStock(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant">
                  dona
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
                Ogohlantirish
              </label>
              <div className="relative">
                <input
                  type="number"
                  min={1}
                  value={threshold}
                  onChange={(e) => setThreshold(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-12 pl-4 pr-12 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-semibold focus:outline-none focus:ring-2 focus:ring-primary tabular-nums"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-on-surface-variant">
                  dona
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
              Artikul / SKU yoki Shtrix-kod
            </label>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant text-[20px]">
                  qr_code_2
                </span>
                <input
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                  className="w-full h-12 pl-10 pr-4 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm font-semibold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
              <button
                type="button"
                aria-label="Shtrix-kodni generatsiya qilish"
                onClick={() => {
                  const gen = `LV-${Math.floor(1000 + Math.random() * 9000)}`;
                  setSku(gen);
                  showToast(`Yangi SKU yaratildi: #${gen}`, 'barcode_scanner');
                }}
                className="h-12 w-12 rounded-xl bg-primary text-on-primary flex items-center justify-center shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <span className="material-symbols-outlined text-[24px]">barcode_scanner</span>
              </button>
            </div>
            <p className="text-xs text-on-surface-variant dark:text-slate-400">
              Zaxiradagi mahsulot {threshold} tadan kam qolganda bildirishnoma yuboriladi.
            </p>
          </div>
        </section>

        {/* Section 6: Prep Time & Status */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Qo‘shimcha parametrlar &amp; Oshxona
            </h2>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
              Tayyorlash vaqti (daqiqa)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {[10, 15, 25, 35].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setPrepTime(mins)}
                  className={`py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    prepTime === mins
                      ? 'bg-primary text-on-primary shadow-sm'
                      : 'bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-slate-200 hover:bg-surface-container'
                  }`}
                >
                  {mins} daq
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between p-4 rounded-xl bg-surface-container-low dark:bg-slate-800 cursor-pointer select-none">
            <div className="pr-3">
              <div className="text-sm font-semibold text-on-surface dark:text-white">
                Sotuvda faol
              </div>
              <div className="text-xs text-on-surface-variant dark:text-slate-400">
                Ilovada va menyuda mijozlarga darhol ko‘rinadi
              </div>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="sr-only"
            />
            <span
              className={`relative w-12 h-7 rounded-full transition-colors p-0.5 shrink-0 ${
                isActive ? 'bg-primary' : 'bg-surface-container-highest dark:bg-slate-700'
              }`}
            >
              <span
                className={`block w-6 h-6 bg-white rounded-full shadow transition-transform ${
                  isActive ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </span>
          </label>
        </section>

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe">
          <div className="max-w-3xl mx-auto">
            <button
              type="submit"
              className="w-full h-12 bg-primary hover:bg-primary-container text-on-primary text-base font-bold rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">check_circle</span>
              <span>Mahsulotni saqlash va chiqarish</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
