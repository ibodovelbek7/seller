import { tashkentInputToIso } from './dateFormat';
import type {
  AttributeDefinitionDto,
  AttributeTermDto,
  AvailabilityModeDto,
  CommissionOverrideTypeDto,
  LocalizedTextDto,
  ProductTypeDto,
  SaleUnitDto,
  SellerProductDto,
  SizeCategoryDto,
  TemperatureRequirementDto,
  WarehouseItemSpec,
  WarehouseUnit,
} from '../services/productsApi';

export interface ProductIngredientDraft {
  warehouse_item_id: number;
  name?: string;
  unit?: string;
  quantity_required: number;
}

export interface ProductVariationDraft {
  id?: number;
  price: number;
  discount?: number;
  sku?: string;
  image_url?: string | null;
  image_index?: number;
  imageFile?: File | null;
  weight?: number | null;
  unit?: string;
  calories?: number | null;
  dimensions?: string;
  is_active?: boolean;
  attribute_terms: number[];
}

export interface ProductFormInput {
  storeId?: number | string;
  name: { uz: string; ru?: string; en?: string };
  description?: { uz?: string; ru?: string; en?: string };
  price: number;
  discount?: number;
  categoryId?: number | null;
  menuCategoryId?: number | null;
  masterProductId?: number | null;
  saleUnit: SaleUnitDto;
  quantityStep?: number;
  minQuantity?: number;
  commissionOverrideType?: CommissionOverrideTypeDto;
  commissionOverrideValue?: number | null;
  prepAverageTime?: number | null;
  mxikCode?: string | null;
  barcode?: string | null;
  weight?: number | null;
  unit?: string | null;
  calories?: number | null;
  proteins?: number | null;
  fats?: number | null;
  carbohydrates?: number | null;
  dimensions?: string | null;
  temperatureRequirement?: TemperatureRequirementDto;
  sizeCategory?: SizeCategoryDto;
  isFragile?: boolean;
  requiresDrinkHolder?: boolean;
  maxDeliveryTime?: number | null;
  availabilityMode?: AvailabilityModeDto;
  preorderLeadTime?: number | null;
  availableFrom?: string | null;
  availabilityNote?: { uz?: string; ru?: string; en?: string } | null;
  productType?: ProductTypeDto;
  ingredients?: ProductIngredientDraft[];
  attributeTermIds?: number[];
  variations?: ProductVariationDraft[];
  primaryImageFile?: File | null;
  extraImageFiles?: File[];
  retainedImageUrls?: string[];
  videoFile?: File | null;
  includeEmptyMxikClear?: boolean;
  warehouseItem?: WarehouseItemSpec | null;
  warehouseItemImageFile?: File | null;
}

const VALID_SALE_UNITS = new Set<SaleUnitDto>(['piece', 'kg', 'liter']);
const VALID_TEMPS = new Set<TemperatureRequirementDto>(['ambient', 'hot', 'cold']);
const VALID_SIZES = new Set<SizeCategoryDto>(['small', 'medium', 'large', 'bulky']);
const VALID_AVAILABILITY = new Set<AvailabilityModeDto>([
  'ready',
  'preorder',
  'unavailable',
  'scheduled',
]);
const VALID_PRODUCT_TYPES = new Set<ProductTypeDto>(['normal', 'set']);
const VALID_COMMISSION_TYPES = new Set<CommissionOverrideTypeDto>(['inherit', 'percent', 'fixed']);
const VALID_WAREHOUSE_UNITS = new Set<WarehouseUnit>(['dona', 'piece', 'kg', 'liter']);

export function saleUnitToWarehouseUnit(saleUnit?: string | null): WarehouseUnit {
  const norm = (saleUnit || '').trim().toLowerCase();
  if (norm === 'kg') return 'kg';
  if (norm === 'liter' || norm === 'litr' || norm === 'l') return 'liter';
  return 'dona';
}

export function cleanWarehouseItemSpec(spec: WarehouseItemSpec): WarehouseItemSpec {
  if (!spec.create) {
    return { create: false };
  }

  const out: WarehouseItemSpec = { create: true };

  if (spec.name !== undefined && spec.name.trim()) {
    out.name = spec.name.trim().slice(0, 255);
  }
  if (spec.image_url !== undefined && spec.image_url.trim()) {
    out.image_url = spec.image_url.trim().slice(0, 2000);
  }
  if (spec.quantity !== undefined && spec.quantity !== null) {
    const q = Number(spec.quantity);
    if (!Number.isFinite(q) || q < 0) {
      throw new Error('Ombor boshlang‘ich miqdori manfiy bo‘lishi mumkin emas');
    }
    out.quantity = Math.round(q * 1000) / 1000;
  }
  if (spec.price !== undefined) {
    if (spec.price === null) {
      out.price = null;
    } else {
      const p = Number(spec.price);
      if (!Number.isFinite(p) || p < 0) {
        throw new Error('Ombor tannarxi manfiy bo‘lishi mumkin emas');
      }
      out.price = Math.round(p * 100) / 100;
    }
  }
  if (spec.unit !== undefined && VALID_WAREHOUSE_UNITS.has(spec.unit)) {
    out.unit = spec.unit;
  }
  if (spec.min_stock !== undefined && spec.min_stock !== null) {
    const m = Number(spec.min_stock);
    if (!Number.isFinite(m) || m < 0) {
      throw new Error('Minimal qoldiq chegarasi manfiy bo‘lishi mumkin emas');
    }
    out.min_stock = Math.round(m * 1000) / 1000;
  }
  if (spec.existing_item_id !== undefined && spec.existing_item_id !== null) {
    const id = Math.round(Number(spec.existing_item_id));
    if (Number.isFinite(id) && id > 0) {
      out.existing_item_id = id;
    }
  }

  return out;
}

export interface AutoWarehouseItemDraft {
  enabled: boolean;
  mode: 'auto' | 'existing';
  name: string;
  quantity: string;
  price: string;
  unit: WarehouseUnit;
  minStock: string;
  existingItemId: string;
  customImageFile?: File | null;
  customImagePreviewUrl?: string | null;
}

export function createDefaultAutoWarehouseDraft(unit: WarehouseUnit = 'dona'): AutoWarehouseItemDraft {
  return {
    enabled: true,
    mode: 'auto',
    name: '',
    quantity: '0',
    price: '',
    unit,
    minStock: '0',
    existingItemId: '',
    customImageFile: null,
    customImagePreviewUrl: null,
  };
}

export function draftToWarehouseItemSpec(draft: AutoWarehouseItemDraft): WarehouseItemSpec {
  if (!draft.enabled) {
    return { create: false };
  }

  const parsedQty = draft.quantity.trim() === '' ? 0 : Number(draft.quantity);
  if (!Number.isFinite(parsedQty) || parsedQty < 0) {
    throw new Error('Ombor boshlang‘ich miqdori manfiy bo‘lishi mumkin emas');
  }

  const parsedPrice =
    draft.price.trim() === '' ? null : Number(draft.price);
  if (parsedPrice !== null && (!Number.isFinite(parsedPrice) || parsedPrice < 0)) {
    throw new Error('Ombor tannarxi manfiy bo‘lishi mumkin emas');
  }

  const parsedMinStock = draft.minStock.trim() === '' ? 0 : Number(draft.minStock);
  if (!Number.isFinite(parsedMinStock) || parsedMinStock < 0) {
    throw new Error('Minimal qoldiq chegarasi manfiy bo‘lishi mumkin emas');
  }

  if (draft.mode === 'existing') {
    const existingId = Number(draft.existingItemId);
    if (!Number.isFinite(existingId) || existingId <= 0) {
      throw new Error('Bog‘lash uchun mavjud ombor elementini tanlang');
    }
    return cleanWarehouseItemSpec({
      create: true,
      existing_item_id: existingId,
      quantity: parsedQty,
      ...(parsedPrice !== null ? { price: parsedPrice } : {}),
    });
  }

  return cleanWarehouseItemSpec({
    create: true,
    ...(draft.name.trim() ? { name: draft.name.trim() } : {}),
    quantity: parsedQty,
    price: parsedPrice,
    unit: draft.unit,
    min_stock: parsedMinStock,
  });
}

export function cleanLocalizedObject(obj?: {
  uz?: string;
  ru?: string;
  en?: string;
} | null): LocalizedTextDto | null {
  if (!obj) return null;
  const out: LocalizedTextDto = {};
  if (obj.uz?.trim()) out.uz = obj.uz.trim();
  if (obj.ru?.trim()) out.ru = obj.ru.trim();
  if (obj.en?.trim()) out.en = obj.en.trim();
  return Object.keys(out).length > 0 ? out : null;
}

export function normalizeSaleUnitRules(params: {
  saleUnit: SaleUnitDto;
  quantityStep?: number;
  minQuantity?: number;
}): { sale_unit: SaleUnitDto; quantity_step: number; min_quantity: number } {
  const sale_unit: SaleUnitDto = VALID_SALE_UNITS.has(params.saleUnit)
    ? params.saleUnit
    : 'piece';

  if (sale_unit === 'piece') {
    const rawMin = Number(params.minQuantity ?? 1);
    const min_quantity =
      Number.isFinite(rawMin) && rawMin >= 1 ? Math.min(999, Math.round(rawMin)) : 1;
    return {
      sale_unit,
      quantity_step: 1,
      min_quantity,
    };
  }

  const rawStep = Number(params.quantityStep ?? 0.5);
  const rawMin = Number(params.minQuantity ?? rawStep);
  const quantity_step =
    Number.isFinite(rawStep) && rawStep > 0 ? Math.min(999, Number(rawStep.toFixed(3))) : 1;
  const min_quantity =
    Number.isFinite(rawMin) && rawMin > 0 ? Math.min(999, Number(rawMin.toFixed(3))) : 1;

  return { sale_unit, quantity_step, min_quantity };
}

function validateAndSerializeCommon(
  fd: FormData,
  input: ProductFormInput,
  mode: 'create' | 'update'
): void {
  const nameObj = cleanLocalizedObject(input.name);
  if (!nameObj) {
    throw new Error('Mahsulot nomini kamida bitta tilda kiriting');
  }
  fd.append('name', JSON.stringify(nameObj));

  const price = Number(input.price);
  if (!Number.isFinite(price) || price < 0) {
    throw new Error('Mahsulot narxi 0 dan kichik bo‘lishi mumkin emas');
  }
  fd.append('price', String(price));

  const discount = Number(input.discount ?? 0);
  if (!Number.isFinite(discount) || discount < 0 || discount > 95) {
    throw new Error('Chegirma 0% dan 95% gacha bo‘lishi kerak');
  }
  fd.append('discount', String(discount));

  const descObj = cleanLocalizedObject(input.description);
  if (descObj) {
    fd.append('description', JSON.stringify(descObj));
  }

  if (input.categoryId !== undefined && input.categoryId !== null && input.categoryId > 0) {
    fd.append('category_id', String(Math.round(input.categoryId)));
  }
  if (
    input.menuCategoryId !== undefined &&
    input.menuCategoryId !== null &&
    input.menuCategoryId > 0
  ) {
    fd.append('menu_category_id', String(Math.round(input.menuCategoryId)));
  }

  const unitRules = normalizeSaleUnitRules({
    saleUnit: input.saleUnit,
    quantityStep: input.quantityStep,
    minQuantity: input.minQuantity,
  });
  fd.append('sale_unit', unitRules.sale_unit);
  fd.append('quantity_step', String(unitRules.quantity_step));
  fd.append('min_quantity', String(unitRules.min_quantity));

  const commType = input.commissionOverrideType ?? 'inherit';
  if (!VALID_COMMISSION_TYPES.has(commType)) {
    throw new Error('Komissiya turi noto‘g‘ri');
  }
  fd.append('commission_override_type', commType);
  if (commType === 'percent' || commType === 'fixed') {
    const val = Number(input.commissionOverrideValue);
    if (!Number.isFinite(val) || val < 0 || (commType === 'percent' && val > 100)) {
      throw new Error(
        commType === 'percent'
          ? 'Komissiya foizi 0 dan 100 gacha bo‘lishi kerak'
          : 'Komissiya summasi manfiy bo‘lishi mumkin emas'
      );
    }
    fd.append('commission_override_value', String(val));
  }

  if (input.prepAverageTime !== undefined && input.prepAverageTime !== null && input.prepAverageTime > 0) {
    fd.append('prep_average_time', String(Math.round(input.prepAverageTime)));
  }

  if (input.mxikCode !== undefined) {
    const trimmedMxik = (input.mxikCode || '').trim();
    if (trimmedMxik) {
      fd.append('mxikCode', trimmedMxik);
    } else if (mode === 'update' && input.includeEmptyMxikClear) {
      fd.append('mxikCode', '');
    }
  }

  if (input.barcode?.trim()) {
    fd.append('product_bar_code', input.barcode.trim());
  }

  if (input.weight !== undefined && input.weight !== null && input.weight > 0) {
    fd.append('weight', String(input.weight));
  }
  if (input.unit?.trim()) {
    fd.append('unit', input.unit.trim());
  }
  if (input.calories !== undefined && input.calories !== null && input.calories >= 0) {
    fd.append('calories', String(input.calories));
  }
  if (input.proteins !== undefined && input.proteins !== null && input.proteins >= 0) {
    fd.append('proteins', String(input.proteins));
  }
  if (input.fats !== undefined && input.fats !== null && input.fats >= 0) {
    fd.append('fats', String(input.fats));
  }
  if (input.carbohydrates !== undefined && input.carbohydrates !== null && input.carbohydrates >= 0) {
    fd.append('carbohydrates', String(input.carbohydrates));
  }
  if (input.dimensions?.trim()) {
    fd.append('dimensions', input.dimensions.trim());
  }

  const tempReq: TemperatureRequirementDto =
    input.temperatureRequirement && VALID_TEMPS.has(input.temperatureRequirement)
      ? input.temperatureRequirement
      : 'ambient';
  fd.append('temperature_requirement', tempReq);

  const sizeCat: SizeCategoryDto =
    input.sizeCategory && VALID_SIZES.has(input.sizeCategory) ? input.sizeCategory : 'small';
  fd.append('size_category', sizeCat);

  fd.append('is_fragile', String(Boolean(input.isFragile)));
  fd.append('requires_drink_holder', String(Boolean(input.requiresDrinkHolder)));

  if (input.maxDeliveryTime !== undefined && input.maxDeliveryTime !== null && input.maxDeliveryTime > 0) {
    fd.append('max_delivery_time', String(Math.round(input.maxDeliveryTime)));
  }

  const availMode: AvailabilityModeDto =
    input.availabilityMode && VALID_AVAILABILITY.has(input.availabilityMode)
      ? input.availabilityMode
      : 'ready';
  fd.append('availability_mode', availMode);

  if (availMode === 'preorder' && input.preorderLeadTime && input.preorderLeadTime > 0) {
    fd.append('preorder_lead_time', String(Math.round(input.preorderLeadTime)));
  }
  if (availMode === 'scheduled' && input.availableFrom?.trim()) {
    fd.append('available_from', tashkentInputToIso(input.availableFrom));
  }
  const availNote = cleanLocalizedObject(input.availabilityNote);
  if (availNote) {
    fd.append('availability_note', JSON.stringify(availNote));
  }

  const productType: ProductTypeDto =
    input.productType && VALID_PRODUCT_TYPES.has(input.productType)
      ? input.productType
      : 'normal';
  fd.append('product_type', productType);

  const validIngredients = (input.ingredients || []).filter(
    (ing) => ing.warehouse_item_id > 0 && ing.quantity_required > 0
  );
  if (mode === 'create' && input.warehouseItem?.create && validIngredients.length > 0) {
    throw new Error(
      'Avtomatik ombor elementi va qo‘lda kiritilgan ingredientlar bir vaqtda yuborilmaydi'
    );
  }
  if (mode === 'create' && input.warehouseItem?.create && productType === 'set') {
    throw new Error('SET (kombo) mahsulot uchun avtomatik ombor elementi yaratib bo‘lmaydi');
  }

  if (input.ingredients !== undefined && !(mode === 'create' && input.warehouseItem?.create)) {
    const mappedIngredients = validIngredients.map((ing) => ({
      warehouse_item_id: Math.round(ing.warehouse_item_id),
      quantity_required: Number(ing.quantity_required),
    }));
    fd.append('ingredients', JSON.stringify(mappedIngredients));
  }

  if (input.attributeTermIds !== undefined) {
    const validAttrIds = Array.from(
      new Set(input.attributeTermIds.filter((id) => Number.isFinite(id) && id > 0).map(Math.round))
    );
    fd.append('attributes', JSON.stringify(validAttrIds));
  }

  const variationFiles: File[] = [];
  if (input.variations !== undefined) {
    const serializedVariations = input.variations
      .filter((v) => Number.isFinite(Number(v.price)) && Number(v.price) >= 0 && v.attribute_terms.length > 0)
      .map((v) => {
        let imageIndex: number | undefined;
        if (v.imageFile) {
          imageIndex = variationFiles.length;
          variationFiles.push(v.imageFile);
        } else if (v.image_index !== undefined) {
          imageIndex = v.image_index;
        }
        return {
          ...(mode === 'update' && v.id ? { id: v.id } : {}),
          price: Number(v.price),
          discount: Number(v.discount ?? 0),
          ...(v.sku?.trim() ? { sku: v.sku.trim() } : {}),
          ...(imageIndex !== undefined ? { image_index: imageIndex } : {}),
          ...(!v.imageFile && v.image_url?.trim() ? { image_url: v.image_url.trim() } : {}),
          ...(v.weight !== undefined && v.weight !== null && v.weight > 0 ? { weight: v.weight } : {}),
          unit: v.unit?.trim() || 'g',
          ...(v.calories !== undefined && v.calories !== null && v.calories >= 0
            ? { calories: v.calories }
            : {}),
          ...(v.dimensions?.trim() ? { dimensions: v.dimensions.trim() } : {}),
          attribute_terms: Array.from(new Set(v.attribute_terms.filter((id) => id > 0))),
          ...(mode === 'update' && v.is_active !== undefined ? { is_active: v.is_active } : {}),
        };
      });
    fd.append('variations', JSON.stringify(serializedVariations));
  }

  variationFiles.forEach((file) => {
    fd.append('variation_images', file);
  });

  if (input.videoFile) {
    fd.append('video', input.videoFile);
  }
}

export function buildCreateProductFormData(input: ProductFormInput): FormData {
  const storeIdNum = Number(input.storeId);
  if (!Number.isFinite(storeIdNum) || storeIdNum <= 0) {
    throw new Error('Do‘kon tanlanmagan');
  }

  const extraFiles = (input.extraImageFiles || []).filter(Boolean);
  const totalImages = (input.primaryImageFile ? 1 : 0) + extraFiles.length;
  if (totalImages > 10) {
    throw new Error('Mahsulotga ko‘pi bilan 10 ta rasm yuklash mumkin');
  }

  const fd = new FormData();
  fd.append('store_id', String(Math.round(storeIdNum)));
  if (input.masterProductId && input.masterProductId > 0) {
    fd.append('master_product_id', String(Math.round(input.masterProductId)));
  }

  validateAndSerializeCommon(fd, input, 'create');

  if (input.primaryImageFile) {
    fd.append('image', input.primaryImageFile);
  }
  extraFiles.forEach((file) => {
    fd.append('images', file);
  });

  if (input.warehouseItem) {
    const cleanSpec = cleanWarehouseItemSpec(input.warehouseItem);
    fd.append('warehouse_item', JSON.stringify(cleanSpec));
    if (cleanSpec.create && input.warehouseItemImageFile) {
      fd.append('warehouse_item_image', input.warehouseItemImageFile);
    }
  }

  return fd;
}

export function buildUpdateProductFormData(input: ProductFormInput): FormData {
  const keptUrls = (input.retainedImageUrls || []).filter(
    (u) => typeof u === 'string' && u.trim() !== '' && !u.startsWith('data:') && !u.startsWith('blob:')
  );
  const extraFiles = (input.extraImageFiles || []).filter(Boolean);
  const totalImages =
    keptUrls.length + (input.primaryImageFile ? 1 : 0) + extraFiles.length;

  if (totalImages > 10) {
    throw new Error('Mahsulot rasmlari jami 10 tadan oshmasligi kerak');
  }

  const fd = new FormData();
  validateAndSerializeCommon(fd, input, 'update');

  if (input.retainedImageUrls !== undefined) {
    fd.append('image_urls', JSON.stringify(keptUrls));
  }
  if (input.primaryImageFile) {
    fd.append('image', input.primaryImageFile);
  }
  extraFiles.forEach((file) => {
    fd.append('images', file);
  });

  return fd;
}

export function extractTermIdsFromAttributesMap(
  attributes: SellerProductDto['attributes']
): number[] {
  if (!attributes) return [];
  if (Array.isArray(attributes)) {
    return attributes.filter((x): x is number => typeof x === 'number' && x > 0);
  }
  if (typeof attributes === 'object') {
    const ids: number[] = [];
    Object.values(attributes as Record<string, AttributeTermDto[]>).forEach((terms) => {
      if (Array.isArray(terms)) {
        terms.forEach((t) => {
          if (t && typeof t.id === 'number' && t.id > 0) ids.push(t.id);
        });
      }
    });
    return Array.from(new Set(ids));
  }
  return [];
}

export function filterAttributeDefinitionsForCategory(
  definitions: AttributeDefinitionDto[],
  categoryId?: number | null,
  scope?: 'product' | 'variation'
): AttributeDefinitionDto[] {
  return (Array.isArray(definitions) ? definitions : [])
    .filter((def) => def && def.is_active !== false)
    .filter((def) => {
      if (!scope) return true;
      if (!def.scope || def.scope === 'both') return true;
      return def.scope === scope;
    })
    .filter((def) => {
      if (!categoryId || !Array.isArray(def.category_ids) || def.category_ids.length === 0) {
        return true;
      }
      return def.category_ids.includes(categoryId);
    })
    .map((def) => ({
      ...def,
      terms: (def.terms || []).filter((t) => t && t.is_active !== false),
    }));
}

export function getModerationBadgeMeta(status?: string | null): {
  label: string;
  tone: 'emerald' | 'amber' | 'red' | 'slate';
} {
  const s = (status || '').toLowerCase();
  if (s === 'approved') {
    return { label: 'Tasdiqlangan', tone: 'emerald' };
  }
  if (s === 'pending') {
    return { label: 'Moderatsiyada', tone: 'amber' };
  }
  if (s === 'rejected') {
    return { label: 'Rad etilgan', tone: 'red' };
  }
  return { label: status || 'Noma’lum', tone: 'slate' };
}

export function getSaleUnitLabelUz(saleUnit?: string | null): string {
  if (saleUnit === 'kg') return 'kg';
  if (saleUnit === 'liter' || saleUnit === 'litr') return 'litr';
  return 'dona';
}

export function getAvailabilityModeLabelUz(mode?: string | null): string {
  switch (mode) {
    case 'preorder':
      return 'Oldindan buyurtma';
    case 'scheduled':
      return 'Jadval asosida';
    case 'unavailable':
      return 'Vaqtincha mavjud emas';
    case 'ready':
    default:
      return 'Tayyor (darhol)';
  }
}

export function isNumericSlugPlaceholder(
  slug: string | null | undefined,
  storeId?: string | number | null
): boolean {
  const trimmed = typeof slug === 'string' ? slug.trim() : '';
  if (!trimmed) return true;
  if (storeId !== undefined && storeId !== null && trimmed === String(storeId)) return true;
  return /^\d+$/.test(trimmed);
}

export function extractStoreSlugMap(raw: unknown): Map<string, string> {
  const map = new Map<string, string>();
  const rows: unknown[] = Array.isArray(raw)
    ? raw
    : raw && typeof raw === 'object'
    ? Array.isArray((raw as Record<string, unknown>).stores)
      ? ((raw as Record<string, unknown>).stores as unknown[])
      : Array.isArray((raw as Record<string, unknown>).items)
      ? ((raw as Record<string, unknown>).items as unknown[])
      : Array.isArray((raw as Record<string, unknown>).data)
      ? ((raw as Record<string, unknown>).data as unknown[])
      : []
    : [];

  for (const row of rows) {
    if (!row || typeof row !== 'object') continue;
    const rec = row as Record<string, unknown>;
    const rawId = rec.id ?? rec.store_id;
    const rawSlug = rec.slug ?? rec.store_slug;
    if (rawId === undefined || rawId === null || typeof rawSlug !== 'string') continue;
    const idStr = String(rawId).trim();
    const slugStr = rawSlug.trim();
    if (!idStr || !slugStr) continue;
    map.set(idStr, slugStr);
  }
  return map;
}

export interface NormalizedProductCategoryRef {
  id: number;
  name: string;
  slug?: string;
}

export function extractProductListResponse(raw: unknown): {
  items: SellerProductDto[];
  categories: NormalizedProductCategoryRef[];
  total: number;
} {
  if (Array.isArray(raw)) {
    return { items: raw as SellerProductDto[], categories: [], total: raw.length };
  }
  if (!raw || typeof raw !== 'object') {
    return { items: [], categories: [], total: 0 };
  }
  const rec = raw as Record<string, unknown>;
  const nestedData =
    rec.data && typeof rec.data === 'object' && !Array.isArray(rec.data)
      ? (rec.data as Record<string, unknown>)
      : null;

  const items = Array.isArray(rec.items)
    ? (rec.items as SellerProductDto[])
    : Array.isArray(rec.products)
    ? (rec.products as SellerProductDto[])
    : nestedData && Array.isArray(nestedData.items)
    ? (nestedData.items as SellerProductDto[])
    : Array.isArray(rec.data)
    ? (rec.data as SellerProductDto[])
    : [];

  const rawCategories = Array.isArray(rec.categories)
    ? rec.categories
    : nestedData && Array.isArray(nestedData.categories)
    ? nestedData.categories
    : [];

  const categories: NormalizedProductCategoryRef[] = [];
  for (const c of rawCategories) {
    if (!c || typeof c !== 'object') continue;
    const cat = c as Record<string, unknown>;
    const idNum = Number(cat.id);
    if (!Number.isFinite(idNum) || idNum <= 0) continue;
    let nameStr = '';
    if (typeof cat.name === 'string') {
      const trimmed = cat.name.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed) as Record<string, unknown>;
          nameStr = String(parsed.uz || parsed.ru || parsed.en || trimmed);
        } catch {
          nameStr = trimmed;
        }
      } else {
        nameStr = trimmed;
      }
    } else if (cat.name && typeof cat.name === 'object') {
      const loc = cat.name as Record<string, unknown>;
      nameStr = String(loc.uz || loc.ru || loc.en || '');
    }
    if (!nameStr) continue;
    categories.push({
      id: Math.round(idNum),
      name: nameStr,
      slug: typeof cat.slug === 'string' && cat.slug.trim() ? cat.slug.trim() : undefined,
    });
  }

  const rawTotal = rec.total ?? nestedData?.total;
  const totalNum = typeof rawTotal === 'number' && Number.isFinite(rawTotal) ? rawTotal : items.length;
  return {
    items,
    categories,
    total: Math.max(totalNum, items.length),
  };
}

