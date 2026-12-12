# Avtomatik ombor elementi (warehouse item) — API kontrakt

> Backend: `IbodovElbek/taxi_back_python_fast_api` (branch `feat/warehouse-auto-items`). Flutter: `seller_app_stitch`.
> Holat: **v1, 2026-12-12**. O'zgarsa shu fayl yangilanadi va "O'zgarishlar" bo'limiga yoziladi.

## 0. Maqsad

1. Seller mahsulot yaratayotganda (oddiy yaratish yoki master katalogdan qo'shish, bitta va ko'p) "Ombor elementi
   ham avtomatik yaratilsinmi?" deb so'raladi. "Ha" bo'lsa: ombor elementi yaratiladi (yoki mavjudi topiladi) va
   mahsulotga **ingredient** sifatida `quantity_required = 1` bilan bog'lanadi (1 dona mahsulot = 1 birlik ombor elementi).
   Seller shu yerning o'zida elementning nomi, rasmi, boshlang'ich miqdori, tannarxi va o'lchov birligini belgilaydi.
2. Ombor sahifasida: ingredienti yo'q mahsulotlar ro'yxati va ularga ommaviy "avtomatik ombor elementi yaratib bog'lash".

Hammasi **bitta tranzaksiya**: mahsulot + ombor elementi + boshlang'ich kirim (stock movement) + ingredient bog'lanishi.
Bulk ombor endpointida har bir mahsulot alohida savepoint (biri xato bo'lsa qolganlari saqlanadi).

> ⚠️ Muhim biznes qoida (mavjud kod): ingredienti bor mahsulotning qoldig'i ombor elementidan olinadi. Ombor elementi
> `quantity = 0` bilan bog'lansa, mahsulot onlayn buyurtma/POS'da **"tugagan"** bo'lib qoladi, toki kirim qilinmaguncha.
> UI bu haqda ogohlantirsin (masalan: "Miqdor 0 — mahsulot sotuvda tugagan ko'rinadi").

---

## 1. Umumiy obyektlar

### 1.1 `WarehouseItemSpec` (so'rovda, mahsulot yaratishda)

| Maydon | Tur | Majburiy | Default | Izoh |
|---|---|---|---|---|
| `create` | bool | **ha** | — | `false` bo'lsa hech narsa qilinmaydi (eski xatti-harakat) |
| `name` | string 1..255 | yo'q | mahsulot nomi (`Accept-Language` tili → `uz` → birinchisi) | ombor elementi nomi |
| `image_url` | string ≤2000 | yo'q | mahsulotning asosiy rasmi (`image_url`) | |
| `quantity` | number ≥0 (3 kasr) | yo'q | `0` | boshlang'ich qoldiq; `>0` bo'lsa kirim harakati yoziladi |
| `price` | number ≥0 (2 kasr) | yo'q | `null` | tannarx (1 birlik xarid narxi) → `average_cost`. `null` = tannarx noma'lum |
| `unit` | `"dona"` \| `"piece"` \| `"kg"` \| `"liter"` | yo'q | `sale_unit` dan: `piece→dona`, `kg→kg`, `liter→liter` | |
| `min_stock` | number ≥0 (3 kasr) | yo'q | `0` | kam qoldiq ogohlantirishi |
| `existing_item_id` | int >0 | yo'q | `null` | yangisini yaratmasdan aynan shu elementga bog'lash |

Noma'lum kalitlar taqiqlangan → `422`.

**Mavjud elementni qayta ishlatish (dublikat yaratilmaydi)** — tartib bilan:
1. `existing_item_id` berilgan → shu element (do'kon omboriga tegishli bo'lishi shart, aks holda `404`).
2. Mahsulot shtrix-kodi (`product_bar_code`) bo'lsa va omborda shu `barcode` li element bo'lsa → o'sha.
3. Shu nomli element (katta-kichik harf farqsiz, bo'shliqlar kesilgan) bo'lsa → o'sha.
4. Aks holda yangi element yaratiladi.

Mavjud element topilganda (`status = "linked"`): nofaol bo'lsa faollashtiriladi; `unit`, `name`, `min_stock` **o'zgartirilmaydi**;
rasm yo'q bo'lsa `image_url` qo'yiladi; `quantity > 0` bo'lsa qoldiqqa qo'shiladi va `price` berilgan bo'lsa o'rtacha tannarx
qayta hisoblanadi (`(eski_qoldiq*eski_narx + qty*price) / yangi_qoldiq`).

### 1.2 `WarehouseItemLink` (javobda)

```json
{
  "id": 41,
  "status": "created",            // "created" | "linked"
  "name": "Coca-Cola 1.5L",
  "unit": "dona",
  "image_url": "https://.../cola.jpg",
  "barcode": "4780000000012",
  "current_quantity": 24.0,
  "average_cost": 9500.0,
  "cost_is_known": true,
  "min_stock": 0.0,
  "is_active": true,
  "quantity_added": 24.0,          // shu so'rovda qo'shilgan qoldiq (0 bo'lishi mumkin)
  "quantity_required": 1.0         // ingredient nisbati, har doim 1
}
```

```ts
type WarehouseUnit = "dona" | "piece" | "kg" | "liter";
interface WarehouseItemSpec {
  create: boolean; name?: string; image_url?: string; quantity?: number; price?: number | null;
  unit?: WarehouseUnit; min_stock?: number; existing_item_id?: number;
}
interface WarehouseItemLink {
  id: number; status: "created" | "linked"; name: string; unit: string; image_url: string | null;
  barcode: string | null; current_quantity: number; average_cost: number; cost_is_known: boolean | null;
  min_stock: number; is_active: boolean; quantity_added: number; quantity_required: number;
}
```

---

## 2. Mahsulot yaratish (eski commerce API, xato formati: `{"detail": "<kod>"}`)

Ruxsat: o'zgarishsiz — faqat do'kon egasi (seller) yoki admin.

### 2.1 `POST /api/v1/commerce/products` (multipart/form-data)

Yangi form maydonlari:

| Maydon | Tur | Izoh |
|---|---|---|
| `warehouse_item` | JSON string (`WarehouseItemSpec`) | ixtiyoriy |
| `warehouse_item_image` | fayl | ixtiyoriy; ombor elementi rasmi (S3 ga yuklanadi, `image_url` dan ustun) |

Misol:
```
warehouse_item = {"create": true, "quantity": 24, "price": 9500, "unit": "dona"}
```

Javob `201 ProductResponse` + yangi maydon:
```json
{ "id": 812, "name": "Coca-Cola 1.5L", "...": "...", "warehouse_item": { /* WarehouseItemLink */ } }
```
`warehouse_item` = `null`, agar so'ralmagan bo'lsa. `ingredients` ro'yxatida ham yangi bog'lanish ko'rinadi.

Yangi xatolar:

| HTTP | `detail` | Qachon |
|---|---|---|
| 400 | `invalid_warehouse_item_json` | `warehouse_item` JSON emas |
| 422 | (pydantic ro'yxati) | `warehouse_item` maydonlari noto'g'ri |
| 422 | `warehouse_item_conflicts_with_ingredients` | `create=true` va `ingredients` ham yuborilgan |
| 422 | `warehouse_item_not_allowed_for_set_product` | `product_type = set` |
| 404 | `warehouse_item_not_found` | `existing_item_id` topilmadi / boshqa do'konniki |

### 2.2 `POST /api/v1/commerce/products/from-master` (JSON)

Body'ga ixtiyoriy `warehouse_item: WarehouseItemSpec` qo'shildi. Default nom = mahsulot nomi (`custom_name` yoki master nomi),
default rasm = mahsulot asosiy rasmi (master rasmi), default barcode = `custom_bar_code` yoki master shtrix-kodi.

```json
{ "master_product_id": 7, "store_id": 15, "price": 16000,
  "warehouse_item": { "create": true, "quantity": 12, "price": 11000 } }
```
Javob `201 ProductResponse` + `warehouse_item`. Xatolar: 2.1 dagi `422`/`404` lar.

### 2.3 `POST /api/v1/commerce/products/from-master/bulk` (JSON, bitta tranzaksiya)

- Har bir `products[i]` ga ixtiyoriy `warehouse_item: WarehouseItemSpec`.
- Yangi top-level `warehouse_item_defaults` — barcha mahsulotlar uchun global belgi:

| Maydon | Tur | Default |
|---|---|---|
| `create` | bool | — (majburiy) |
| `quantity` | number ≥0 | 0 |
| `price` | number ≥0 \| null | null |
| `unit` | `WarehouseUnit` | `sale_unit` dan |
| `min_stock` | number ≥0 | 0 |

Qoida: mahsulotda o'z `warehouse_item` bo'lsa — **o'shasi ishlatiladi** (hatto `create:false` bo'lsa ham, ya'ni shu mahsulot uchun o'chiriladi);
bo'lmasa `warehouse_item_defaults` ishlatiladi. Har bir mahsulotning nomi/rasmi o'zidan olinadi.

```json
{ "store_id": 15,
  "warehouse_item_defaults": { "create": true, "quantity": 0 },
  "products": [
    { "master_product_id": 7, "store_id": 15, "price": 16000,
      "warehouse_item": { "create": true, "quantity": 12, "price": 11000 } },
    { "master_product_id": 9, "store_id": 15, "price": 9000 },
    { "master_product_id": 10, "store_id": 15, "price": 5000, "warehouse_item": { "create": false } }
  ] }
```
Javob `201`: `{"items": [ProductResponse + warehouse_item, ...]}` (tartib so'rov bilan bir xil). Biror mahsulot xato bo'lsa — **hammasi bekor** (avvalgidek).

---

## 3. Ombor sahifasi (yangi store-workspace API)

Prefiks: `/api/v1/stores/{store_id}/warehouse` (`store_id` = raqam yoki UUID). Javob `{"success": true, "data": ...}`,
xato `{"success": false, "error": {"code", "message"}}` (lokalizatsiya: `Accept-Language`). Do'kon tasdiqlangan bo'lishi kerak
(`403 WAREHOUSE_STORE_NOT_VERIFIED`).

Ruxsatlar: `GET` → `warehouse.view`; `POST` → `warehouse.edit` (do'kon egasi hammasiga ega; omborchi/menejer xodimlar ham qila oladi —
bu endpoint katalog mahsulotini o'zgartirmaydi, faqat ombor elementi va bog'lanish yaratadi).

### 3.1 `GET /stores/{store_id}/warehouse/products-without-ingredients`

Ingredienti (ombor bog'lanishi) **yo'q** mahsulotlar. `set` (kombo) mahsulotlar kirmaydi.

Query:

| Param | Tur | Default |
|---|---|---|
| `search` | string ≤255 | `""` — nom yoki shtrix-kod bo'yicha |
| `include_inactive` | bool | `false` |
| `page` | int ≥1 | 1 |
| `limit` | int 1..100 | 20 |

Javob `200`:
```json
{ "success": true, "data": {
  "items": [
    { "product_id": 812,
      "name": "Coca-Cola 1.5L",
      "image_url": "https://.../cola.jpg",
      "price": 16000.0,
      "sale_unit": "piece",
      "barcode": "4780000000012",
      "sku": null,
      "category_id": 42,
      "is_active": true,
      "moderation_status": "approved",
      "suggested_item": {
        "name": "Coca-Cola 1.5L",
        "unit": "dona",
        "image_url": "https://.../cola.jpg",
        "barcode": "4780000000012",
        "existing_match": null          // yoki { "id": 41, "name": "...", "unit": "dona", "current_quantity": 3.0, "image_url": null }
      } }
  ],
  "pagination": { "current_page": 1, "total_pages": 3, "total_items": 45, "limit": 20, "has_next": true }
} }
```
`existing_match` bo'lsa — avtomatik yaratishda dublikat emas, shu elementga **bog'lanadi** (UI "Mavjud elementga bog'lanadi" deb ko'rsatsin).

### 3.2 `POST /stores/{store_id}/warehouse/auto-items`

Header: `Idempotency-Key` **majburiy** (16–64 belgi, UUID v4 tavsiya). Bir xil kalit + bir xil body → oldingi javob qaytadi;
bir xil kalit + boshqa body → `409 WAREHOUSE_IDEMPOTENCY_CONFLICT`.

Body:
```json
{
  "product_ids": [812, 813, 820],      // yoki "all": true (ikkalasidan aynan bittasi)
  "all": false,
  "defaults": { "quantity": 0, "price": null, "unit": null, "min_stock": 0 },
  "overrides": [
    { "product_id": 812, "name": "Cola 1.5", "image_url": "https://...", "quantity": 24,
      "price": 9500, "unit": "dona", "min_stock": 5, "existing_item_id": null }
  ]
}
```

| Maydon | Tur | Izoh |
|---|---|---|
| `product_ids` | int[] 1..500, unikal | `all=false` bo'lsa majburiy |
| `all` | bool | `true` → ingredientsiz barcha **faol**, `set` bo'lmagan mahsulotlar (id bo'yicha, bir so'rovda ≤500) |
| `defaults` | obyekt, ixtiyoriy | `quantity`, `price`, `unit`, `min_stock` — overrides'da yo'q maydonlar uchun |
| `overrides` | obyekt[] ≤500, ixtiyoriy | har biri `product_id` + `WarehouseItemSpec` maydonlari (`create` siz). `product_id` lar unikal; `all=false` da `product_ids` ichida bo'lishi kerak |

Validatsiya xatolari: `product_ids` va `all` ikkalasi ham / hech biri → `400 WAREHOUSE_INVALID_REQUEST`; override `product_ids` da yo'q
→ `400 WAREHOUSE_INVALID_REQUEST`; noma'lum kalit / noto'g'ri tur → `422 VALIDATION_ERROR`; header yo'q → `422 VALIDATION_ERROR`.

Javob `201` (qisman muvaffaqiyat ham 201 — natija har bir mahsulot bo'yicha):
```json
{ "success": true, "data": {
  "processed": 3,
  "created_count": 1,
  "linked_count": 1,
  "skipped_count": 1,
  "failed_count": 0,
  "remaining": 0,                     // all=true da: shu so'rovdan keyin hali ingredientsiz qolgan mahsulotlar (500 dan oshsa yana chaqiring)
  "results": [
    { "product_id": 812, "status": "created", "warehouse_item": { /* WarehouseItemLink */ }, "error": null },
    { "product_id": 813, "status": "linked",  "warehouse_item": { /* WarehouseItemLink */ }, "error": null },
    { "product_id": 820, "status": "skipped", "warehouse_item": null,
      "error": { "code": "WAREHOUSE_PRODUCT_HAS_INGREDIENTS", "message": "Mahsulotda allaqachon ombor bog‘lanishi bor" } }
  ]
} }
```

`results[].status`: `created` | `linked` | `skipped` | `failed`.

Har bir mahsulot uchun xato kodlari (`results[].error.code`):

| Kod | status | Ma'nosi |
|---|---|---|
| `WAREHOUSE_PRODUCT_NOT_FOUND` | failed | mahsulot yo'q yoki boshqa do'konniki |
| `WAREHOUSE_PRODUCT_HAS_INGREDIENTS` | skipped | allaqachon ingredienti bor (takroriy chaqiruv xavfsiz) |
| `WAREHOUSE_SET_PRODUCT_NOT_SUPPORTED` | skipped | `set` (kombo) mahsulot |
| `WAREHOUSE_ITEM_NOT_FOUND` | failed | `existing_item_id` topilmadi |
| `WAREHOUSE_INVALID_REQUEST` | failed | boshqa kutilmagan xato (shu mahsulot bekor qilindi, qolganlari saqlandi) |

Kirim harakati: `quantity > 0` bo'lsa `stock_movements` ga `movement_type="in"`, `source="manual"`, izoh `"Opening warehouse stock"` yoziladi
(ombor tarixida/insights'da ko'rinadi).

---

## 4. Boshqa o'zgarishlar

- `commerce.warehouse_items` ga yangi ustunlar: `image_url` (string ≤2000, null), `barcode` (string ≤255, null). Migratsiya: `20261212_02`.
- `GET /api/v1/commerce/seller/warehouse-items` javobidagi har bir elementda endi `image_url` va `barcode` ham bor (null bo'lishi mumkin).
- `POST /stores/{store_id}/warehouse/products` (tezkor mahsulot) endi yaratilgan elementga `barcode` va mahsulot rasmini yozmaydi — o'zgarishsiz qoldi.

## 5. Flutter uchun UI tavsiyalari

- Mahsulot yaratish formasi: "Omborga ham qo'shilsin" switch (default **yoqilgan** tavsiya etiladi). Yoqilganda: nom (prefill = mahsulot nomi),
  rasm (prefill = mahsulot rasmi, o'zgartirish mumkin → `warehouse_item_image`), miqdor, tannarx, birlik (prefill sale_unit dan).
- Master katalogdan ko'p tanlashda: yuqorida global switch (`warehouse_item_defaults.create`), har bir mahsulot kartasida alohida
  "Omborga" checkbox va miqdor/tannarx maydonlari (`products[i].warehouse_item`).
- Ombor sahifasi: "Bog'lanmagan mahsulotlar (N)" banneri → 3.1 ro'yxat (tanlash checkboxlari, har birida miqdor/tannarx tahriri),
  "Hammasiga yaratish" → `all: true`, yoki tanlanganlarga → `product_ids`. Natijada `results` bo'yicha xulosa ko'rsatilsin.
- Har bir bulk bosish uchun yangi `Idempotency-Key`; tarmoq xatosida **o'sha kalit** bilan qayta yuborilsin.

## O'zgarishlar

- v1 (2026-12-12): birinchi versiya.
