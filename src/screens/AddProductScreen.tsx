import React, { useEffect, useState } from 'react';
import { useCostGuard } from '../hooks/useCostGuard';
import { AppShell } from '../components/AppShell';
import { SafeImage } from '../components/SafeImage';
import { AutoWarehouseItemSection } from '../components/products/AutoWarehouseItemSection';
import { ProductCatalogSection } from '../components/products/ProductCatalogSection';
import { useApp } from '../context/AppContext';
import { formatSum } from '../data/seedData';
import { ApiClientError, getReadableErrorMessage, resolveMediaUrl } from '../services/apiClient';
import {
  AttributeDefinitionDto,
  AvailabilityModeDto,
  CategoryDto,
  CommissionOverrideTypeDto,
  MasterProductDto,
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
  AutoWarehouseItemDraft,
  ProductIngredientDraft,
  ProductVariationDraft,
  buildCreateProductFormData,
  createDefaultAutoWarehouseDraft,
  draftToWarehouseItemSpec,
  saleUnitToWarehouseUnit,
} from '../utils/productHelpers';
import { extractLocalizedText } from '../utils/reportNormalizers';

interface LocalImageSlot {
  file: File;
  previewUrl: string;
}

export const AddProductScreen: React.FC = () => {
  const {
    stores,
    selectedStoreId,
    addProduct,
    refreshProducts,
    refreshWarehouse,
    navigate,
    showToast,
  } = useApp();

  const currentStore = stores.find((s) => s.id === selectedStoreId) || stores[0];
  const isRestaurant = Boolean(currentStore?.isRestaurant);

  // Remote catalog metadata
  const costIsFine = useCostGuard();
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [menuCategories, setMenuCategories] = useState<MenuCategoryDto[]>([]);
  const [attributeDefinitions, setAttributeDefinitions] = useState<AttributeDefinitionDto[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<LegacyWarehouseItemDto[]>([]);

  // Media
  const [primaryImage, setPrimaryImage] = useState<LocalImageSlot | null>(null);
  const [extraImages, setExtraImages] = useState<LocalImageSlot[]>([]);
  const [videoFile, setVideoFile] = useState<File | null>(null);

  // Basic multilingual
  const [activeLang, setActiveLang] = useState<Language>('uz');
  const [names, setNames] = useState({ uz: '', ru: '', en: '' });
  const [descriptions, setDescriptions] = useState({ uz: '', ru: '', en: '' });

  // Category & pricing
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [menuCategoryId, setMenuCategoryId] = useState<number | null>(null);
  const [masterProductId, setMasterProductId] = useState<number | null>(null);
  const [matchedMaster, setMatchedMaster] = useState<MasterProductDto | null>(null);
  const [duplicateBarcode, setDuplicateBarcode] = useState(false);
  const [barcodeLookingUp, setBarcodeLookingUp] = useState(false);

  const [priceInput, setPriceInput] = useState<string>('');
  const [discountPercent, setDiscountPercent] = useState<number>(0);

  // Units, codes & logistics
  const [saleUnit, setSaleUnit] = useState<SaleUnitDto>('piece');
  const [quantityStep, setQuantityStep] = useState<number>(1);
  const [minQuantity, setMinQuantity] = useState<number>(1);
  const [unitLabel, setUnitLabel] = useState<string>('g');
  const [weight, setWeight] = useState<string>('');
  const [barcode, setBarcode] = useState<string>('');
  const [mxikCode, setMxikCode] = useState<string>('');
  const [prepTime, setPrepTime] = useState<string>(isRestaurant ? '15' : '');
  const [productType, setProductType] = useState<ProductTypeDto>('normal');
  const [temperatureRequirement, setTemperatureRequirement] =
    useState<TemperatureRequirementDto>(isRestaurant ? 'hot' : 'ambient');
  const [sizeCategory, setSizeCategory] = useState<SizeCategoryDto>('small');
  const [isFragile, setIsFragile] = useState(false);
  const [requiresDrinkHolder, setRequiresDrinkHolder] = useState(false);
  const [maxDeliveryTime, setMaxDeliveryTime] = useState('');
  const [availabilityMode, setAvailabilityMode] = useState<AvailabilityModeDto>('ready');
  const [preorderLeadTime, setPreorderLeadTime] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [availabilityNoteUz, setAvailabilityNoteUz] = useState('');
  const [commissionType, setCommissionType] = useState<CommissionOverrideTypeDto>('inherit');
  const [commissionValue, setCommissionValue] = useState('');

  // Attributes, ingredients, variations & auto warehouse item
  const [selectedAttributeTermIds, setSelectedAttributeTermIds] = useState<number[]>([]);
  const [ingredients, setIngredients] = useState<ProductIngredientDraft[]>([]);
  const [variations, setVariations] = useState<ProductVariationDraft[]>([]);
  const [autoWarehouseDraft, setAutoWarehouseDraft] = useState<AutoWarehouseItemDraft>(() =>
    createDefaultAutoWarehouseDraft('dona')
  );
  const [warehouseUnitManual, setWarehouseUnitManual] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const storeIdNum = Number(currentStore?.id);

    Promise.all([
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
    ]).then(([cats, menus, attrs, wh]) => {
      if (cancelled) return;
      setCategories(Array.isArray(cats) ? cats : []);
      setMenuCategories(Array.isArray(menus) ? menus : []);
      setAttributeDefinitions(Array.isArray(attrs) ? attrs : []);
      setWarehouseItems(Array.isArray(wh) ? wh : []);
    });

    return () => {
      cancelled = true;
    };
  }, [currentStore?.id, isRestaurant]);

  const numericPrice = Number(priceInput) || 0;
  const finalPrice =
    discountPercent > 0
      ? Math.round(numericPrice * (1 - discountPercent / 100))
      : numericPrice;

  const totalImageCount = (primaryImage ? 1 : 0) + extraImages.length;

  const handlePrimaryUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!primaryImage && totalImageCount >= 10) {
      showToast('Ko‘pi bilan 10 ta rasm yuklash mumkin', 'error');
      return;
    }
    if (primaryImage) URL.revokeObjectURL(primaryImage.previewUrl);
    setPrimaryImage({ file, previewUrl: URL.createObjectURL(file) });
    e.target.value = '';
  };

  const handleExtraUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const remaining = 10 - totalImageCount;
    if (remaining <= 0) {
      showToast('Jami 10 tadan ortiq rasm yuklab bo‘lmaydi', 'error');
      return;
    }
    const accepted = files.slice(0, remaining).map((file) => ({
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setExtraImages((prev) => [...prev, ...accepted]);
    e.target.value = '';
  };

  const removeExtraImage = (idx: number) => {
    setExtraImages((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleLookupBarcode = async (code: string) => {
    if (!currentStore || barcodeLookingUp) return;
    setBarcodeLookingUp(true);
    setDuplicateBarcode(false);
    setMatchedMaster(null);
    setMasterProductId(null);
    setFormError(null);
    try {
      const master = await productsApi.getMasterProductByBarcode(code, currentStore.id);
      setMatchedMaster(master);
      setMasterProductId(master.id);
      if (!names.uz && !names.ru) {
        setNames({
          uz: master.raw_name?.uz || extractLocalizedText(master.name, ''),
          ru: master.raw_name?.ru || '',
          en: master.raw_name?.en || '',
        });
      }
      if (!descriptions.uz && (master.raw_description || master.description)) {
        setDescriptions({
          uz: master.raw_description?.uz || extractLocalizedText(master.description, ''),
          ru: master.raw_description?.ru || '',
          en: master.raw_description?.en || '',
        });
      }
      if (master.category_id && !categoryId) setCategoryId(master.category_id);
      if (master.menu_category_id && !menuCategoryId) setMenuCategoryId(master.menu_category_id);
      if (master.mxikCode && !mxikCode) setMxikCode(master.mxikCode);
      if (master.weight && !weight) setWeight(String(master.weight));
      if (master.unit) setUnitLabel(master.unit);
      showToast(`Master katalogdan topildi: ${extractLocalizedText(master.name)}`, 'verified');
    } catch (err) {
      setMatchedMaster(null);
      const message = getReadableErrorMessage(err, 'Master katalogda bunday shtrix-kod topilmadi');
      if (err instanceof ApiClientError && err.code === 'store_product_already_added') {
        setDuplicateBarcode(true);
        setFormError(message);
      }
      showToast(message, 'info');
    } finally {
      setBarcodeLookingUp(false);
    }
  };

  const handleSaleUnitChange = (nextSaleUnit: SaleUnitDto) => {
    setSaleUnit(nextSaleUnit);
    if (!warehouseUnitManual && autoWarehouseDraft.mode === 'auto') {
      setAutoWarehouseDraft((prev) => ({
        ...prev,
        unit: saleUnitToWarehouseUnit(nextSaleUnit),
      }));
    }
  };

  const handleQuickAddFromMaster = async () => {
    if (!matchedMaster || !currentStore) return;
    if (numericPrice <= 0) {
      setFormError('Master katalogdan qo‘shish uchun sotuv narxini kiriting');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    try {
      const warehouseSpec =
        productType === 'normal' ? draftToWarehouseItemSpec(autoWarehouseDraft) : undefined;
      if (
        warehouseSpec?.create &&
        !(await costIsFine(currentStore.id, [
          { name: extractLocalizedText(matchedMaster.name), cost_price: warehouseSpec.price ?? 0, selling_price: numericPrice },
        ]))
      )
        return;
      const created = await productsApi.createFromMaster({
        master_product_id: matchedMaster.id,
        store_id: Number(currentStore.id),
        price: numericPrice,
        discount: discountPercent,
        menu_category_id: menuCategoryId,
        prep_average_time: prepTime ? Number(prepTime) : null,
        mxikCode: mxikCode.trim() || undefined,
        in_stock: true,
        ...(warehouseSpec ? { warehouse_item: warehouseSpec } : {}),
      });
      const whStatus = created?.warehouse_item?.status;
      showToast(
        whStatus === 'created'
          ? 'Master katalogdan mahsulot va yangi ombor elementi qo‘shildi'
          : whStatus === 'linked'
          ? 'Master katalogdan mahsulot qo‘shildi va mavjud ombor elementiga bog‘landi'
          : 'Master katalogdan mahsulot darhol qo‘shildi (tasdiq talab qilinmaydi)',
        'check_circle'
      );
      await Promise.all([
        refreshProducts(currentStore.id),
        warehouseSpec?.create ? refreshWarehouse(currentStore.id) : Promise.resolve(),
      ]);
      navigate('products');
    } catch (err) {
      setFormError(getReadableErrorMessage(err, 'Master katalogdan qo‘shib bo‘lmadi'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (barcodeLookingUp || duplicateBarcode || submitting) return;
    if (!currentStore) {
      setFormError('Do‘kon tanlanmagan');
      return;
    }
    setFormError(null);
    try {
      const warehouseSpec =
        productType === 'normal' ? draftToWarehouseItemSpec(autoWarehouseDraft) : undefined;
      const useAutoWarehouse = Boolean(warehouseSpec?.create);
      const fd = buildCreateProductFormData({
        storeId: currentStore.id,
        name: names,
        description: descriptions,
        price: numericPrice,
        discount: discountPercent,
        categoryId,
        menuCategoryId,
        masterProductId,
        saleUnit,
        quantityStep,
        minQuantity,
        commissionOverrideType: commissionType,
        commissionOverrideValue:
          commissionType === 'inherit' ? null : Number(commissionValue || 0),
        prepAverageTime: prepTime ? Number(prepTime) : null,
        mxikCode,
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
        ingredients: useAutoWarehouse ? undefined : ingredients,
        attributeTermIds: selectedAttributeTermIds,
        variations,
        primaryImageFile: primaryImage?.file ?? null,
        extraImageFiles: extraImages.map((x) => x.file),
        videoFile,
        warehouseItem: warehouseSpec,
        warehouseItemImageFile:
          useAutoWarehouse ? autoWarehouseDraft.customImageFile ?? null : null,
      });

      setSubmitting(true);
      if (
        warehouseSpec?.create &&
        !(await costIsFine(currentStore.id, [
          { name: names.uz || 'Yangi mahsulot', cost_price: warehouseSpec.price ?? 0, selling_price: numericPrice || undefined },
        ]))
      )
        return;
      const created = await addProduct(fd);
      if (useAutoWarehouse) {
        void refreshWarehouse(currentStore.id);
      }
      if (created && productType === 'set') {
        showToast('SET mahsulot yaratildi — endi kombo tanlov guruhlarini qo‘shing', 'bento');
        navigate('edit-product', { productId: created.id });
      } else {
        navigate('products');
      }
    } catch (err) {
      setFormError(getReadableErrorMessage(err, 'Mahsulotni saqlab bo‘lmadi'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      mode="stack"
      title="Yangi mahsulot qo‘shish"
      subtitle={currentStore?.name || 'Do‘kon'}
      useCloseIcon
    >
      <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-5 pb-28 max-w-3xl mx-auto">
        {/* Moderation Info Strip */}
        <div className="px-4 py-3 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60 flex items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <span className="material-symbols-outlined text-[18px] text-amber-600 shrink-0">
              hourglass_top
            </span>
            <span>
              Qo‘lda yaratilgan mahsulot moderatsiyaga yuboriladi. Tayyor bazadan tez qo‘shish uchun{' '}
              <strong>Master katalog</strong> dan foydalanishingiz mumkin.
            </span>
          </div>
          <button
            type="button"
            onClick={() => navigate('master-catalog', { storeId: currentStore?.id })}
            className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold shrink-0 cursor-pointer"
          >
            Master katalog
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

        {matchedMaster && (
          <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SafeImage
                src={resolveMediaUrl(matchedMaster.image_url)}
                alt={extractLocalizedText(matchedMaster.name)}
                className="w-12 h-12 rounded-xl object-cover shrink-0 bg-white"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                  Master katalogda topildi (ID #{matchedMaster.id})
                </div>
                <div className="text-sm font-bold text-on-surface dark:text-white truncate">
                  {extractLocalizedText(matchedMaster.name)}
                </div>
              </div>
            </div>
            <button
              type="button"
              disabled={submitting || barcodeLookingUp || duplicateBarcode}
              onClick={() => void handleQuickAddFromMaster()}
              className="h-10 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shrink-0 cursor-pointer disabled:opacity-60"
            >
              Moderatsiyasiz darhol qo‘shish
            </button>
          </div>
        )}

        {/* Section 1: Media */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-3 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-4 rounded-full bg-primary" />
              <h2 className="text-base font-bold text-on-surface dark:text-white">
                Rasmlar va media
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-on-surface-variant dark:text-slate-300 bg-surface-container-low dark:bg-slate-800 px-2.5 py-0.5 rounded-full tabular-nums">
              {totalImageCount}/10 rasm
            </span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {primaryImage ? (
              <div className="relative w-28 h-28 rounded-xl overflow-hidden bg-surface-container border border-primary/40">
                <img
                  src={primaryImage.previewUrl}
                  alt="Asosiy rasm"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-primary text-on-primary text-[10px] font-bold">
                  Asosiy
                </span>
                <button
                  type="button"
                  onClick={() => {
                    URL.revokeObjectURL(primaryImage.previewUrl);
                    setPrimaryImage(null);
                  }}
                  className="absolute top-1 right-1 w-6 h-6 rounded-full bg-error text-on-error flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">close</span>
                </button>
              </div>
            ) : (
              <label className="w-28 h-28 rounded-xl bg-surface-container-low dark:bg-slate-800 border-2 border-dashed border-primary/40 hover:bg-surface-container flex flex-col items-center justify-center gap-1 text-primary cursor-pointer">
                <span className="material-symbols-outlined text-[24px]">add_a_photo</span>
                <span className="text-[11px] font-bold">Asosiy rasm</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePrimaryUpload}
                />
              </label>
            )}

            {extraImages.map((img, i) => (
              <div
                key={`${img.previewUrl}-${i}`}
                className="relative w-24 h-24 rounded-xl overflow-hidden bg-surface-container"
              >
                <img src={img.previewUrl} alt="Galereya" className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => removeExtraImage(i)}
                  className="absolute top-1 right-1 w-5 h-5 rounded-full bg-error text-on-error flex items-center justify-center cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[13px]">close</span>
                </button>
              </div>
            ))}

            {totalImageCount < 10 && (
              <label className="w-24 h-24 rounded-xl bg-surface-container-low dark:bg-slate-800 hover:bg-surface-container flex flex-col items-center justify-center text-outline cursor-pointer">
                <span className="material-symbols-outlined text-[22px] text-primary">
                  add_photo_alternate
                </span>
                <span className="text-[11px] font-semibold mt-0.5">+ Galereya</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={handleExtraUpload}
                />
              </label>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-surface-container-low dark:bg-slate-800 text-on-surface-variant dark:text-slate-300 font-semibold cursor-pointer">
              <span className="material-symbols-outlined text-[16px]">videocam</span>
              <span>{videoFile ? videoFile.name : 'Video yuklash (ixtiyoriy)'}</span>
              <input
                type="file"
                accept="video/*"
                className="hidden"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
              />
            </label>
            {videoFile && (
              <button
                type="button"
                onClick={() => setVideoFile(null)}
                className="text-error font-semibold cursor-pointer"
              >
                Videoni olib tashlash
              </button>
            )}
          </div>
        </section>

        {/* Section 2: Multilingual Name & Description */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4 border border-surface-container/60 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <span className="w-2 h-4 rounded-full bg-primary" />
            <h2 className="text-base font-bold text-on-surface dark:text-white">
              Asosiy ma’lumotlar
            </h2>
          </div>

          <div className="grid grid-cols-3 bg-surface-container-low dark:bg-slate-800 p-1 rounded-xl gap-1">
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
                className={`py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  activeLang === tab.id
                    ? 'bg-primary text-on-primary shadow-sm'
                    : 'text-on-surface-variant dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 flex items-center justify-between">
              <span>
                Mahsulot nomi ({activeLang.toUpperCase()}){' '}
                {activeLang === 'uz' && <span className="text-error font-bold">*</span>}
              </span>
              <span className="text-[11px] text-outline tabular-nums">
                {names[activeLang].length} / 120
              </span>
            </label>
            <input
              type="text"
              maxLength={120}
              value={names[activeLang]}
              onChange={(e) => setNames((prev) => ({ ...prev, [activeLang]: e.target.value }))}
              placeholder="Masalan: Sut 1L yoki Tandir Lavash"
              className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-on-surface dark:text-slate-200 block">
              Tavsifi ({activeLang.toUpperCase()})
            </label>
            <textarea
              rows={3}
              maxLength={500}
              value={descriptions[activeLang]}
              onChange={(e) =>
                setDescriptions((prev) => ({ ...prev, [activeLang]: e.target.value }))
              }
              placeholder="Tarkibi, xususiyatlari haqida qisqacha..."
              className="w-full p-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </div>
        </section>

        {/* Section 3: Price & Discount */}
        <section className="bg-surface-container-lowest dark:bg-slate-900 rounded-2xl p-4 shadow-sm space-y-4 border border-surface-container/60 dark:border-slate-800">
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
                value={priceInput}
                onChange={(e) => setPriceInput(e.target.value)}
                placeholder="18000"
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-on-surface dark:text-slate-200">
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
                className="w-full h-11 px-3.5 rounded-xl bg-surface-container-low dark:bg-slate-800 text-on-surface dark:text-white text-base font-bold tabular-nums focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-secondary-container/40 dark:bg-emerald-950/40 flex items-center justify-between">
            <span className="text-xs font-semibold text-on-secondary-container dark:text-emerald-300">
              Mijoz ko‘radigan yakuniy narx:
            </span>
            <span className="text-base font-bold text-on-secondary-container dark:text-emerald-100 tabular-nums">
              {formatSum(finalPrice)} so‘m
            </span>
          </div>
        </section>

        {/* Section 4: Auto Warehouse Item */}
        <AutoWarehouseItemSection
          draft={autoWarehouseDraft}
          onChange={setAutoWarehouseDraft}
          onUnitManualChange={() => setWarehouseUnitManual(true)}
          warehouseItems={warehouseItems}
          defaultNamePlaceholder={names[activeLang] || names.uz || 'Mahsulot nomidan olinadi'}
          defaultImagePreviewUrl={primaryImage?.previewUrl || (matchedMaster?.image_url ? resolveMediaUrl(matchedMaster.image_url) : null)}
          allowImageUpload
          isSetProduct={productType === 'set'}
        />

        {/* Section 5+: Categories, Units, Attributes, Variations, Ingredients & Logistics */}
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
          onSaleUnitChange={handleSaleUnitChange}
          quantityStep={quantityStep}
          onQuantityStepChange={setQuantityStep}
          minQuantity={minQuantity}
          onMinQuantityChange={setMinQuantity}
          unitLabel={unitLabel}
          onUnitLabelChange={setUnitLabel}
          weight={weight}
          onWeightChange={setWeight}
          barcode={barcode}
          onBarcodeChange={value => {
            setBarcode(value);
            if (duplicateBarcode) setFormError(null);
            setDuplicateBarcode(false);
            setMatchedMaster(null);
            setMasterProductId(null);
          }}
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
          onLookupBarcode={handleLookupBarcode}
          barcodeLookingUp={barcodeLookingUp}
          autoWarehouseEnabled={autoWarehouseDraft.enabled}
          showToast={showToast}
        />

        {/* Sticky Bottom CTA */}
        <div className="fixed bottom-0 inset-x-0 lg:left-72 z-40 bg-surface-container-lowest/95 dark:bg-slate-900/95 backdrop-blur-md px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] pb-safe">
          <div className="max-w-3xl mx-auto">
            <button
              type="submit"
              disabled={submitting || barcodeLookingUp || duplicateBarcode}
              className="w-full h-12 bg-primary hover:bg-primary-container disabled:opacity-60 text-on-primary text-sm sm:text-base font-bold rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="material-symbols-outlined text-[20px]">check_circle</span>
              <span>{submitting ? 'Yuborilmoqda...' : 'Mahsulotni saqlash va yuborish'}</span>
            </button>
          </div>
        </div>
      </form>
    </AppShell>
  );
};
