import { toTashkentInput } from '../utils/dateFormat';
import React, { useEffect, useState } from 'react';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { ProductCatalogSection } from '../components/products/ProductCatalogSection';
import { ProductComboAndRecoPanel } from '../components/products/ProductComboAndRecoPanel';
import { useApp } from '../context/AppContext';
import { pickById } from '../utils/safeSelection';
import { formatSum } from '../data/seedData';
import { getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import {
  AttributeDefinitionDto,
  AvailabilityModeDto,
  CategoryDto,
  CommissionOverrideTypeDto,
  MenuCategoryDto,
  ProductTypeDto,
  SaleUnitDto,
  SizeCategoryDto,
  TemperatureRequirementDto,
  productsApi,
} from '../services/productsApi';
import { LegacyWarehouseItemDto, warehouseApi } from '../services/warehouseApi';
import { Language } from '../types';
import {
  ProductIngredientDraft,
  ProductVariationDraft,
  buildUpdateProductFormData,
  extractTermIdsFromAttributesMap,
} from '../utils/productHelpers';

interface NewFileSlot {
  file: File;
  previewUrl: string;
}

export const EditProductScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    products,
    productsLoading,
    selectedProductId,
    updateProduct,
    toggleProductActive,
    toggleProductInStock,
    archiveProduct,
    goBack,
    navigate,
    showToast,
  } = useApp();

  const product = pickById(products, selectedProductId);
  const currentStore =
    stores.find((s) => s.id === (product?.storeId || selectedStoreId)) || stores[0];
  const isRestaurant = Boolean(currentStore?.isRestaurant);

  const [detailLoading, setDetailLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [archiveConfirmOpen, setArchiveConfirmOpen] = useState(false);

  // Remote catalog metadata
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [menuCategories, setMenuCategories] = useState<MenuCategoryDto[]>([]);
  const [attributeDefinitions, setAttributeDefinitions] = useState<AttributeDefinitionDto[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<LegacyWarehouseItemDto[]>([]);

  // Media: existing kept remote URLs + newly picked files
  const [retainedUrls, setRetainedUrls] = useState<string[]>(product?.images ?? []);
  const [newPrimaryFile, setNewPrimaryFile] = useState<NewFileSlot | null>(null);
  const [newExtraFiles, setNewExtraFiles] = useState<NewFileSlot[]>([]);

  // Multilingual basic
  const [activeLang, setActiveLang] = useState<Language>('uz');
  const [names, setNames] = useState(product?.name ?? { uz: '', ru: '', en: '' });
  const [descriptions, setDescriptions] = useState(
    product?.description ?? { uz: '', ru: '', en: '' }
  );

  // Catalog & Pricing
  const [categoryId, setCategoryId] = useState<number | null>(product?.categoryId ?? null);
  const [menuCategoryId, setMenuCategoryId] = useState<number | null>(
    product?.menuCategoryId ?? null
  );
  const [priceInput, setPriceInput] = useState<string>(String(product?.price ?? 0));
  const [discountPercent, setDiscountPercent] = useState<number>(product?.discountPercent ?? 0);

  // Units, codes & logistics
  const [saleUnit, setSaleUnit] = useState<SaleUnitDto>(product?.saleUnit ?? 'piece');
  const [quantityStep, setQuantityStep] = useState<number>(product?.quantityStep ?? 1);
  const [minQuantity, setMinQuantity] = useState<number>(product?.minQuantity ?? 1);
  const [unitLabel, setUnitLabel] = useState<string>('g');
  const [weight, setWeight] = useState<string>('');
  const [barcode, setBarcode] = useState<string>(product?.barcode ?? '');
  const [mxikCode, setMxikCode] = useState<string>(product?.mxikCode ?? '');
  const [initialHadMxik, setInitialHadMxik] = useState<boolean>(Boolean(product?.mxikCode));
  const [prepTime, setPrepTime] = useState<string>(
    product?.prepTimeMinutes ? String(product.prepTimeMinutes) : ''
  );
  const [productType, setProductType] = useState<ProductTypeDto>(
    product?.productType ?? 'normal'
  );
  const [temperatureRequirement, setTemperatureRequirement] =
    useState<TemperatureRequirementDto>('ambient');
  const [sizeCategory, setSizeCategory] = useState<SizeCategoryDto>('small');
  const [isFragile, setIsFragile] = useState(false);
  const [requiresDrinkHolder, setRequiresDrinkHolder] = useState(false);
  const [maxDeliveryTime, setMaxDeliveryTime] = useState('');
  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityModeDto>(
    product?.availabilityMode ?? 'ready'
  );
  const [preorderLeadTime, setPreorderLeadTime] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [availabilityNoteUz, setAvailabilityNoteUz] = useState('');
  const [commissionType, setCommissionType] = useState<CommissionOverrideTypeDto>('inherit');
  const [commissionValue, setCommissionValue] = useState('');

  // Attributes, ingredients, variations
  const [selectedAttributeTermIds, setSelectedAttributeTermIds] = useState<number[]>([]);
  const [ingredients, setIngredients] = useState<ProductIngredientDraft[]>([]);
  const [variations, setVariations] = useState<ProductVariationDraft[]>([]);
  const [moderationStatus, setModerationStatus] = useState<string | undefined>(
    product?.moderationStatus
  );
  const [rejectionReason, setRejectionReason] = useState<string | null | undefined>(
    product?.rejectionReason
  );

  useEffect(() => {
    if (!product) return;
    const productIdNum = Number(product.id);
    const storeIdNum = Number(currentStore?.id || product.storeId);
    let cancelled = false;
    setDetailLoading(true);

    Promise.all([
      Number.isFinite(productIdNum) && productIdNum > 0
        ? productsApi.getProductDetail(productIdNum).catch(() => null)
        : Promise.resolve(null),
      productsApi
        .getCategories({
          all_flat: true,
          ...(isRestaurant ? { is_restaurant: true } : { is_shops: true }),
        })
        .then(async (cats) => {
          const list = Array.isArray(cats) ? cats : [];
          if (list.length === 0) {
            return productsApi.getCategories({ is_root: true }).catch(() => []);
          }
          const hasRoots = list.some((c) => c.parent_id === null || c.parent_id === undefined);
          if (!hasRoots) {
            const roots = await productsApi.getCategories({ is_root: true }).catch(() => []);
            return [...roots, ...list];
          }
          return list;
        })
        .catch(() => productsApi.getCategories({ is_root: true }).catch(() => [])),
      productsApi.getMenuCategories({ is_active: true }).catch(() => []),
      productsApi.getAttributeDefinitions().catch(() => []),
      Number.isFinite(storeIdNum) && storeIdNum > 0
        ? warehouseApi.getLegacyWarehouseItems(storeIdNum).catch(() => [])
        : Promise.resolve([]),
    ])
      .then(([detail, cats, menus, attrs, wh]) => {
        if (cancelled) return;
        setCategories(Array.isArray(cats) ? cats : []);
        setMenuCategories(Array.isArray(menus) ? menus : []);
        setAttributeDefinitions(Array.isArray(attrs) ? attrs : []);
        setWarehouseItems(Array.isArray(wh) ? wh : []);

        if (detail) {
          if (detail.name && typeof detail.name === 'object') {
            setNames({
              uz: detail.name.uz || '',
              ru: detail.name.ru || '',
              en: detail.name.en || '',
            });
          } else if (typeof detail.name === 'string') {
            setNames({ uz: detail.name, ru: '', en: '' });
          }

          if (detail.description && typeof detail.description === 'object') {
            setDescriptions({
              uz: detail.description.uz || '',
              ru: detail.description.ru || '',
              en: detail.description.en || '',
            });
          } else if (typeof detail.description === 'string') {
            setDescriptions({ uz: detail.description, ru: '', en: '' });
          }

          const urls = Array.from(
            new Set(
              [
                ...(detail.image_url ? [resolveMediaUrl(detail.image_url)] : []),
                ...(Array.isArray(detail.image_urls)
                  ? detail.image_urls.map((u) => resolveMediaUrl(u))
                  : []),
                ...(Array.isArray(detail.images)
                  ? detail.images.map((u) => resolveMediaUrl(u))
                  : []),
              ].filter(Boolean)
            )
          );
          if (urls.length > 0) setRetainedUrls(urls);

          setCategoryId(detail.category_id ?? null);
          setMenuCategoryId(detail.menu_category_id ?? null);
          setPriceInput(String(detail.price ?? 0));
          setDiscountPercent(Number(detail.discount ?? 0));

          const su = (detail.sale_unit || 'piece').toLowerCase();
          setSaleUnit(su === 'kg' ? 'kg' : su === 'liter' ? 'liter' : 'piece');
          setQuantityStep(Number(detail.quantity_step ?? 1));
          setMinQuantity(Number(detail.min_quantity ?? 1));
          setUnitLabel(detail.unit || 'g');
          setWeight(detail.weight != null ? String(detail.weight) : '');
          setBarcode(detail.product_bar_code || '');
          setMxikCode(detail.mxikCode || '');
          setInitialHadMxik(Boolean(detail.mxikCode));
          setPrepTime(detail.prep_average_time != null ? String(detail.prep_average_time) : '');
          setProductType(detail.product_type === 'set' ? 'set' : 'normal');
          if (
            detail.temperature_requirement === 'hot' ||
            detail.temperature_requirement === 'cold' ||
            detail.temperature_requirement === 'ambient'
          ) {
            setTemperatureRequirement(detail.temperature_requirement);
          }
          if (
            detail.size_category === 'small' ||
            detail.size_category === 'medium' ||
            detail.size_category === 'large' ||
            detail.size_category === 'bulky'
          ) {
            setSizeCategory(detail.size_category);
          }
          setIsFragile(Boolean(detail.is_fragile));
          setRequiresDrinkHolder(Boolean(detail.requires_drink_holder));
          setMaxDeliveryTime(
            detail.max_delivery_time != null ? String(detail.max_delivery_time) : ''
          );
          if (
            detail.availability_mode === 'ready' ||
            detail.availability_mode === 'preorder' ||
            detail.availability_mode === 'scheduled' ||
            detail.availability_mode === 'unavailable'
          ) {
            setAvailabilityMode(detail.availability_mode);
          }
          setPreorderLeadTime(
            detail.preorder_lead_time != null ? String(detail.preorder_lead_time) : ''
          );
          setAvailableFrom(detail.available_from ? toTashkentInput(detail.available_from) : '');
          if (detail.availability_note && typeof detail.availability_note === 'object') {
            setAvailabilityNoteUz(detail.availability_note.uz || '');
          }
          if (
            detail.commission_override_type === 'percent' ||
            detail.commission_override_type === 'fixed' ||
            detail.commission_override_type === 'inherit'
          ) {
            setCommissionType(detail.commission_override_type);
          }
          setCommissionValue(
            detail.commission_override_value != null ? String(detail.commission_override_value) : ''
          );

          setSelectedAttributeTermIds(extractTermIdsFromAttributesMap(detail.attributes));

          if (Array.isArray(detail.ingredients)) {
            setIngredients(
              detail.ingredients
                .filter((ing) => ing.warehouse_item_id)
                .map((ing) => ({
                  warehouse_item_id: Number(ing.warehouse_item_id),
                  name: ing.name,
                  unit: ing.unit,
                  quantity_required: Number(ing.quantity_required ?? ing.required_per_product ?? 1),
                }))
            );
          }

          if (Array.isArray(detail.variations)) {
            setVariations(
              detail.variations.map((v) => ({
                id: v.id,
                price: Number(v.price ?? 0),
                discount: Number(v.discount ?? 0),
                sku: v.sku || '',
                image_url: v.image_url || null,
                weight: v.weight ?? null,
                unit: v.unit || 'g',
                calories: v.calories ?? null,
                dimensions: v.dimensions || undefined,
                is_active: v.is_active !== false,
                attribute_terms: extractTermIdsFromAttributesMap(
                  v.attribute_terms as Record<string, never>
                ),
              }))
            );
          }

          setModerationStatus(detail.moderation_status);
          setRejectionReason(detail.rejection_reason);
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [product?.id, currentStore?.id, isRestaurant]);

  if (!product) {
    return (
      <AppShell
        mode="stack"
        title={productsLoading ? 'Yuklanmoqda...' : 'Mahsulot topilmadi'}
        useCloseIcon
      >
        <div className="p-8 text-center">
          <button
            type="button"
            onClick={() => navigate('products')}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary font-semibold cursor-pointer"
          >
            Katalogga qaytish
          </button>
        </div>
      </AppShell>
    );
  }

  const numericPrice = Number(priceInput) || 0;
  const finalPrice =
    discountPercent > 0 ? Math.round(numericPrice * (1 - discountPercent / 100)) : numericPrice;
  const totalImages = retainedUrls.length + (newPrimaryFile ? 1 : 0) + newExtraFiles.length;

  const handleSetPrimaryExisting = (idx: number) => {
    setRetainedUrls((prev) => {
      const target = prev[idx];
      if (!target) return prev;
      return [target, ...prev.filter((_, i) => i !== idx)];
    });
    showToast('Asosiy muqova tartibi yangilandi', 'star');
  };

  const handleRemoveExistingUrl = (idx: number) => {
    setRetainedUrls((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePrimaryReplacement = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!newPrimaryFile && totalImages >= 10) {
      showToast('Jami rasmlar 10 tadan oshmasligi kerak', 'error');
      return;
    }
    if (newPrimaryFile) URL.revokeObjectURL(newPrimaryFile.previewUrl);
    setNewPrimaryFile({ file, previewUrl: URL.createObjectURL(file) });
    e.target.value = '';
  };

  const handleAddExtraFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 10 - totalImages;
    if (remaining <= 0) {
      showToast('Jami 10 tadan ortiq rasm yuklab bo‘lmaydi', 'error');
      return;
    }
    setNewExtraFiles((prev) => [
      ...prev,
      ...files.slice(0, remaining).map((file) => ({
        file,
        previewUrl: URL.createObjectURL(file),
      })),
    ]);
    e.target.value = '';
  };

  const handleToggleVariationActive = async (variationId: number, nextActive: boolean) => {
    try {
      await productsApi.toggleVariationStatus(variationId, nextActive);
      setVariations((prev) =>
        prev.map((v) => (v.id === variationId ? { ...v, is_active: nextActive } : v))
      );
      showToast(
        nextActive ? 'Variatsiya faollashtirildi' : 'Variatsiya o‘chirib qo‘yildi',
        'check_circle'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Variatsiya holatini o‘zgartirib bo‘lmadi'), 'error');
    }
  };

  const handleSave = async () => {
    setFormError(null);
    try {
      const fd = buildUpdateProductFormData({
        name: names,
        description: descriptions,
        price: numericPrice,
        discount: discountPercent,
        categoryId,
        menuCategoryId,
        saleUnit,
        quantityStep,
        minQuantity,
        commissionOverrideType: commissionType,
        commissionOverrideValue:
          commissionType === 'inherit' ? null : Number(commissionValue || 0),
        prepAverageTime: prepTime ? Number(prepTime) : null,
        mxikCode,
        includeEmptyMxikClear: initialHadMxik && !mxikCode.trim(),
        barcode,
        weight: weight ? Number(weight) : null,
        unit: unitLabel,
        temperatureRequirement,
        sizeCategory,
        isFragile,
        requiresDrinkHolder,
        maxDeliveryTime: maxDeliveryTime ? Number(maxDeliveryTime) : null,
        availabilityMode,
        preorderLeadTime: preorderLeadTime ? Number(preorderLeadTime) : null,
        availableFrom: availableFrom || null,
        availabilityNote: availabilityNoteUz ? { uz: availabilityNoteUz } : null,
        productType,
        ingredients,
        attributeTermIds: selectedAttributeTermIds,
        variations,
        retainedImageUrls: retainedUrls,
        primaryImageFile: newPrimaryFile?.file ?? null,
        extraImageFiles: newExtraFiles.map((f) => f.file),
      });

      setSaving(true);
      await updateProduct(product.id, fd);
      goBack();
    } catch (err) {
      setFormError(getReadableErrorMessage(err, 'O‘zgarishlarni saqlab bo‘lmadi'));
    } finally {
      setSaving(false);
    }
  };

  const handleArchive = async () => {
    await archiveProduct(product.id);
    setArchiveConfirmOpen(false);
    navigate('products');
  };

  return (
    <AppShell
      mode="stack"
      title="Mahsulotni tahrirlash"
      subtitle={detailLoading ? 'Tafsilotlar yuklanmoqda...' : currentStore?.name}
      useCloseIcon
    >
      <div className="flex flex-col gap-4 pb-28 max-w-3xl mx-auto">
        {/* Top Action & Status Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-2xl bg-surface-container-low/80 dark:bg-slate-900 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] bg-secondary-container text-on-secondary-container px-2.5 py-0.5 rounded-full font-bold">
              ID: #{product.id}
            </span>
            <button
              type="button"
              onClick={() => void toggleProductActive(product.id)}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                product.isActive
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300'
                  : 'bg-surface-container text-outline'
              }`}
            >
              {product.isActive ? 'Katalogda faol' : 'Katalogdan yashirilgan'}
            </button>
            <button
              type="button"
              onClick={() => void toggleProductInStock(product.id, !(product.inStock !== false))}
              className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer transition-colors ${
                product.inStock !== false
                  ? 'bg-primary/10 text-primary'
                  : 'bg-error-container text-on-error-container'
              }`}
            >
              {product.inStock !== false ? 'Sotuvda bor' : 'Stop-list (Tugagan)'}
            </button>
          </div>
          <button
            type="button"
            aria-label="Mahsulotni o‘chirish yoki arxivlash"
            onClick={() => setArchiveConfirmOpen(true)}
            className="w-9 h-9 rounded-full flex items-center justify-center bg-error-container text-error active:scale-95 transition-transform cursor-pointer"
          >
            <span className="material-symbols-outlined text-[19px]">delete</span>
          </button>
        </div>

        {formError && (
          <div
            role="alert"
            className="p-3.5 rounded-2xl bg-error-container text-on-error-container text-xs font-semibold flex items-center gap-2"
          >
            <span className="material-symbols-outlined text-[18px] text-error shrink-0">error</span>
            <span>{formError}</span>
          </div>
        )}

        {/* Section 1: Photos Management */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-2.5 border border-surface-container/60 dark:border-slate-800">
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
              {totalImages} / 10 ta rasm
            </span>
          </div>

          <div className="flex gap-2.5 overflow-x-auto pb-1 pt-1 no-scrollbar">
            {newPrimaryFile && (
              <div className="relative shrink-0 w-24 h-24 rounded-xl overflow-hidden shadow-sm border-2 border-primary">
                <img
                  src={newPrimaryFile.previewUrl}
                  alt="Yangi asosiy"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 bg-primary text-on-primary text-[10px] font-bold px-1.5 py-0.5 rounded">
                  Yangi asosiy
                </span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(newPrimaryFile.previewUrl);
                    setNewPrimaryFile(null);
                  }}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-error text-on-error flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
            )}

            {retainedUrls.map((url, idx) => (
              <div
                key={`${url}-${idx}`}
                className="relative shrink-0 w-24 h-24 rounded-xl overflow-hidden shadow-sm bg-surface-container"
              >
                <SafeImage src={url} alt={names.uz} className="w-full h-full object-cover" />
                {idx === 0 && !newPrimaryFile && (
                  <div className="absolute top-1 left-1 bg-primary text-on-primary text-[10px] font-bold px-1.5 py-0.5 rounded">
                    Asosiy
                  </div>
                )}
                <div className="absolute bottom-1 inset-x-1 flex justify-between items-center">
                  {idx > 0 && (
                    <button
                      type="button"
                      title="Asosiy qilish"
                      onClick={() => handleSetPrimaryExisting(idx)}
                      className="w-6 h-6 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-[14px]">star_border</span>
                    </button>
                  )}
                  <button
                    type="button"
                    title="Olib tashlash"
                    onClick={() => handleRemoveExistingUrl(idx)}
                    className="w-6 h-6 rounded-full bg-white/90 text-error flex items-center justify-center shadow cursor-pointer ml-auto"
                  >
                    <span className="material-symbols-outlined text-[14px]">delete_outline</span>
                  </button>
                </div>
              </div>
            ))}

            {newExtraFiles.map((slot, idx) => (
              <div
                key={`${slot.previewUrl}-${idx}`}
                className="relative shrink-0 w-24 h-24 rounded-xl overflow-hidden shadow-sm bg-surface-container"
              >
                <img src={slot.previewUrl} alt="Yangi" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(slot.previewUrl);
                    setNewExtraFiles((prev) => prev.filter((_, i) => i !== idx));
                  }}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-error text-on-error flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
            ))}

            {totalImages < 10 && (
              <label className="shrink-0 w-24 h-24 rounded-xl bg-surface-container dark:bg-slate-800 flex flex-col items-center justify-center gap-1 text-outline cursor-pointer">
                <span className="material-symbols-outlined text-[20px] text-primary">
                  add_a_photo
                </span>
                <span className="text-[11px] font-semibold">+ Galereya</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleAddExtraFiles}
                />
              </label>
            )}
          </div>

          <div className="pt-1">
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary cursor-pointer hover:underline">
              <span className="material-symbols-outlined text-[16px]">sync</span>
              <span>Yangi asosiy rasm yuklash</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePrimaryReplacement}
              />
            </label>
          </div>
        </section>

        {/* Section 2: Multilingual Content */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">translate</span>
            <h2 className="text-base font-semibold text-on-surface dark:text-white">
              Ko‘p tilli ma’lumotlar
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 bg-surface-container-low dark:bg-slate-800 rounded-lg">
            {(
              [
                { id: 'uz' as Language, label: 'O‘zbekcha' },
                { id: 'ru' as Language, label: 'Русский' },
                { id: 'en' as Language, label: 'English' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveLang(tab.id)}
                className={`py-1.5 px-2 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                  activeLang === tab.id
                    ? 'bg-surface-container-lowest dark:bg-slate-900 text-primary dark:text-emerald-400 shadow-sm font-bold'
                    : 'text-on-surface-variant dark:text-slate-400'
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
                maxLength={120}
                value={names[activeLang]}
                onChange={(e) => setNames((prev) => ({ ...prev, [activeLang]: e.target.value }))}
                className="w-full h-11 px-3 bg-surface-container-low dark:bg-slate-800 rounded-xl text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Tavsifi ({activeLang.toUpperCase()})
              </label>
              <textarea
                rows={3}
                maxLength={500}
                value={descriptions[activeLang]}
                onChange={(e) =>
                  setDescriptions((prev) => ({ ...prev, [activeLang]: e.target.value }))
                }
                className="w-full p-3 bg-surface-container-low dark:bg-slate-800 rounded-xl text-sm text-on-surface dark:text-white focus:outline-none focus:ring-2 focus:ring-primary resize-none"
              />
            </div>
          </div>
        </section>

        {/* Section 3: Price & Discount */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 p-4 rounded-2xl shadow-sm space-y-3.5 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary text-[20px]">payments</span>
            <h2 className="text-base font-semibold text-on-surface dark:text-white">
              Narx va chegirma
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Asosiy narx
              </label>
              <input
                type="number"
                min={0}
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                className="w-full h-11 px-3 bg-surface-container-low dark:bg-slate-800 rounded-xl text-sm font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-on-surface-variant dark:text-slate-300 block mb-1">
                Chegirma (%)
              </label>
              <input
                type="number"
                min={0}
                max={95}
                value={discountPercent}
                onChange={(e) =>
                  setDiscountPercent(Math.min(95, Math.max(0, Number(e.target.value) || 0)))
                }
                className="w-full h-11 px-3 bg-surface-container-low dark:bg-slate-800 rounded-xl text-sm font-bold text-on-surface dark:text-white focus:outline-none tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-primary dark:text-emerald-400 block mb-1">
                Mijoz narxi
              </label>
              <div className="h-11 px-3 bg-secondary-container/40 dark:bg-emerald-950/50 rounded-xl flex items-center justify-between">
                <span className="text-sm font-bold text-primary dark:text-emerald-300 tabular-nums">
                  {formatSum(finalPrice)}
                </span>
                <span className="text-[11px] text-primary font-semibold">so‘m</span>
              </div>
            </div>
          </div>
        </section>

        {/* Catalog, Units, Attributes, Variations, Ingredients & Logistics */}
        <ProductCatalogSection
          isRestaurant={isRestaurant}
          categories={categories}
          menuCategories={menuCategories}
          attributeDefinitions={attributeDefinitions}
          onAttributeDefinitionsChange={setAttributeDefinitions}
          warehouseItems={warehouseItems}
          categoryId={categoryId}
          onCategoryIdChange={setCategoryId}
          menuCategoryId={menuCategoryId}
          onMenuCategoryIdChange={setMenuCategoryId}
          saleUnit={saleUnit}
          onSaleUnitChange={setSaleUnit}
          quantityStep={quantityStep}
          onQuantityStepChange={setQuantityStep}
          minQuantity={minQuantity}
          onMinQuantityChange={setMinQuantity}
          unitLabel={unitLabel}
          onUnitLabelChange={setUnitLabel}
          weight={weight}
          onWeightChange={setWeight}
          barcode={barcode}
          onBarcodeChange={setBarcode}
          mxikCode={mxikCode}
          onMxikCodeChange={setMxikCode}
          prepTime={prepTime}
          onPrepTimeChange={setPrepTime}
          productType={productType}
          onProductTypeChange={setProductType}
          temperatureRequirement={temperatureRequirement}
          onTemperatureRequirementChange={setTemperatureRequirement}
          sizeCategory={sizeCategory}
          onSizeCategoryChange={setSizeCategory}
          isFragile={isFragile}
          onIsFragileChange={setIsFragile}
          requiresDrinkHolder={requiresDrinkHolder}
          onRequiresDrinkHolderChange={setRequiresDrinkHolder}
          maxDeliveryTime={maxDeliveryTime}
          onMaxDeliveryTimeChange={setMaxDeliveryTime}
          availabilityMode={availabilityMode}
          onAvailabilityModeChange={setAvailabilityMode}
          preorderLeadTime={preorderLeadTime}
          onPreorderLeadTimeChange={setPreorderLeadTime}
          availableFrom={availableFrom}
          onAvailableFromChange={setAvailableFrom}
          availabilityNoteUz={availabilityNoteUz}
          onAvailabilityNoteUzChange={setAvailabilityNoteUz}
          commissionType={commissionType}
          onCommissionTypeChange={setCommissionType}
          commissionValue={commissionValue}
          onCommissionValueChange={setCommissionValue}
          selectedAttributeTermIds={selectedAttributeTermIds}
          onSelectedAttributeTermIdsChange={setSelectedAttributeTermIds}
          ingredients={ingredients}
          onIngredientsChange={setIngredients}
          variations={variations}
          onVariationsChange={setVariations}
          onToggleVariationActive={handleToggleVariationActive}
          showToast={showToast}
        />

        {/* Moderation History, SET Combo Groups & Recommendations */}
        <ProductComboAndRecoPanel
          storeId={currentStore?.id || product.storeId}
          productId={Number(product.id)}
          productType={productType}
          moderationStatus={moderationStatus}
          rejectionReason={rejectionReason}
        />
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
            disabled={saving}
            onClick={() => void handleSave()}
            className="w-2/3 h-12 rounded-xl bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-sm font-bold shadow-md active:scale-95 transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <span className="material-symbols-outlined text-[20px]">save</span>
            <span>{saving ? 'Saqlanmoqda...' : 'O‘zgarishlarni saqlash'}</span>
          </button>
        </div>
      </div>

      {/* Archive / Delete Confirmation Modal */}
      {archiveConfirmOpen && (
        <div className="fixed inset-0 z-50 bg-inverse-surface/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-surface-container-lowest dark:bg-slate-900 rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-error-container text-error flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-[24px]">delete_forever</span>
              </div>
              <div>
                <h3 className="text-base font-bold text-on-surface dark:text-white">
                  Mahsulotni o‘chirasizmi?
                </h3>
                <p className="text-xs text-on-surface-variant dark:text-slate-400">
                  {names.uz} — agar avval buyurtmalarda bo‘lgan bo‘lsa arxivlanadi, aks holda butunlay o‘chiriladi.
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
                onClick={() => void handleArchive()}
                className="h-11 rounded-xl bg-error text-on-error text-sm font-bold cursor-pointer"
              >
                O‘chirish
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
};
