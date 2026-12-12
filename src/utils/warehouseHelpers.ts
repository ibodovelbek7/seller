import type { LegacyWarehouseItemDto, WarehouseItemsPageDto } from '../services/warehouseApi';
import type { Product, WarehouseItem, WarehouseUnit } from '../types';
import { extractLocalizedText } from './reportNormalizers';

export type WarehousePaymentMethod =
  | 'cash'
  | 'card'
  | 'bank_transfer'
  | 'click'
  | 'payme'
  | 'other';

export interface IntakeLineDraft {
  key: string;
  productId: string;
  quantity: number;
  costPrice: number;
  sellingPrice: string;
}

export const PAYMENT_METHOD_OPTIONS: ReadonlyArray<{
  key: WarehousePaymentMethod;
  label: string;
}> = [
  { key: 'cash', label: 'Naqd pul' },
  { key: 'card', label: 'Karta' },
  { key: 'bank_transfer', label: 'Bank o‘tkazmasi' },
  { key: 'click', label: 'Click' },
  { key: 'payme', label: 'Payme' },
  { key: 'other', label: 'Boshqa' },
];

export function formatPaymentMethodLabel(method: string | null | undefined): string {
  switch ((method || '').toLowerCase()) {
    case 'cash':
      return 'Naqd pul';
    case 'card':
      return 'Karta';
    case 'bank_transfer':
      return 'Bank o‘tkazmasi';
    case 'click':
      return 'Click';
    case 'payme':
      return 'Payme';
    case 'other':
      return 'Boshqa';
    default:
      return method || 'Ko‘rsatilmagan';
  }
}

export interface InvoiceStatusMeta {
  key: 'paid' | 'partially_paid' | 'unpaid';
  label: string;
  icon: string;
}

export function getInvoiceStatusMeta(
  status: string | null | undefined,
  remainingDebt = 0
): InvoiceStatusMeta {
  const s = (status || '').toLowerCase();
  if (s === 'paid' || (remainingDebt <= 0 && s !== 'unpaid' && s !== 'partially_paid')) {
    return { key: 'paid', label: 'To‘langan', icon: 'check_circle' };
  }
  if (s === 'partially_paid') {
    return { key: 'partially_paid', label: 'Qisman to‘langan', icon: 'schedule' };
  }
  return { key: 'unpaid', label: 'To‘lanmagan', icon: 'pending_actions' };
}

export interface IntakeTotalsSummary {
  totalAmount: number;
  paidAmount: number;
  remainingDebt: number;
  overpaidAmount: number;
  validItemsCount: number;
}

export function calculateIntakeLinesTotals(
  lines: ReadonlyArray<Pick<IntakeLineDraft, 'productId' | 'quantity' | 'costPrice'>>,
  paidAmountInput: number
): IntakeTotalsSummary {
  let totalAmount = 0;
  let validItemsCount = 0;

  for (const line of lines) {
    const qty = Number(line.quantity);
    const cost = Number(line.costPrice);
    if (line.productId && Number.isFinite(qty) && qty > 0 && Number.isFinite(cost) && cost >= 0) {
      totalAmount += qty * cost;
      validItemsCount += 1;
    }
  }

  const normalizedTotal = Math.round(totalAmount * 100) / 100;
  const paidAmount = Math.max(0, Number.isFinite(paidAmountInput) ? paidAmountInput : 0);
  const remainingDebt = Math.max(0, Math.round((normalizedTotal - paidAmount) * 100) / 100);
  const overpaidAmount = Math.max(0, Math.round((paidAmount - normalizedTotal) * 100) / 100);

  return {
    totalAmount: normalizedTotal,
    paidAmount,
    remainingDebt,
    overpaidAmount,
    validItemsCount,
  };
}

export function toLocalDateTimeInputValue(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export function localDateTimeToIso(localValue: string): string {
  if (!localValue || !localValue.trim()) {
    return new Date().toISOString();
  }
  const parsed = new Date(localValue);
  if (Number.isNaN(parsed.getTime())) {
    return new Date().toISOString();
  }
  return parsed.toISOString();
}

export function extractWarehouseItemsPage(raw: unknown): WarehouseItemsPageDto {
  if (Array.isArray(raw)) {
    const items = raw as LegacyWarehouseItemDto[];
    return {
      items,
      max_page: 1,
      current_page: 1,
      next_page: null,
      prev_page: null,
      total: items.length,
    };
  }

  const record =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const payload =
    record.data && typeof record.data === 'object' && !Array.isArray(record.data)
      ? (record.data as Record<string, unknown>)
      : record;

  const items = Array.isArray(payload.items)
    ? (payload.items as LegacyWarehouseItemDto[])
    : Array.isArray(record.data)
    ? (record.data as LegacyWarehouseItemDto[])
    : [];

  const currentPage = Number(payload.current_page ?? payload.page ?? 1) || 1;
  const maxPage = Number(payload.max_page ?? payload.total_pages ?? 1) || 1;
  const nextPageRaw = payload.next_page;
  const prevPageRaw = payload.prev_page;

  return {
    items,
    current_page: currentPage,
    max_page: maxPage,
    next_page:
      nextPageRaw !== null && nextPageRaw !== undefined && Number(nextPageRaw) > currentPage
        ? Number(nextPageRaw)
        : null,
    prev_page:
      prevPageRaw !== null && prevPageRaw !== undefined && Number(prevPageRaw) > 0
        ? Number(prevPageRaw)
        : null,
    total: Number(payload.total ?? items.length) || items.length,
  };
}

export function mapWarehouseUnitFromApi(rawUnit?: string | null): WarehouseUnit {
  const u = (rawUnit || 'dona').toLowerCase();
  if (u === 'kg') return 'Kg';
  if (u === 'liter' || u === 'litr') return 'Litr';
  if (u === 'blok') return 'Blok';
  return 'Dona';
}

export function mapLegacyWarehouseItemDto(
  dto: LegacyWarehouseItemDto,
  storeId: string,
  resolveMedia: (url?: string | null) => string = (url) => (typeof url === 'string' ? url : '')
): WarehouseItem {
  const linkedProductIdsSet = new Set<number>();
  if (typeof dto.product_id === 'number' && Number.isFinite(dto.product_id) && dto.product_id > 0) {
    linkedProductIdsSet.add(dto.product_id);
  }
  if (Array.isArray(dto.product_ids)) {
    for (const pid of dto.product_ids) {
      const n = Number(pid);
      if (Number.isFinite(n) && n > 0) linkedProductIdsSet.add(n);
    }
  }
  if (Array.isArray(dto.linked_products)) {
    for (const lp of dto.linked_products) {
      const n = Number(lp?.product_id ?? lp?.id);
      if (Number.isFinite(n) && n > 0) linkedProductIdsSet.add(n);
    }
  }

  const linkedProductIds = Array.from(linkedProductIdsSet);
  const parsedUpdated =
    typeof dto.updated_at === 'string'
      ? Date.parse(dto.updated_at)
      : typeof dto.created_at === 'string'
      ? Date.parse(dto.created_at)
      : NaN;

  return {
    id: String(dto.id),
    storeId,
    name: extractLocalizedText(dto.name, `Ombor #${dto.id}`),
    unit: mapWarehouseUnitFromApi(dto.unit),
    quantity: Number(dto.current_quantity ?? dto.stock_qty ?? 0),
    minQuantity: Number(dto.min_stock ?? dto.min_stock_alert ?? 0),
    barcode: dto.barcode ? String(dto.barcode) : undefined,
    sku: dto.sku ? String(dto.sku) : undefined,
    sellingPrice:
      dto.selling_price !== undefined && dto.selling_price !== null
        ? Number(dto.selling_price)
        : undefined,
    warehouseItemId: Number(dto.id),
    linkedProductId: linkedProductIds.length === 1 ? linkedProductIds[0] : undefined,
    linkedProductIds: linkedProductIds.length > 0 ? linkedProductIds : undefined,
    costIsKnown: dto.cost_is_known ?? undefined,
    isActive: dto.is_active !== undefined ? Boolean(dto.is_active) : true,
    imageUrl: resolveMedia(dto.image_url),
    lastUnitPrice:
      dto.average_cost !== undefined && dto.average_cost !== null
        ? Number(dto.average_cost)
        : undefined,
    updatedAt: Number.isFinite(parsedUpdated) ? parsedUpdated : Date.now(),
  };
}

export function resolveWarehouseLinkedProductId(
  warehouseItem: Pick<
    WarehouseItem,
    'id' | 'warehouseItemId' | 'linkedProductId' | 'linkedProductIds' | 'barcode' | 'name'
  >,
  catalogProducts: ReadonlyArray<Pick<Product, 'id' | 'barcode' | 'name' | 'ingredientWarehouseItemIds'>>,
  options?: { allowHeuristicFallback?: boolean; requireSingleDirectLink?: boolean }
): number | null {
  if (
    warehouseItem.linkedProductId &&
    Number.isFinite(warehouseItem.linkedProductId) &&
    warehouseItem.linkedProductId > 0
  ) {
    return warehouseItem.linkedProductId;
  }

  if (warehouseItem.linkedProductIds && warehouseItem.linkedProductIds.length > 0) {
    if (!options?.requireSingleDirectLink || warehouseItem.linkedProductIds.length === 1) {
      return warehouseItem.linkedProductIds[0];
    }
    return null;
  }

  const whIdNum = Number(warehouseItem.warehouseItemId ?? warehouseItem.id);
  if (Number.isFinite(whIdNum) && whIdNum > 0) {
    const linkedByIngredient = catalogProducts.filter((p) =>
      p.ingredientWarehouseItemIds?.includes(whIdNum)
    );
    if (linkedByIngredient.length > 0) {
      if (!options?.requireSingleDirectLink || linkedByIngredient.length === 1) {
        const pid = Number(linkedByIngredient[0].id);
        return Number.isFinite(pid) && pid > 0 ? pid : null;
      }
      return null;
    }
  }

  if (options?.allowHeuristicFallback) {
    const normBarcode = (warehouseItem.barcode || '').trim();
    if (normBarcode) {
      const byBarcode = catalogProducts.find((p) => (p.barcode || '').trim() === normBarcode);
      if (byBarcode) {
        const pid = Number(byBarcode.id);
        if (Number.isFinite(pid) && pid > 0) return pid;
      }
    }

    const normName = warehouseItem.name.trim().toLowerCase();
    if (normName) {
      const byName = catalogProducts.find(
        (p) =>
          (p.name.uz || '').trim().toLowerCase() === normName ||
          (p.name.ru || '').trim().toLowerCase() === normName ||
          (p.name.en || '').trim().toLowerCase() === normName
      );
      if (byName) {
        const pid = Number(byName.id);
        if (Number.isFinite(pid) && pid > 0) return pid;
      }
    }
  }

  return null;
}

