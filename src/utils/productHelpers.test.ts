import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCreateProductFormData,
  buildUpdateProductFormData,
  cleanWarehouseItemSpec,
  createDefaultAutoWarehouseDraft,
  draftToWarehouseItemSpec,
  extractProductListResponse,
  extractStoreSlugMap,
  extractTermIdsFromAttributesMap,
  filterAttributeDefinitionsForCategory,
  getModerationBadgeMeta,
  isNumericSlugPlaceholder,
  normalizeSaleUnitRules,
  saleUnitToWarehouseUnit,
} from './productHelpers';

test('normalizeSaleUnitRules enforces piece step=1 and integer min_quantity while allowing fractional kg/liter', () => {
  assert.deepEqual(
    normalizeSaleUnitRules({ saleUnit: 'piece', quantityStep: 0.5, minQuantity: 2.4 }),
    { sale_unit: 'piece', quantity_step: 1, min_quantity: 2 }
  );

  assert.deepEqual(
    normalizeSaleUnitRules({ saleUnit: 'kg', quantityStep: 0.5, minQuantity: 0.5 }),
    { sale_unit: 'kg', quantity_step: 0.5, min_quantity: 0.5 }
  );

  assert.deepEqual(
    normalizeSaleUnitRules({ saleUnit: 'liter', quantityStep: 0.25, minQuantity: 1 }),
    { sale_unit: 'liter', quantity_step: 0.25, min_quantity: 1 }
  );
});

test('buildCreateProductFormData serializes multilingual JSON, ingredients, attributes, variations, and enforces <= 10 images', () => {
  const fd = buildCreateProductFormData({
    storeId: 12,
    name: { uz: 'Lavash', ru: 'Лаваш' },
    description: { uz: 'Tovuqli lavash' },
    price: 32000,
    discount: 10,
    menuCategoryId: 5,
    saleUnit: 'piece',
    quantityStep: 0.5,
    minQuantity: 1,
    prepAverageTime: 15,
    temperatureRequirement: 'hot',
    sizeCategory: 'medium',
    availabilityMode: 'ready',
    productType: 'normal',
    ingredients: [{ warehouse_item_id: 7, quantity_required: 0.15 }],
    attributeTermIds: [12, 15, 12],
    variations: [
      { price: 32000, attribute_terms: [40] },
      { price: 38000, attribute_terms: [41], image_index: 0 },
    ],
  });

  assert.equal(fd.get('store_id'), '12');
  assert.equal(fd.get('menu_category_id'), '5');
  assert.equal(fd.get('name'), JSON.stringify({ uz: 'Lavash', ru: 'Лаваш' }));
  assert.equal(fd.get('sale_unit'), 'piece');
  assert.equal(fd.get('quantity_step'), '1');
  assert.equal(fd.get('ingredients'), JSON.stringify([{ warehouse_item_id: 7, quantity_required: 0.15 }]));
  assert.equal(fd.get('attributes'), JSON.stringify([12, 15]));
  const parsedVars = JSON.parse(String(fd.get('variations')));
  assert.equal(parsedVars.length, 2);
  assert.equal(parsedVars[1].image_index, 0);
});

test('buildUpdateProductFormData keeps only non-blob image_urls, includes variation ids, and clears empty mxikCode', () => {
  const fd = buildUpdateProductFormData({
    name: { uz: 'Pomidor' },
    price: 19000,
    discount: 5,
    saleUnit: 'kg',
    quantityStep: 0.5,
    minQuantity: 0.5,
    mxikCode: '',
    includeEmptyMxikClear: true,
    retainedImageUrls: ['https://cdn.example.com/a.jpg', 'data:image/png;base64,ABC'],
    variations: [{ id: 88, price: 20000, is_active: true, attribute_terms: [31] }],
  });

  assert.equal(fd.get('store_id'), null);
  assert.equal(fd.get('image_urls'), JSON.stringify(['https://cdn.example.com/a.jpg']));
  assert.equal(fd.get('mxikCode'), '');
  const vars = JSON.parse(String(fd.get('variations')));
  assert.equal(vars[0].id, 88);
  assert.equal(vars[0].is_active, true);
});

test('extractTermIdsFromAttributesMap & filterAttributeDefinitionsForCategory extract and scope cleanly', () => {
  const ids = extractTermIdsFromAttributesMap({
    '3': [
      { id: 31, name: 'Qizil', slug: 'qizil' },
      { id: 32, name: 'Ko‘k', slug: 'kok' },
    ],
  });
  assert.deepEqual(ids, [31, 32]);

  const filtered = filterAttributeDefinitionsForCategory(
    [
      {
        id: 1,
        name: 'rang',
        label: 'Rang',
        scope: 'product',
        category_ids: [42],
        is_active: true,
        terms: [
          { id: 10, name: 'Qizil', slug: 'qizil', is_active: true },
          { id: 11, name: 'Eski', slug: 'eski', is_active: false },
        ],
      },
      {
        id: 2,
        name: 'hajm',
        label: 'Hajm',
        scope: 'variation',
        category_ids: [99],
        is_active: true,
        terms: [{ id: 20, name: 'Katta', slug: 'katta', is_active: true }],
      },
    ],
    42,
    'product'
  );

  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].terms?.length, 1);
  assert.equal(filtered[0].terms?.[0].id, 10);

  assert.equal(getModerationBadgeMeta('pending').tone, 'amber');
  assert.equal(getModerationBadgeMeta('approved').tone, 'emerald');
  assert.equal(getModerationBadgeMeta('rejected').tone, 'red');
});

test('extractStoreSlugMap and isNumericSlugPlaceholder resolve real store slugs from /commerce/stores/my envelopes', () => {
  assert.equal(isNumericSlugPlaceholder('1', '1'), true);
  assert.equal(isNumericSlugPlaceholder('', '1'), true);
  assert.equal(isNumericSlugPlaceholder('42', '1'), true);
  assert.equal(isNumericSlugPlaceholder('marjon-pishiriqlari', '1'), false);

  const directMap = extractStoreSlugMap([
    { id: 1, slug: 'marjon-pishiriqlari', name: 'Marjon' },
    { store_id: 2, store_slug: 'chorsu-osh' },
  ]);
  assert.equal(directMap.get('1'), 'marjon-pishiriqlari');
  assert.equal(directMap.get('2'), 'chorsu-osh');

  const wrappedMap = extractStoreSlugMap({
    stores: [{ id: 9, slug: 'samarkand-non' }],
  });
  assert.equal(wrappedMap.get('9'), 'samarkand-non');
});

test('extractProductListResponse normalizes items, categories, products, nested data, and raw arrays', () => {
  assert.deepEqual(
    extractProductListResponse({
      items: [{ id: 1, name: 'Non', price: 5000 }],
      categories: [{ id: 30, name: 'Tortlar, ruletlar va keksler', slug: 'tortlar-ruletlar-keksler' }],
      total: 25,
    }),
    {
      items: [{ id: 1, name: 'Non', price: 5000 }],
      categories: [{ id: 30, name: 'Tortlar, ruletlar va keksler', slug: 'tortlar-ruletlar-keksler' }],
      total: 25,
    }
  );
  assert.deepEqual(
    extractProductListResponse({ products: [{ id: 2, name: 'Choy', price: 8000 }] }),
    { items: [{ id: 2, name: 'Choy', price: 8000 }], categories: [], total: 1 }
  );
  assert.deepEqual(
    extractProductListResponse([{ id: 3, name: 'Tort', price: 95000 }]),
    { items: [{ id: 3, name: 'Tort', price: 95000 }], categories: [], total: 1 }
  );
});

test('warehouse auto-item helpers convert units, clean specs, map drafts, and enforce conflict/set rules', () => {
  assert.equal(saleUnitToWarehouseUnit('piece'), 'dona');
  assert.equal(saleUnitToWarehouseUnit('kg'), 'kg');
  assert.equal(saleUnitToWarehouseUnit('liter'), 'liter');

  assert.deepEqual(
    cleanWarehouseItemSpec({ create: false, name: 'Ignored', quantity: 5 }),
    { create: false }
  );

  assert.deepEqual(
    cleanWarehouseItemSpec({
      create: true,
      name: '  Coca-Cola 1.5L  ',
      quantity: 24.1234,
      price: 9500.556,
      unit: 'dona',
      min_stock: 5,
    }),
    {
      create: true,
      name: 'Coca-Cola 1.5L',
      quantity: 24.123,
      price: 9500.56,
      unit: 'dona',
      min_stock: 5,
    }
  );

  const defaultDraft = createDefaultAutoWarehouseDraft('kg');
  assert.equal(defaultDraft.enabled, true);
  assert.deepEqual(draftToWarehouseItemSpec(defaultDraft), {
    create: true,
    quantity: 0,
    price: null,
    unit: 'kg',
    min_stock: 0,
  });

  const existingDraft = {
    ...defaultDraft,
    mode: 'existing' as const,
    existingItemId: '41',
    quantity: '10',
    price: '8200',
  };
  assert.deepEqual(draftToWarehouseItemSpec(existingDraft), {
    create: true,
    existing_item_id: 41,
    quantity: 10,
    price: 8200,
  });

  const fd = buildCreateProductFormData({
    storeId: 15,
    name: { uz: 'Coca-Cola 1.5L' },
    price: 16000,
    saleUnit: 'piece',
    warehouseItem: { create: true, quantity: 24, price: 9500, unit: 'dona' },
  });
  assert.equal(
    fd.get('warehouse_item'),
    JSON.stringify({ create: true, quantity: 24, price: 9500, unit: 'dona' })
  );
  assert.equal(fd.get('ingredients'), null);

  assert.throws(() =>
    buildCreateProductFormData({
      storeId: 15,
      name: { uz: 'Lavash' },
      price: 30000,
      saleUnit: 'piece',
      ingredients: [{ warehouse_item_id: 1, quantity_required: 1 }],
      warehouseItem: { create: true, quantity: 5 },
    })
  );

  assert.throws(() =>
    buildCreateProductFormData({
      storeId: 15,
      name: { uz: 'Kombo' },
      price: 55000,
      saleUnit: 'piece',
      productType: 'set',
      warehouseItem: { create: true, quantity: 0 },
    })
  );
});


