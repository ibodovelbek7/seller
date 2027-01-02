import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  unitFromPack,
  calculateIntakeLinesTotals,
  extractWarehouseItemsPage,
  formatPaymentMethodLabel,
  getInvoiceStatusMeta,
  mapLegacyWarehouseItemDto,
  linkedCatalogProductIds,
  singleLinkedProductId,
  directLinkFromInsights,
  withLineProduct,
} from './warehouseHelpers';
import type { LegacyWarehouseItemDto } from '../services/warehouseApi';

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

  const catalog = [
    { id: '900', barcode: '4780000000012', name: { uz: 'Cola', ru: '', en: '' }, ingredientWarehouseItemIds: [77] },
    { id: '812', barcode: '', name: { uz: 'Coca-Cola 1.5L', ru: '', en: '' }, ingredientWarehouseItemIds: [41] },
    { id: '901', barcode: '', name: { uz: 'Non', ru: '', en: '' }, ingredientWarehouseItemIds: [77] },
  ];

  it('uses only a recorded single link between a warehouse item and a product', () => {
    assert.equal(singleLinkedProductId({ id: '41', warehouseItemId: 41 }, catalog), 812);
    assert.equal(singleLinkedProductId({ id: '5', linkedProductIds: [812] }, catalog), 812);
  });

  it('reads the links sent with the warehouse list', () => {
    const map = (linked_products: LegacyWarehouseItemDto['linked_products']) =>
      mapLegacyWarehouseItemDto({ id: 9, name: 'Cola', current_quantity: 1, linked_products }, '3');

    const direct = map([{ product_id: 812, price: 12000, is_direct: true }]);
    assert.equal(singleLinkedProductId(direct, []), 812);
    assert.equal(direct.sellingPrice, 12000);

    const recipe = map([{ product_id: 812, price: 12000, is_direct: false }]);
    assert.deepEqual(recipe.linkedProductIds, [812]);
    assert.equal(singleLinkedProductId(recipe, []), null);
    assert.equal(recipe.sellingPrice, undefined);

    assert.equal(map([]).linkedProductIds, undefined);
  });

  it('reads the links of an item analysis from used_in', () => {
    const row = { product_id: 812, name: 'Cola', quantity_required: 1 };
    assert.equal(directLinkFromInsights({ used_in: [row] })?.productId, 812);
    assert.equal(directLinkFromInsights({ used_in: [{ ...row, is_direct: false }] }), null);
    assert.equal(directLinkFromInsights({ used_in: [{ ...row, quantity_required: 2 }] }), null);
    assert.equal(directLinkFromInsights({ used_in: [row, { ...row, product_id: 813 }] }), null);
    assert.equal(directLinkFromInsights({ used_in: [] }), null);
  });

  it('never guesses for an unlinked or an ambiguous warehouse item', () => {
    // 55 has the same name and barcode as product 900, which is also first in the catalogue.
    const unlinked = { id: '55', warehouseItemId: 55, barcode: '4780000000012', name: 'Cola' };
    assert.deepEqual(linkedCatalogProductIds(unlinked, catalog), []);
    assert.equal(singleLinkedProductId(unlinked, catalog), null);
    assert.deepEqual(linkedCatalogProductIds({ id: '77', warehouseItemId: 77 }, catalog), [900, 901]);
    assert.equal(singleLinkedProductId({ id: '77', warehouseItemId: 77 }, catalog), null);
    assert.equal(singleLinkedProductId({ id: '6', linkedProductIds: [812, 900] }, catalog), null);
  });

  it('drops the prices of the previous product when the line gets another one', () => {
    const line = { key: 'a', productId: '1', quantity: 3, costPrice: 9000, sellingPrice: '12000' };
    assert.deepEqual(withLineProduct(line, { id: '2' }), {
      key: 'a', productId: '2', quantity: 3, costPrice: 0, sellingPrice: '',
    });
    assert.deepEqual(withLineProduct(line, { id: '2', costPrice: 500, sellingPrice: 800 }), {
      key: 'a', productId: '2', quantity: 3, costPrice: 500, sellingPrice: '800',
    });
    assert.equal(withLineProduct(line, undefined).productId, '');
  });
});

it('pack price is divided into the price of one unit', () => {
  assert.equal(unitFromPack(130000, 10), 13000);
  assert.equal(unitFromPack(100000, 3), 33333.33);
  assert.equal(unitFromPack(25000, 0.5), 50000);
  assert.equal(unitFromPack(130000, 0), null);
  assert.equal(unitFromPack(Number('x'), 2), null);
});
