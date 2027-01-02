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
  const onlyLink = linkedProductIds.length === 1 ? dto.linked_products?.[0] : undefined;
  const linkIsDirect = onlyLink?.is_direct;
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
        : onlyLink?.price != null && linkIsDirect !== false
        ? Number(onlyLink.price)
        : undefined,
    warehouseItemId: Number(dto.id),
    linkedProductId:
      linkedProductIds.length === 1 && linkIsDirect !== false ? linkedProductIds[0] : undefined,
    linkIsDirect,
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

type LinkedItem = Pick<
  WarehouseItem,
  'id' | 'warehouseItemId' | 'linkedProductId' | 'linkedProductIds' | 'linkIsDirect'
>;

export interface InsightsLink {
  productId: number;
  price?: number;
  isDirect: boolean;
}

/** Ombor elementi tahlilidagi bog‘langan mahsulotlar (`used_in`). */
export function linksFromInsights(raw: unknown): InsightsLink[] {
  const rows = (raw as { used_in?: unknown } | null)?.used_in;
  if (!Array.isArray(rows)) return [];
  const links = new Map<number, InsightsLink>();
  for (const row of rows) {
    const rec = (row ?? {}) as Record<string, unknown>;
    const productId = Number(rec.product_id);
    if (!Number.isFinite(productId) || productId <= 0) continue;
    const price = Number(rec.price);
    links.set(productId, {
      productId,
      price: price > 0 ? price : undefined,
      isDirect:
        typeof rec.is_direct === 'boolean' ? rec.is_direct : Number(rec.quantity_required) === 1,
    });
  }
  return [...links.values()];
}

/** Yagona va 1:1 bog‘langan mahsulot; aks holda null. */
export function directLinkFromInsights(raw: unknown): InsightsLink | null {
  const links = linksFromInsights(raw);
  return links.length === 1 && links[0].isDirect ? links[0] : null;
}

/** Faqat yozilgan bog‘lanishlar. Nomi yoki shtrix-kodi o‘xshagani bog‘lanish hisoblanmaydi. */
export function linkedCatalogProductIds(
  item: LinkedItem,
  catalogProducts: ReadonlyArray<Pick<Product, 'id' | 'ingredientWarehouseItemIds'>>
): number[] {
  const ids = new Set<number>(item.linkedProductIds ?? []);
  if (item.linkedProductId) ids.add(item.linkedProductId);
  if (ids.size === 0) {
    const itemId = Number(item.warehouseItemId ?? item.id);
    catalogProducts.forEach((p) => {
      if (p.ingredientWarehouseItemIds?.includes(itemId)) ids.add(Number(p.id));
    });
  }
  return [...ids].filter((id) => Number.isFinite(id) && id > 0);
}

/** Yagona bog‘langan mahsulot; bog‘lanish yo‘q yoki bir nechta bo‘lsa null, foydalanuvchi tanlaydi. */
export function singleLinkedProductId(
  item: LinkedItem,
  catalogProducts: ReadonlyArray<Pick<Product, 'id' | 'ingredientWarehouseItemIds'>>
): number | null {
  if (item.linkIsDirect === false) return null;
  const ids = linkedCatalogProductIds(item, catalogProducts);
  return ids.length === 1 ? ids[0] : null;
}

/** Mahsulot almashsa eski mahsulotning tannarxi va sotuv narxi qatorda qolmaydi. */
export function withLineProduct(
  line: IntakeLineDraft,
  product: { id: string; costPrice?: number; sellingPrice?: number } | undefined
): IntakeLineDraft {
  return {
    ...line,
    productId: product?.id ?? '',
    costPrice: product?.costPrice ?? 0,
    sellingPrice: product?.sellingPrice ? String(product.sellingPrice) : '',
  };
}

/** Qadoq narxidan bir birlik tannarxi, tiyingacha; son to‘liq bo‘lmasa null. */
export function unitFromPack(price: number, count: number): number | null {
  return price > 0 && count > 0 && Number.isFinite(price / count) ? Math.round((price / count) * 100) / 100 : null;
}
