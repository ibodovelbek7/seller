import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ProductAnalyticsResponseDto } from '../services/productsApi';
import {
  formatAnalyticsQty,
  isProductLowStock,
  isProductOutOfStock,
  normalizeProductAnalytics,
} from './productAnalyticsHelpers';

const REAL_API_PAYLOAD: ProductAnalyticsResponseDto = {
  period_start: '2026-11-10T13:26:46.654887Z',
  period_end: '2026-12-10T13:26:46.654887Z',
  stores: [{ id: 1, name: 'Marjon Pishiriqlari' }],
  top_products: [
    {
      product_id: 1,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Pichiniya',
      image_url:
        'https://pub-b9000fbc537f4a42aa7a1f8df0bfa17b.r2.dev/products/images/2449b973-ea7d-475a-9974-97c7ed61dfae.jpeg',
      quantity_sold: 81,
      revenue: 324000.0,
      remaining_quantity: null,
      is_low_stock: false,
      ingredients: [],
    },
    {
      product_id: 27,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'FANTA, Fanta Orange Vitamin C shirin, PET butilka 1,0 l.',
      image_url:
        'https://pub-b9000fbc537f4a42aa7a1f8df0bfa17b.r2.dev/master_products/images/0cb8db35-78ce-425d-ae9e-bf2821c37e90.webp',
      quantity_sold: 49,
      revenue: 588000.0,
      remaining_quantity: null,
      is_low_stock: false,
      ingredients: [],
    },
    {
      product_id: 7,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Coca-Cola 1.5 L',
      image_url:
        'https://pub-b9000fbc537f4a42aa7a1f8df0bfa17b.r2.dev/master_products/images/c93d0aa3-b938-40c2-8166-280618a342bf.webp',
      quantity_sold: 22,
      revenue: 396000.0,
      remaining_quantity: 99.0,
      is_low_stock: false,
      ingredients: [
        {
          id: 3,
          name: 'Cola1.5',
          unit: 'dona',
          remaining: 99.0,
          min_stock: 5.0,
          required_per_product: 1.0,
          is_low_stock: false,
        },
      ],
    },
    {
      product_id: 8,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Coca-Cola 1L',
      image_url:
        'https://pub-b9000fbc537f4a42aa7a1f8df0bfa17b.r2.dev/master_products/images/c93d0aa3-b938-40c2-8166-280618a342bf.webp',
      quantity_sold: 12,
      revenue: 156000.0,
      remaining_quantity: 87.0,
      is_low_stock: false,
      ingredients: [
        {
          id: 2,
          name: 'Cola1l',
          unit: 'dona',
          remaining: 87.0,
          min_stock: 5.0,
          required_per_product: 1.0,
          is_low_stock: false,
        },
      ],
    },
  ],
  stock_products: [
    {
      product_id: 8,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Coca-Cola 1L',
      image_url: null,
      quantity_sold: 12,
      revenue: 156000.0,
      remaining_quantity: 87.0,
      is_low_stock: false,
      ingredients: [
        {
          id: 2,
          name: 'Cola1l',
          unit: 'dona',
          remaining: 87.0,
          min_stock: 5.0,
          required_per_product: 1.0,
          is_low_stock: false,
        },
      ],
    },
    {
      product_id: 6,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Coca-Cola 0.5 L',
      image_url: null,
      quantity_sold: 8,
      revenue: 64000.0,
      remaining_quantity: 97.0,
      is_low_stock: false,
      ingredients: [
        {
          id: 1,
          name: 'cola0.5',
          unit: 'dona',
          remaining: 97.0,
          min_stock: 5.0,
          required_per_product: 1.0,
          is_low_stock: false,
        },
      ],
    },
    {
      product_id: 7,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Coca-Cola 1.5 L',
      image_url: null,
      quantity_sold: 22,
      revenue: 396000.0,
      remaining_quantity: 99.0,
      is_low_stock: false,
      ingredients: [
        {
          id: 3,
          name: 'Cola1.5',
          unit: 'dona',
          remaining: 99.0,
          min_stock: 5.0,
          required_per_product: 1.0,
          is_low_stock: false,
        },
      ],
    },
  ],
  warehouse_items: [
    {
      id: 4,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Cola2l',
      unit: 'dona',
      remaining: 12.0,
      min_stock: 0.0,
      is_low_stock: false,
    },
    {
      id: 5,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Sprite0.5l',
      unit: 'dona',
      remaining: 16.0,
      min_stock: 0.0,
      is_low_stock: false,
    },
    {
      id: 6,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Sprite1.5l',
      unit: 'dona',
      remaining: 22.0,
      min_stock: 0.0,
      is_low_stock: false,
    },
    {
      id: 7,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Sprite1l',
      unit: 'dona',
      remaining: 22.0,
      min_stock: 0.0,
      is_low_stock: false,
    },
    {
      id: 2,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Cola1l',
      unit: 'dona',
      remaining: 87.0,
      min_stock: 5.0,
      is_low_stock: false,
    },
    {
      id: 1,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'cola0.5',
      unit: 'dona',
      remaining: 97.0,
      min_stock: 5.0,
      is_low_stock: false,
    },
    {
      id: 3,
      store_id: 1,
      store_name: 'Marjon Pishiriqlari',
      name: 'Cola1.5',
      unit: 'dona',
      remaining: 99.0,
      min_stock: 5.0,
      is_low_stock: false,
    },
  ],
  tracked_product_count: 3,
  low_stock_product_count: 0,
  low_stock_warehouse_count: 0,
};

describe('normalizeProductAnalytics', () => {
  it('parses the real Marjon Pishiriqlari response with zero false low-stock alerts', () => {
    const res = normalizeProductAnalytics(REAL_API_PAYLOAD);

    assert.equal(res.totalLowStockCount, 0);
    assert.equal(res.lowStockProductCount, 0);
    assert.equal(res.lowStockWarehouseCount, 0);
    assert.equal(res.trackedProductCount, 3);
    assert.equal(res.lowStockProducts.length, 0);
    assert.equal(res.lowStockWarehouseItems.length, 0);
    assert.equal(res.stockProducts.length, 3);
    assert.equal(res.warehouseItems.length, 7);
    assert.equal(res.topProducts[0].name, 'Pichiniya');
    assert.equal(res.topProducts[0].quantity_sold, 81);
    assert.equal(res.stockProducts[0].name, 'Coca-Cola 1L');
    assert.equal(res.stockProducts[0].remaining_quantity, 87);
    assert.equal(res.warehouseItems[0].name, 'Cola2l');
    assert.equal(res.warehouseItems[0].remaining, 12);
  });

  it('surfaces real low-stock products and warehouse items first', () => {
    const lowPayload: ProductAnalyticsResponseDto = {
      ...REAL_API_PAYLOAD,
      stock_products: [
        ...(REAL_API_PAYLOAD.stock_products ?? []),
        {
          product_id: 99,
          store_id: 1,
          store_name: 'Marjon Pishiriqlari',
          name: 'Fanta 1L',
          image_url: null,
          quantity_sold: 10,
          revenue: 120000,
          remaining_quantity: 2,
          is_low_stock: true,
          ingredients: [],
        },
      ],
      warehouse_items: [
        ...(REAL_API_PAYLOAD.warehouse_items ?? []),
        {
          id: 99,
          store_id: 1,
          store_name: 'Marjon Pishiriqlari',
          name: 'Shakar',
          unit: 'kg',
          remaining: 1.5,
          min_stock: 5,
          is_low_stock: true,
        },
      ],
      tracked_product_count: 4,
      low_stock_product_count: 1,
      low_stock_warehouse_count: 1,
    };

    const res = normalizeProductAnalytics(lowPayload);

    assert.equal(res.totalLowStockCount, 2);
    assert.equal(res.lowStockProducts.length, 1);
    assert.equal(res.lowStockProducts[0].name, 'Fanta 1L');
    assert.equal(res.stockProducts[0].name, 'Fanta 1L');
    assert.equal(res.lowStockWarehouseItems.length, 1);
    assert.equal(res.lowStockWarehouseItems[0].name, 'Shakar');
    assert.equal(res.warehouseItems[0].name, 'Shakar');
  });

  it('filters by storeId and handles null/empty payloads safely', () => {
    const filteredOtherStore = normalizeProductAnalytics(REAL_API_PAYLOAD, '999');
    assert.equal(filteredOtherStore.topProducts.length, 0);
    assert.equal(filteredOtherStore.stockProducts.length, 0);
    assert.equal(filteredOtherStore.warehouseItems.length, 0);
    assert.equal(filteredOtherStore.totalLowStockCount, 0);

    const empty = normalizeProductAnalytics(null);
    assert.equal(empty.trackedProductCount, 0);
    assert.equal(empty.totalLowStockCount, 0);
  });
});

describe('stock status helpers', () => {
  it('does not treat untracked products with stock=0 as out-of-stock or low-stock', () => {
    const untracked = { isStockTracked: false, inStock: true, stock: 0, threshold: 5 };
    assert.equal(isProductOutOfStock(untracked), false);
    assert.equal(isProductLowStock(untracked), false);

    const untrackedExplicitOut = { isStockTracked: false, inStock: false, stock: 0, threshold: 5 };
    assert.equal(isProductOutOfStock(untrackedExplicitOut), true);
    assert.equal(isProductLowStock(untrackedExplicitOut), false);

    const trackedHealthy = { isStockTracked: true, inStock: true, stock: 87, threshold: 5 };
    assert.equal(isProductOutOfStock(trackedHealthy), false);
    assert.equal(isProductLowStock(trackedHealthy), false);

    const trackedLow = { isStockTracked: true, inStock: true, stock: 3, threshold: 5 };
    assert.equal(isProductOutOfStock(trackedLow), false);
    assert.equal(isProductLowStock(trackedLow), true);

    const trackedZero = { isStockTracked: true, inStock: true, stock: 0, threshold: 5 };
    assert.equal(isProductOutOfStock(trackedZero), true);
    assert.equal(isProductLowStock(trackedZero), false);
  });

  it('formats analytics quantities cleanly', () => {
    assert.equal(formatAnalyticsQty(99.0), '99');
    assert.equal(formatAnalyticsQty(12.5), '12.5');
    assert.equal(formatAnalyticsQty(null), '0');
  });
});
