import React, { useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { useApp } from '../context/AppContext';
import { WarehouseUnit } from '../types';

const DEFAULT_WAREHOUSE_IMAGE =
  'https://lh3.googleusercontent.com/aida-public/AB6AXuDDrbbmWaULcbzbF7SCo9Hr6Hz_lEJ0Mw4GKXK0iHY_vkCjTG3bGcY1wyosxa8p2ofiYh7H5zPOWOA1klN1y3SuOHycxezUAxS5T0PSK1RNlLz-GmxaTHAOF-r-vi8YdgEHjPFBoTs6cql3RgjFL1wfyrgQ_xCRz7G7FezzCisHYoWmiTvq7ESZYaK1nKfX8faMn_93hIelUsaHv47rP32Lc-Ph5d5JTHifryYaMnw';

const UNITS: WarehouseUnit[] = ['Dona', 'Kg', 'Litr', 'Blok'];

export const WarehouseProductScreen: React.FC = () => {
  const {
    selectedStoreId,
    selectedWarehouseItemId,
    warehouseItems,
    addWarehouseItem,
    updateWarehouseItem,
    deleteWarehouseItem,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const existingItem = selectedWarehouseItemId
    ? warehouseItems.find((w) => w.id === selectedWarehouseItemId) || null
    : null;
  const isEditing = Boolean(existingItem);

  const [imageUrl, setImageUrl] = useState<string>(
    existingItem?.imageUrl ?? DEFAULT_WAREHOUSE_IMAGE
  );
  const [name, setName] = useState<string>(existingItem?.name ?? '');
  const [unit, setUnit] = useState<WarehouseUnit>(existingItem?.unit ?? 'Dona');
  const [quantity, setQuantity] = useState<number>(existingItem?.quantity ?? 0);
  const [minQuantity, setMinQuantity] = useState<number>(
    existingItem?.minQuantity ?? 20
  );
  const [barcode, setBarcode] = useState<string>(existingItem?.barcode ?? '');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const unitLower = unit.toLowerCase();

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageUrl(reader.result);
        showToast('Mahsulot rasmi yuklandi', 'add_a_photo');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleGenerateBarcode = () => {
    const generated = `47800${Math.floor(10000000 + Math.random() * 89999999)}`;
    setBarcode(generated);
    showToast(`Shtrix-kod skanerlandi: ${generated}`, 'qr_code_scanner');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Iltimos, mahsulot nomini kiriting', 'error');
      return;
    }

    if (existingItem) {
      updateWarehouseItem(existingItem.id, {
        name: name.trim(),
        unit,
        quantity: Math.max(0, quantity),
        minQuantity: Math.max(1, minQuantity),
        barcode: barcode.trim() || undefined,
        imageUrl,
      });
    } else {
      addWarehouseItem({
        storeId: selectedStoreId,
        name: name.trim(),
        unit,
        quantity: Math.max(0, quantity),
        minQuantity: Math.max(1, minQuantity),
        barcode: barcode.trim() || undefined,
        imageUrl,
      });
    }
    navigate('warehouse', { storeId: selectedStoreId });
  };

  const handleDelete = () => {
    if (!existingItem) return;
    deleteWarehouseItem(existingItem.id);
    setDeleteConfirmOpen(false);
    navigate('warehouse', { storeId: selectedStoreId });
  };

  return (
    <AppShell
      mode="stack"
      title={isEditing ? 'Ombor mahsuloti' : 'Yangi ombor mahsuloti'}
      rightAction={
        isEditing && existingItem ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                navigate('warehouse-insights', {
                  storeId: selectedStoreId,
                  warehouseItemId: existingItem.id,
                })
              }
              className="h-9 px-3 rounded-xl bg-primary/10 text-primary text-xs font-bold hover:bg-primary/15 transition-colors cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[17px]">insights</span>
              <span>Tahlil</span>
            </button>
            <button
              type="button"
              aria-label="O'chirish"
              onClick={() => setDeleteConfirmOpen(true)}
              className="w-11 h-11 rounded-full flex items-center justify-center text-error hover:bg-error-container/40 active:scale-95 transition-transform cursor-pointer"
            >
              <span className="material-symbols-outlined text-[22px]">delete</span>
            </button>
          </div>
        ) : undefined
      }
    >
      <form onSubmit={handleSave} className="max-w-lg mx-auto space-y-4 pb-28">
        {/* 1. Image Upload Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/40 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 shrink-0">
              <SafeImage
                src={imageUrl}
                alt={name || 'Ombor mahsuloti'}
                className="w-full h-full object-cover"
                fallbackIcon="inventory_2"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface dark:text-white mb-1">
                Mahsulot rasmi
              </p>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mb-3">
                Kvadrat formatda (1:1), JPG yoki PNG
              </p>
              <label className="inline-flex items-center gap-2 px-3.5 h-10 rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold border border-outline-variant/50 dark:border-slate-700 hover:bg-secondary-container/40 active:scale-95 transition-all cursor-pointer">
                <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                <span>Rasm yuklash / o&apos;zgartirish</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageUpload}
                />
              </label>
            </div>
          </div>
        </section>

        {/* 2. Product Name & Unit Selector Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/40 dark:border-slate-800 space-y-4">
          <div>
            <label
              htmlFor="warehouse-product-name"
              className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
            >
              Mahsulot nomi <span className="text-error">*</span>
            </label>
            <input
              id="warehouse-product-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Masalan: Cola 1.5L"
              className="w-full h-12 px-4 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-sm text-on-surface dark:text-white placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-colors"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-2">
              O&apos;lchov birligi
            </span>
            <div className="grid grid-cols-4 gap-2 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700">
              {UNITS.map((u) => {
                const selected = unit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`h-10 rounded-lg text-sm transition-all cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary font-semibold shadow-sm'
                        : 'text-on-surface-variant dark:text-slate-300 font-medium hover:bg-surface-container-lowest/60 dark:hover:bg-slate-700'
                    }`}
                  >
                    {u}
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3. Stock & Minimum Quantity Threshold Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/40 dark:border-slate-800 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="current-quantity"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
              >
                Hozirgi qoldiq
              </label>
              <div className="relative">
                <input
                  id="current-quantity"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-12 px-4 pr-16 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-base font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary tabular-nums"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                  {unitLower}
                </span>
              </div>
            </div>

            <div>
              <label
                htmlFor="min-quantity"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
              >
                Minimal chegara (min_quantity) <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  id="min-quantity"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  required
                  value={minQuantity}
                  onChange={(e) => setMinQuantity(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full h-12 px-4 pr-16 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-base font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary tabular-nums"
                />
                <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                  {unitLower}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3 rounded-lg bg-secondary-container/40 dark:bg-emerald-950/40 border border-primary/20">
            <span className="material-symbols-outlined text-primary text-[20px] shrink-0 mt-0.5">
              notifications_active
            </span>
            <p className="text-xs text-on-secondary-container dark:text-emerald-200 leading-relaxed">
              Qoldiq {minQuantity} {unitLower}dan kamaysa, sizga avtomatik bildirishnoma
              (notification) yuboriladi.
            </p>
          </div>
        </section>

        {/* 4. Optional Barcode Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 shadow-sm border border-outline-variant/40 dark:border-slate-800">
          <label
            htmlFor="warehouse-barcode"
            className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
          >
            Shtrix-kod (Barcode){' '}
            <span className="font-normal text-outline">(ixtiyoriy)</span>
          </label>
          <div className="relative flex items-center">
            <input
              id="warehouse-barcode"
              type="text"
              inputMode="numeric"
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Shtrix-kodni kiriting yoki skanerlang"
              className="w-full h-12 pl-4 pr-14 rounded-lg bg-surface-container-lowest dark:bg-slate-800 border border-outline-variant dark:border-slate-700 text-sm text-on-surface dark:text-white placeholder:text-outline focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary font-mono"
            />
            <button
              type="button"
              aria-label="Shtrix-kodni skanerlash"
              onClick={handleGenerateBarcode}
              className="absolute right-1.5 flex items-center justify-center w-10 h-10 rounded-lg text-primary hover:bg-surface-container-low dark:hover:bg-slate-700 active:scale-95 transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined">qr_code_scanner</span>
            </button>
          </div>
        </section>

        {/* Sticky Bottom Action Container */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-outline-variant/30 dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-lg mx-auto flex flex-col gap-2">
            <button
              type="submit"
              className="w-full h-12 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold shadow-sm active:scale-[0.98] transition-all cursor-pointer"
            >
              Saqlash
            </button>
            <button
              type="button"
              onClick={goBack}
              className="w-full h-10 rounded-xl text-on-surface-variant dark:text-slate-300 text-sm font-semibold hover:bg-surface-container-low dark:hover:bg-slate-800 active:scale-[0.98] transition-all cursor-pointer"
            >
              Bekor qilish
            </button>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && existingItem && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Ombor mahsulotini o&apos;chirasizmi?
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {existingItem.name} ombordan olib tashlanadi.
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteConfirmOpen(false)}
                className="h-11 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface dark:text-slate-200 text-sm font-semibold cursor-pointer"
              >
                Bekor qilish
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="h-11 rounded-xl bg-error text-on-error text-sm font-bold cursor-pointer"
              >
                O&apos;chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
