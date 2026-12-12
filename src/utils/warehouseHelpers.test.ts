import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  calculateIntakeLinesTotals,
  extractWarehouseItemsPage,
  formatPaymentMethodLabel,
  getInvoiceStatusMeta,
  localDateTimeToIso,
  mapLegacyWarehouseItemDto,
  resolveWarehouseLinkedProductId,
  toLocalDateTimeInputValue,
} from './warehouseHelpers';

describe('warehouseHelpers', () => {
  it('computes multi-line intake totals and remaining debt accurately', () => {
    const res = calculateIntakeLinesTotals(
      [
        { productId: '10', quantity: 5, costPrice: 12000 },
        { productId: '11', quantity: 2.5, costPrice: 20000 },
        { productId: '', quantity: 3, costPrice: 9999 }, // ignored without product
      ],
      80000
    );

    assert.equal(res.totalAmount, 110000);
    assert.equal(res.paidAmount, 80000);
    assert.equal(res.remainingDebt, 30000);
    assert.equal(res.overpaidAmount, 0);
    assert.equal(res.validItemsCount, 2);
  });

  it('clamps debt at zero and tracks overpayment when paid exceeds total', () => {
    const res = calculateIntakeLinesTotals(
      [{ productId: '1', quantity: 2, costPrice: 5000 }],
      12000
    );
    assert.equal(res.totalAmount, 10000);
    assert.equal(res.remainingDebt, 0);
    assert.equal(res.overpaidAmount, 2000);
  });

  it('maps payment methods and invoice status labels cleanly', () => {
    assert.equal(formatPaymentMethodLabel('bank_transfer'), 'Bank o‘tkazmasi');
    assert.equal(formatPaymentMethodLabel('payme'), 'Payme');
    assert.equal(getInvoiceStatusMeta('paid', 0).label, 'To‘langan');
    assert.equal(getInvoiceStatusMeta('partially_paid', 50000).label, 'Qisman to‘langan');
    assert.equal(getInvoiceStatusMeta('unpaid', 100000).label, 'To‘lanmagan');
  });

  it('formats and parses local datetime values to ISO 8601', () => {
    const sample = new Date(2026, 11, 12, 14, 35);
    const localStr = toLocalDateTimeInputValue(sample);
    assert.equal(localStr, '2026-12-12T14:35');
    const iso = localDateTimeToIso(localStr);
    assert.ok(iso.endsWith('Z'));
    assert.equal(new Date(iso).getFullYear(), 2026);
  });

  it('extracts paginated WarehouseItemListResponse and plain array payloads', () => {
    const paginated = extractWarehouseItemsPage({
      items: [
        {
          id: 41,
          store_id: 1,
          name: 'Coca-Cola 1.5L',
          unit: 'dona',
          image_url: 'https://cdn.example/cola.jpg',
          barcode: '4780000000012',
          current_quantity: 24,
          min_stock: 5,
          average_cost: 9500,
          is_active: true,
        },
      ],
      max_page: 2,
      current_page: 1,
      next_page: 2,
      prev_page: null,
      total: 35,
    });
    assert.equal(paginated.items.length, 1);
    assert.equal(paginated.items[0].id, 41);
    assert.equal(paginated.next_page, 2);
    assert.equal(paginated.max_page, 2);
    assert.equal(paginated.total, 35);

    const rawArr = extractWarehouseItemsPage([
      { id: 7, name: 'Un', unit: 'kg', current_quantity: 50 },
    ]);
    assert.equal(rawArr.items.length, 1);
    assert.equal(rawArr.next_page, null);
    assert.equal(rawArr.total, 1);
  });

  it('maps LegacyWarehouseItemDto into WarehouseItem preserving warehouse_item id, barcode, image, and min_stock', () => {
    const mapped = mapLegacyWarehouseItemDto(
      {
        id: 41,
        store_id: 1,
        name: { uz: 'Coca-Cola 1.5L', ru: 'Кока-Кола 1.5л' },
        unit: 'liter',
        image_url: '/media/cola.jpg',
        barcode: '4780000000012',
        current_quantity: 24,
        min_stock: 0,
        average_cost: 9500,
        is_active: true,
      },
      '1',
      (url) => (url ? `https://api.olibkel.app${url}` : '')
    );

    assert.equal(mapped.id, '41');
    assert.equal(mapped.warehouseItemId, 41);
    assert.equal(mapped.name, 'Coca-Cola 1.5L');
    assert.equal(mapped.unit, 'Litr');
    assert.equal(mapped.quantity, 24);
    assert.equal(mapped.minQuantity, 0);
    assert.equal(mapped.lastUnitPrice, 9500);
    assert.equal(mapped.barcode, '4780000000012');
    assert.equal(mapped.imageUrl, 'https://api.olibkel.app/media/cola.jpg');
  });

  it('resolves catalog product_id for a warehouse item strictly vs heuristically', () => {
    const catalog = [
      {
        id: '812',
        barcode: '4780000000012',
        name: { uz: 'Coca-Cola 1.5L', ru: '', en: '' },
        ingredientWarehouseItemIds: [41],
      },
      {
        id: '900',
        barcode: '999999',
        name: { uz: 'Unli mahsulot', ru: '', en: '' },
        ingredientWarehouseItemIds: [77],
      },
      {
        id: '901',
        barcode: '',
        name: { uz: 'Boshqa mahsulot', ru: '', en: '' },
        ingredientWarehouseItemIds: [77],
      },
    ];

    assert.equal(
      resolveWarehouseLinkedProductId(
        { id: '41', warehouseItemId: 41, name: 'Coca-Cola 1.5L' },
        catalog,
        { requireSingleDirectLink: true }
      ),
      812
    );

    // Multi-product shared warehouse item returns null when requireSingleDirectLink=true
    assert.equal(
      resolveWarehouseLinkedProductId(
        { id: '77', warehouseItemId: 77, name: 'Un' },
        catalog,
        { requireSingleDirectLink: true }
      ),
      null
    );

    // Heuristic barcode match works for preselecting in intake screen
    assert.equal(
      resolveWarehouseLinkedProductId(
        { id: '55', warehouseItemId: 55, barcode: '4780000000012', name: 'Cola' },
        catalog,
        { allowHeuristicFallback: true }
      ),
      812
    );
  });
});

