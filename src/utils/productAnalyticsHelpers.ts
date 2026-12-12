import {
  ProductAnalyticsItemDto,
  ProductAnalyticsResponseDto,
  ProductAnalyticsWarehouseItemDto,
} from '../services/productsApi';

export interface NormalizedProductAnalytics {
  topProducts: ProductAnalyticsItemDto[];
  stockProducts: ProductAnalyticsItemDto[];
  warehouseItems: ProductAnalyticsWarehouseItemDto[];
  lowStockProducts: ProductAnalyticsItemDto[];
  lowStockWarehouseItems: ProductAnalyticsWarehouseItemDto[];
  trackedProductCount: number;
  lowStockProductCount: number;
  lowStockWarehouseCount: number;
  totalLowStockCount: number;
}

export function normalizeProductAnalytics(
  dto: ProductAnalyticsResponseDto | null | undefined,
  storeIdFilter?: string | null
): NormalizedProductAnalytics {
  if (!dto) {
    return {
      topProducts: [],
      stockProducts: [],
      warehouseItems: [],
      lowStockProducts: [],
      lowStockWarehouseItems: [],
      trackedProductCount: 0,
      lowStockProductCount: 0,
      lowStockWarehouseCount: 0,
      totalLowStockCount: 0,
    };
  }

  const filterSid =
    storeIdFilter && !Number.isNaN(Number(storeIdFilter)) ? Number(storeIdFilter) : null;

  const matchStore = (sid: number | undefined) =>
    filterSid === null ? true : Number(sid) === filterSid;

  const rawTop = Array.isArray(dto.top_products)
    ? dto.top_products.filter((item) => matchStore(item.store_id))
    : [];

  const rawStock = Array.isArray(dto.stock_products)
    ? dto.stock_products.filter((item) => matchStore(item.store_id))
    : [];

  const rawWarehouse = Array.isArray(dto.warehouse_items)
    ? dto.warehouse_items.filter((item) => matchStore(item.store_id))
    : [];

  const topProducts = [...rawTop].sort(
    (a, b) => Number(b.quantity_sold ?? 0) - Number(a.quantity_sold ?? 0)
  );

  const stockProducts = [...rawStock].sort((a, b) => {
    if (Boolean(a.is_low_stock) !== Boolean(b.is_low_stock)) {
      return a.is_low_stock ? -1 : 1;
    }
    const remA = a.remaining_quantity ?? Number.POSITIVE_INFINITY;
    const remB = b.remaining_quantity ?? Number.POSITIVE_INFINITY;
    return remA - remB;
  });

  const warehouseItems = [...rawWarehouse].sort((a, b) => {
    if (Boolean(a.is_low_stock) !== Boolean(b.is_low_stock)) {
      return a.is_low_stock ? -1 : 1;
    }
    return Number(a.remaining ?? 0) - Number(b.remaining ?? 0);
  });

  const lowStockProducts = stockProducts.filter((item) => Boolean(item.is_low_stock));
  const lowStockWarehouseItems = warehouseItems.filter((item) => Boolean(item.is_low_stock));

  const trackedProductCount =
    filterSid === null && typeof dto.tracked_product_count === 'number'
      ? dto.tracked_product_count
      : stockProducts.length;

  const lowStockProductCount =
    filterSid === null && typeof dto.low_stock_product_count === 'number'
      ? dto.low_stock_product_count
      : lowStockProducts.length;

  const lowStockWarehouseCount =
    filterSid === null && typeof dto.low_stock_warehouse_count === 'number'
      ? dto.low_stock_warehouse_count
      : lowStockWarehouseItems.length;

  return {
    topProducts,
    stockProducts,
    warehouseItems,
    lowStockProducts,
    lowStockWarehouseItems,
    trackedProductCount,
    lowStockProductCount,
    lowStockWarehouseCount,
    totalLowStockCount: lowStockProductCount + lowStockWarehouseCount,
  };
}

export function formatAnalyticsQty(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '0';
  }
  const num = Number(value);
  if (Number.isInteger(num)) {
    return String(num);
  }
  return Number(num.toFixed(2)).toString();
}

export function isProductOutOfStock(product: {
  isStockTracked?: boolean;
  inStock?: boolean;
  stock: number;
}): boolean {
  if (product.inStock === false) return true;
  if (product.isStockTracked) return product.stock <= 0;
  return false;
}

export function isProductLowStock(product: {
  isStockTracked?: boolean;
  inStock?: boolean;
  stock: number;
  threshold: number;
}): boolean {
  if (!product.isStockTracked) return false;
  if (product.inStock === false) return false;
  return product.stock > 0 && product.stock <= product.threshold;
}

