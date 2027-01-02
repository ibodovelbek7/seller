import React, { useEffect, useRef, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { formatSum } from '../data/seedData';
import { useApp } from '../context/AppContext';
import { warehouseApi } from '../services/warehouseApi';
import { EmptyStateCard } from '../components/ApiStateNotice';
import { WarehouseItem, WarehouseUnit } from '../types';
import { generateInternalEan13 } from '../utils/ean13';
import { changedFields, pickById } from '../utils/safeSelection';
import { directLinkFromInsights } from '../utils/warehouseHelpers';
import { PackPrice } from '../components/warehouse/PackPrice';
import { useCostGuard } from '../hooks/useCostGuard';

const UNITS: WarehouseUnit[] = ['Dona', 'Kg', 'Litr', 'Blok'];

/** Ro‘yxat yuklanib bo‘lgach ochiladi: aks holda tahrirlash bo‘sh «yangi mahsulot» formasiga aylanadi. */
export const WarehouseProductScreen: React.FC = () => {
  const { selectedStoreId, selectedWarehouseItemId, warehouseItems, warehouseLoading, navigate } =
    useApp();
  const item = pickById(
    warehouseItems.filter((w) => w.storeId === selectedStoreId),
    selectedWarehouseItemId
  );
  if (selectedWarehouseItemId && !item) {
    return (
      <AppShell mode="stack" title="Ombor mahsuloti">
        <EmptyStateCard
          icon="inventory_2"
          title={warehouseLoading ? 'Yuklanmoqda...' : 'Mahsulot topilmadi'}
          description={warehouseLoading ? undefined : 'Mahsulotni ombor ro‘yxatidan qayta tanlang.'}
          actionLabel="Omborga qaytish"
          onAction={() => navigate('warehouse', { storeId: selectedStoreId })}
        />
      </AppShell>
    );
  }
  return <WarehouseProductForm key={item?.id ?? 'new'} existingItem={item} />;
};

const WarehouseProductForm: React.FC<{ existingItem: WarehouseItem | null }> = ({
  existingItem,
}) => {
  const {
    selectedStoreId,
    products,
    posCatalog,
    warehouseItems,
    addWarehouseItem,
    updateWarehouseItem,
    deleteWarehouseItem,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const isEditing = Boolean(existingItem);
  const costIsFine = useCostGuard();

  const [imageUrl, setImageUrl] = useState<string>(existingItem?.imageUrl ?? '');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [name, setName] = useState<string>(existingItem?.name ?? '');
  const [unit, setUnit] = useState<WarehouseUnit>(existingItem?.unit ?? 'Dona');
  const [quantity, setQuantity] = useState<number>(existingItem?.quantity ?? 0);
  const [minQuantity, setMinQuantity] = useState<number>(existingItem?.minQuantity ?? 20);
  const [costPrice, setCostPrice] = useState<string>(
    existingItem?.lastUnitPrice !== undefined ? String(existingItem.lastUnitPrice) : ''
  );
  const [sellingPrice, setSellingPrice] = useState<string>(
    existingItem?.sellingPrice !== undefined
      ? String(existingItem.sellingPrice)
      : ''
  );
  const [barcode, setBarcode] = useState<string>(existingItem?.barcode ?? '');
  const [sku, setSku] = useState<string>(existingItem?.sku ?? '');
  // Forma ochilgandagi qiymatlar: faqat shulardan farq qilgan maydonlar yuboriladi.
  const opened = useRef({
    name,
    unit,
    quantity,
    minQuantity,
    costPrice: Number(costPrice || 0),
    sellingPrice: Number(sellingPrice || 0),
    barcode,
    sku,
  });
  const serverQuantity = existingItem?.quantity;
  useEffect(() => {
    // Sotuv yoki kirimdan keyin qoldiq yangilandi: qo‘lda o‘zgartirilmagan bo‘lsa yangisi ko‘rinadi.
    if (serverQuantity === undefined || serverQuantity === opened.current.quantity) return;
    const before = opened.current.quantity;
    opened.current = { ...opened.current, quantity: serverQuantity };
    setQuantity((current) => (current === before ? serverQuantity : current));
  }, [serverQuantity]);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [directMappingWarning, setDirectMappingWarning] = useState(false);

  const unitLower = unit.toLowerCase();

  useEffect(() => {
    if (!existingItem || !selectedStoreId) {
      setDirectMappingWarning(false);
      return;
    }
    if (existingItem.linkedProductId) {
      setDirectMappingWarning(false);
      return;
    }
    if (existingItem.linkedProductIds && existingItem.linkedProductIds.length > 1) {
      setDirectMappingWarning(true);
      return;
    }
    let cancelled = false;
    void warehouseApi
      .getItemInsights(selectedStoreId, existingItem.id)
      .then((raw) => {
        if (cancelled) return;
        const link = directLinkFromInsights(raw);
        setDirectMappingWarning(!link);
        if (link?.price && !sellingPrice) {
          opened.current = { ...opened.current, sellingPrice: link.price };
          setSellingPrice(String(link.price));
        }
      })
      .catch(() => {
        if (!cancelled) setDirectMappingWarning(false);
      });
    return () => {
      cancelled = true;
    };
  }, [existingItem, selectedStoreId]);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showToast('Rasm faylini tanlang', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageFile(file);
        setImageUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateBarcode = () => {
    const taken = new Set(
      [...products, ...posCatalog, ...warehouseItems].map((p) => p.barcode?.trim())
    );
    // Oxirgi so‘z serverda: band kodni u ham rad etadi.
    const generated = generateInternalEan13((code) => taken.has(code));
    setBarcode(generated);
    showToast(`Shtrix-kod yaratildi: ${generated}`, 'qr_code_scanner');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      showToast('Iltimos, mahsulot nomini kiriting', 'error');
      return;
    }

    const parsedCost = Number(costPrice.replace(/\s+/g, '') || '0');
    const parsedSelling = Number(sellingPrice.replace(/\s+/g, '') || '0');
    if (!Number.isFinite(parsedCost) || parsedCost < 0) {
      showToast('Tannarx 0 dan kichik bo‘lishi mumkin emas', 'error');
      return;
    }
    if (!isEditing && (!Number.isFinite(parsedSelling) || parsedSelling <= 0)) {
      showToast('Sotuv narxini 0 dan katta kiriting', 'error');
      return;
    }

    setSaving(true);
    try {
      if (parsedCost !== opened.current.costPrice || !existingItem) {
        const line = {
          name: name.trim(),
          product_id: existingItem?.linkedProductId,
          cost_price: parsedCost,
          selling_price: parsedSelling > 0 ? parsedSelling : undefined,
        };
        if (!(await costIsFine(selectedStoreId, [line]))) return;
      }
      if (existingItem) {
        const before = opened.current;
        const updates = changedFields(before, {
          name: name.trim(),
          unit,
          quantity: Math.max(0, quantity),
          minQuantity: Math.max(0, minQuantity),
          costPrice: costPrice.trim() ? parsedCost : before.costPrice,
          sellingPrice: sellingPrice.trim() ? Math.max(0, parsedSelling) : before.sellingPrice,
          barcode: barcode.trim(),
          sku: sku.trim(),
        });
        if (Object.keys(updates).length === 0 && !imageFile) {
          showToast('O‘zgarish yo‘q', 'info');
          return;
        }
        const ok = await updateWarehouseItem(existingItem.id, {
          ...updates,
          ...(updates.quantity !== undefined ? { expectedQuantity: before.quantity } : {}),
          ...(imageFile ? { imageFile } : {}),
        });
        if (ok) {
          navigate('warehouse', { storeId: selectedStoreId });
        }
      } else {
        const created = await addWarehouseItem({
          storeId: selectedStoreId,
          name: name.trim(),
          unit,
          quantity: Math.max(0, quantity),
          minQuantity: Math.max(0, minQuantity),
          barcode: barcode.trim() || undefined,
          sku: sku.trim() || undefined,
          imageUrl: '',
          imageFile,
          costPrice: parsedCost,
          sellingPrice: parsedSelling,
        });
        if (created) {
          navigate('warehouse', { storeId: selectedStoreId });
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = () => {
    if (!existingItem) return;
    void deleteWarehouseItem(existingItem.id);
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
              className="w-10 h-10 rounded-xl flex items-center justify-center text-error hover:bg-error-container/40 transition-colors cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">delete</span>
            </button>
          </div>
        ) : undefined
      }
    >
      <form onSubmit={handleSave} className="max-w-2xl mx-auto space-y-4 pb-28">
        {isEditing && directMappingWarning && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-900 flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200">
            <span className="material-symbols-outlined text-[18px] text-amber-600 dark:text-amber-400 shrink-0">
              info
            </span>
            <span>
              Ushbu ombor elementi bitta tezkor mahsulotga 1:1 bog‘lanmagan. Uni tahrirlash yoki
              o‘chirish o‘rniga «Tahlil» yoki «Kirim» amallaridan foydalaning.
            </span>
          </div>
        )}

        {/* 1. Image Upload Card */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="relative w-20 h-20 rounded-xl overflow-hidden bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700 shrink-0">
              <SafeImage
                src={imageUrl}
                alt={name || 'Ombor mahsuloti'}
                className="w-full h-full object-cover"
                fallbackIcon="inventory_2"
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-on-surface dark:text-white mb-0.5">
                Mahsulot rasmi
              </p>
              <p className="text-xs text-on-surface-variant dark:text-slate-400 mb-2.5">
                {imageFile ? 'Rasm «Saqlash» bosilganda yuklanadi' : 'Kvadrat formatda (1:1), JPG yoki PNG'}
              </p>
              <label className="inline-flex items-center gap-2 px-3.5 h-9 rounded-lg bg-surface-container-low dark:bg-slate-800 text-primary dark:text-emerald-400 text-xs font-semibold border border-outline-variant/50 dark:border-slate-700 hover:bg-secondary-container/40 transition-colors cursor-pointer">
                <span className="material-symbols-outlined text-[17px]">photo_camera</span>
                <span>Rasm tanlash</span>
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

        {/* 2. Product Name & Unit Selector */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 space-y-4">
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
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white placeholder:text-outline focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-2">
              O&apos;lchov birligi
            </span>
            <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-surface-container-low dark:bg-slate-800 border border-outline-variant/40 dark:border-slate-700">
              {UNITS.map((u) => {
                const selected = unit === u;
                return (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setUnit(u)}
                    className={`h-10 rounded-lg text-sm transition-colors cursor-pointer ${
                      selected
                        ? 'bg-primary text-on-primary font-semibold'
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

        {/* 3. Pricing, Stock & Minimum Quantity Threshold */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 space-y-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="warehouse-cost-price"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
              >
                Tannarx (so‘m) <span className="text-error">*</span>
              </label>
              <input
                id="warehouse-cost-price"
                type="number"
                min={0}
                step="any"
                required={!isEditing}
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
                placeholder="12000"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
              />
              <p className="my-1 text-[11px] text-on-surface-variant dark:text-slate-400">
                Faqat 1 {unitLower} narxi, butun qadoqniki emas
              </p>
              <PackPrice unit={unitLower} onApply={(value) => setCostPrice(String(value))} />
            </div>
            <div>
              <label
                htmlFor="warehouse-selling-price"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
              >
                Sotuv narxi (so‘m) {!isEditing && <span className="text-error">*</span>}
              </label>
              <input
                id="warehouse-selling-price"
                type="number"
                min={0}
                step="any"
                required={!isEditing}
                value={sellingPrice}
                onChange={(e) => setSellingPrice(e.target.value)}
                placeholder="16000"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
              />
            </div>
          </div>
          {Number(costPrice) > 0 && Number(sellingPrice) > 0 && Number(costPrice) > Number(sellingPrice) && (
            <p role="alert" className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-xs font-semibold text-amber-900 dark:text-amber-200">
              Tannarx sotuv narxidan baland: har bir birlikda {formatSum(Number(costPrice) - Number(sellingPrice))} so‘m
              zarar. Narxni tekshiring.
            </p>
          )}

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
                  step="any"
                  inputMode="decimal"
                  value={quantity}
                  onChange={(e) => setQuantity(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-11 px-3.5 pr-14 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                  {unitLower}
                </span>
              </div>
              {serverQuantity !== undefined && quantity !== serverQuantity && (
                <p className="mt-1.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  Omborda hozir: {serverQuantity} {unitLower}. Saqlansa, qoldiq {quantity} bo‘ladi.
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="min-quantity"
                className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
              >
                Minimal chegara <span className="text-error">*</span>
              </label>
              <div className="relative">
                <input
                  id="min-quantity"
                  type="number"
                  min={0}
                  step="any"
                  inputMode="decimal"
                  required
                  value={minQuantity}
                  onChange={(e) => setMinQuantity(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full h-11 px-3.5 pr-14 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm font-semibold text-on-surface dark:text-white focus:outline-none focus:border-primary tabular-nums"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-on-surface-variant dark:text-slate-400">
                  {unitLower}
                </span>
              </div>
            </div>
          </div>

          <p className="text-xs text-on-surface-variant dark:text-slate-400">
            Qoldiq {minQuantity} {unitLower}dan kamaysa, ombor ro‘yxatida ogohlantirish ko‘rsatiladi.
          </p>
        </section>

        {/* 4. Barcode & SKU */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-xl p-4 border border-outline-variant/40 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="warehouse-barcode"
              className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
            >
              Shtrix-kod (ixtiyoriy)
            </label>
            <div className="relative flex items-center">
              <input
                id="warehouse-barcode"
                type="text"
                inputMode="numeric"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                placeholder="47800..."
                className="w-full h-11 pl-3.5 pr-12 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary font-mono"
              />
              <button
                type="button"
                aria-label="Shtrix-kod yaratish"
                onClick={handleGenerateBarcode}
                className="absolute right-1.5 flex items-center justify-center w-9 h-9 rounded-lg text-primary hover:bg-surface-container-low dark:hover:bg-slate-700 cursor-pointer"
              >
                <span className="material-symbols-outlined text-[19px]">autorenew</span>
              </button>
            </div>
          </div>

          <div>
            <label
              htmlFor="warehouse-sku"
              className="block text-xs font-semibold text-on-surface-variant dark:text-slate-300 mb-1.5"
            >
              Artikul / SKU (ixtiyoriy)
            </label>
            <input
              id="warehouse-sku"
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="COLA-15L"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low/60 dark:bg-slate-800 border border-outline-variant/60 dark:border-slate-700 text-sm text-on-surface dark:text-white focus:outline-none focus:border-primary font-mono"
            />
          </div>
        </section>

        {/* Sticky Bottom Action Container */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-outline-variant/30 dark:border-slate-800 px-4 py-3 pb-safe">
          <div className="max-w-2xl mx-auto flex items-center gap-2.5">
            <button
              type="button"
              onClick={goBack}
              className="h-11 px-4 rounded-xl bg-surface-container dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 text-sm font-semibold hover:bg-surface-container-high transition-colors cursor-pointer"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              disabled={saving}
              className="flex-1 h-11 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-sm font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saqlanmoqda...' : 'Saqlash'}
            </button>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Modal */}
      {deleteConfirmOpen && existingItem && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-error-container text-error flex items-center justify-center shrink-0">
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
