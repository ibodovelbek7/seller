# Seller: mahsulotlar bilan ishlash (API)

Manba: `IbodovElbek/taxi_back_python_fast_api`, commit `b3c9604` (2026-12-12 holati).
Asosiy fayllar: `app/commerce/routers/products.py`, `app/commerce/routers/stores.py`,
`app/api/seller_sets.py`, `app/api/seller_warehouse.py`, `app/commerce/schemas.py`,
`app/commerce/services.py` (`ProductService`), `app/commerce/staff_service.py`.

Kategoriyalar, menyu bo'limlari va atributlar alohida faylda: [SELLER_CATEGORIES_API.md](SELLER_CATEGORIES_API.md).

---

## 0. Umumiy qoidalar

| Narsa | Qiymat |
|---|---|
| Base URL | `{HOST}/api/v1` |
| Auth | `Authorization: Bearer <access_token>` |
| Rol | Ko'pchilik endpointlar `get_current_seller_or_admin`: `SELLER`, `ADMIN`, `SUPER_ADMIN`. Seller faqat **o'z do'koni** (`store.owner_user_id == user.id`) mahsulotlari bilan ishlaydi |
| Til | `Accept-Language: uz \| ru \| en` (yoki `X-Language`, `?lang=`). Javobdagi `name`, `description` shu tilga tarjima qilinadi |
| Ko'p tilli maydonlar | `{"uz": "...", "ru": "...", "en": "..."}` — kamida bitta til. Slug `uz` dan (bo'lmasa birinchi tildan) yasaladi |
| Muvaffaqiyatli javob | Commerce endpointlari **konvertsiz** (to'g'ridan-to'g'ri obyekt/ro'yxat) qaytaradi. Faqat `/stores/{store_id}/warehouse/*` va `/stores/{store_id}/moderation/*` `{"success": true, "data": ...}` qaytaradi |

### Xato formati

`HTTPException` uchun:
```json
{ "success": false, "error": "store_not_found", "detail": "store_not_found", "message": "store_not_found", "status_code": 404 }
```
Pydantic validatsiya xatosi (422) qisqartirilgan:
```json
{ "success": false, "error": "invalid_price", "status_code": 422 }
```
(`error` = `invalid_<birinchi xato maydon nomi>`; xabarda `name` so'zi bo'lsa `invalid_full_name` chiqishi mumkin — backenddagi umumiy handler shunday.)

### Moderatsiya (muhim)

| Harakat | Seller uchun natija |
|---|---|
| `POST /commerce/products` | har doim `moderation_status = "pending"`, adminlarga bildirishnoma ketadi |
| `POST /commerce/products/from-master` | `approved` (darhol ko'rinadi). Faqat `custom_name` / `custom_description` / `custom_image_url` yuborilsa `pending` |
| `PUT /commerce/products/{id}` | Faqat quyidagilar o'zgarsa qayta `pending` bo'ladi: rasm/galereya, nom, tavsif, narx, chegirma, sotuv birligi (`sale_unit`/`quantity_step`/`min_quantity`), kategoriya, `product_type`, mavjudlik (`availability_*`), komissiya. Boshqalari (shtrix-kod, MXIK, ozuqa qiymati, og'irlik, yetkazish parametrlari, ingredientlar, atributlar, variatsiyalar) moderatsiyasiz saqlanadi |
| Admin yaratsa | darhol `approved` |

Mijozga faqat `is_active = true` va `moderation_status = "approved"` mahsulotlar ko'rinadi.
Seller o'zgarishlar tarixini `GET /api/v1/stores/{store_id}/moderation/product/{product_id}` orqali ko'radi (5-bo'lim).

---

## 1. Seller qila oladigan harakatlar (qisqa jadval)

| # | Harakat | Metod va yo'l | Body turi |
|---|---|---|---|
| 1 | Do'kon mahsulotlari ro'yxati (barchasi, nofaollar ham) | `GET /commerce/seller/stores/{slug}/products` | query |
| 2 | Do'kon sahifasi (seller ko'rinishi, moderatsiya holatlari bilan) | `GET /commerce/seller/stores/{slug}/detail-page` | query |
| 3 | Bitta mahsulot (tahrirlash formasi uchun) | `GET /commerce/seller/products/{product_id}` | — |
| 4 | Yangi mahsulot yaratish | `POST /commerce/products` | multipart |
| 5 | Master katalogdan qidirish | `GET /commerce/master-products` | query |
| 6 | Master mahsulotni shtrix-kod bilan topish | `GET /commerce/master-products/barcode/{barcode}` | — |
| 7 | Master mahsulot tafsiloti | `GET /commerce/master-products/{master_id}` | — |
| 8 | Master katalogdan bittasini qo'shish | `POST /commerce/products/from-master` | JSON |
| 9 | Master katalogdan ko'pini qo'shish (≤100) | `POST /commerce/products/from-master/bulk` | JSON |
| 10 | Mahsulotni tahrirlash | `PUT /commerce/products/{product_id}` | multipart |
| 11 | Faol/nofaol qilish (aniq qiymat) | `PATCH /commerce/products/{product_id}/status` | JSON |
| 12 | Faol/nofaol almashtirish (toggle) | `POST /commerce/products/{product_id}/toggle-status` | — |
| 13 | Stop-list (sotuvda bor/tugagan) | `PATCH /commerce/seller/products/{product_id}/toggle-stock` | JSON |
| 14 | Variatsiyani faol/nofaol qilish | `PATCH /commerce/seller/variations/{variation_id}/status` | JSON |
| 15 | O'chirish / arxivlash | `DELETE /commerce/products/{id}` yoki `DELETE /commerce/seller/products/{id}` yoki `DELETE /seller/products/{id}` | — |
| 16 | CSV import | `POST /commerce/products/upload-csv` | multipart |
| 17 | CSV eksport | `GET /commerce/products/download-csv?store_id=` | — |
| 18 | "Birga olinadi" tavsiyalari (ko'rish/qo'shish/ko'p qo'shish/o'chirish) | `/commerce/products/{product_id}/recommendations[...]` | JSON |
| 19 | SET (kombo) tanlov guruhlari va variantlari | `/commerce/seller/products/{id}/selection-groups`, `/commerce/seller/selection-groups/*`, `/commerce/seller/selection-options/*` | JSON |
| 20 | Ombor bilan bog'langan "tezkor mahsulot" (yaratish/tahrirlash/o'chirish) | `/stores/{store_id}/warehouse/products[...]` | JSON |
| 21 | Mahsulot moderatsiya tafsiloti | `GET /stores/{store_id}/moderation/product/{product_id}` | — |
| 22 | Mahsulot analitikasi (30 kun) | `GET /commerce/seller/product-analytics?store_id=` | — |

> Barcha yo'llar `/api/v1` bilan boshlanadi. Masalan: `POST /api/v1/commerce/products`.

---

## 2. Mahsulot yaratish — `POST /api/v1/commerce/products`

`Content-Type: multipart/form-data` (JSON emas!). Murakkab maydonlar (`name`, `description`, `attributes`,
`variations`, `ingredients`, `nutrition_info`, `availability_note`) **JSON qatori** sifatida yuboriladi.

### 2.1 Tekshiruvlar tartibi (backend)

1. `name`/`description`/`attributes`/`variations`/`nutrition_info`/`availability_note` JSON parse → xato bo'lsa `400 invalid_json_for_name_description_ingredients_attributes_or_variations`. (`ingredients` noto'g'ri JSON bo'lsa 500 bo'lib ketadi — to'g'ri JSON yuboring.)
2. Rasmlar soni: `image` + `images` > 10 → `400 maximum_10_product_images`.
3. `sale_unit` ∉ {`piece`,`kg`,`liter`} → `422 invalid_sale_unit`. `piece` bo'lsa `quantity_step` majburan `1`, `min_quantity` butun songa (≥1) aylantiriladi.
4. Do'kon: yo'q → `404 store_not_found`; seller egasi emas → `403 not_authorized_to_add_products_to_this_store`; do'kon admin tasdiqlamagan → `400 store_not_verified_by_admin`.
5. Komissiya: `commission_override_type` ∉ {`inherit`,`percent`,`fixed`} → `422 invalid_product_commission_override_type`; `percent`/`fixed` bo'lib qiymat yo'q → `422 product_commission_override_value_required`; qiymat < 0 yoki percent > 100 → `422 invalid_product_commission_override_value`.
6. `menu_category_id` berilgan, lekin topilmasa → `404 menu_category_not_found`. Topilsa do'kon bilan avtomatik bog'lanadi (restoran menyu tablari uchun).
7. `master_product_id` berilgan, topilmasa → `404 master_product_not_found`. Topilsa master galereya rasmlari mahsulotga qo'shiladi.
8. `category_id` **tekshirilmaydi**: mavjud bo'lmasa ham xato bermaydi (breadcrumb bo'sh qoladi). Frontend faqat ro'yxatdan tanlatsin.

### 2.2 Maydonlar

| Maydon | Tur (form) | Majburiy | Default | Izoh |
|---|---|---|---|---|
| `store_id` | int | **ha** | — | o'z do'koni |
| `name` | JSON str | **ha** | — | `{"uz":"Sut 1L","ru":"Молоко 1Л"}` |
| `price` | float | **ha** | — | so'mda; variatsiyasiz mahsulot narxi |
| `category_id` | int | do'kon/market/dorixona uchun | null | umumiy kategoriya daraxtidan **eng pastki (barg)** kategoriya tavsiya etiladi |
| `menu_category_id` | int | restoran uchun | null | Burger, Pizza... (`GET /commerce/menu-categories`) |
| `master_product_id` | int | yo'q | null | master shablonga bog'lash |
| `description` | JSON str | yo'q | null | `{"uz":"..."}` |
| `sale_unit` | str | yo'q | `piece` | `piece` \| `kg` \| `liter` — mijoz qanday miqdorda sotib oladi |
| `quantity_step` | float >0, ≤999 | yo'q | 1.0 | masalan `0.5` kg qadam |
| `min_quantity` | float >0, ≤999 | yo'q | 1.0 | minimal buyurtma miqdori |
| `discount` | float | yo'q | 0 | **foiz** (`final_price = round(price*(1-discount/100))`) |
| `commission_override_type` | str | yo'q | null (`inherit`) | `inherit` \| `percent` \| `fixed` |
| `commission_override_value` | float ≥0 | `percent`/`fixed` da ha | null | percent ≤ 100 |
| `prep_average_time` | int (daqiqa) | yo'q | null | tayyorlash vaqti (restoran) |
| `mxikCode` | str ≤255 | yo'q | null | bo'sh qator → null |
| `product_bar_code` | str | yo'q | null | shtrix-kod |
| `weight` | float | yo'q | null | |
| `unit` | str | yo'q | `g` | tavsifiy birlik (`g`,`kg`,`ml`,`l`,`dona`...) — `sale_unit` dan alohida |
| `calories`, `proteins`, `fats`, `carbohydrates` | float | yo'q | null | |
| `dimensions` | str | yo'q | null | `"10x20x5"` |
| `nutrition_info` | JSON str (obyekt) | yo'q | null | erkin obyekt |
| `temperature_requirement` | str | yo'q | `ambient` | `ambient` \| `hot` \| `cold` (DB enum — boshqa qiymat 500 beradi) |
| `size_category` | str | yo'q | `small` | `small` \| `medium` \| `large` \| `bulky` (DB enum) |
| `is_fragile` | bool | yo'q | false | |
| `requires_drink_holder` | bool | yo'q | false | |
| `max_delivery_time` | int (daqiqa) | yo'q | null | |
| `availability_mode` | str | yo'q | `ready` | `ready` \| `preorder` \| `unavailable` \| `scheduled` |
| `preorder_lead_time` | int (soat) | `preorder` da | null | |
| `available_from` | ISO datetime str | `scheduled` da | null | noto'g'ri format jimgina e'tiborsiz qoldiriladi |
| `availability_note` | JSON str | yo'q | null | `{"uz":"Faqat dam olish kunlari"}` |
| `product_type` | str | yo'q | `normal` | `normal` \| `set` (kombo — 7-bo'lim) |
| `ingredients` | JSON str (ro'yxat) | yo'q | `[]` | ombor tarkibi: `[{"warehouse_item_id": 7, "quantity_required": 0.15}]` |
| `attributes` | JSON str | yo'q | `[]` | 2.3 ga qarang |
| `variations` | JSON str (ro'yxat) | yo'q | `[]` | 2.4 ga qarang |
| `image` | fayl | yo'q | — | asosiy rasm (birinchi bo'lib galereyaga) |
| `images` | fayl[] | yo'q | — | galereya; `image` bilan jami ≤ 10 |
| `video` | fayl | yo'q | — | |
| `variation_images` | fayl[] | yo'q | — | variatsiya `image_index` bo'yicha bog'lanadi |

`sku`, `image_url`, `image_urls`, `video_url` — sxemada bor, lekin bu endpoint formadan qabul **qilmaydi**.

### 2.3 `attributes` — 3 shakl (variatsiya `attribute_terms` ham shu)

```jsonc
[12, 15, 31]                                                        // 1) AttributeTerm ID lari
[{"definition_name": "Brend", "term_name": "Nestle"}]              // 2) nomi bilan — yo'q bo'lsa definition va term AVTOMATIK YARATILADI
[{"definition_name": "Rang", "term_name": {"uz":"Qizil","ru":"Красный","en":"Red"}}]
{"3": ["qizil", "kok"]}                                             // 3) definition_id -> term slug lar (topilmaganlari tashlab yuboriladi)
```
Tavsiya: avval `GET /commerce/attributes/definitions` bilan mavjud definition/termlarni olib, ID (1-shakl) yuboring —
2-shakl tasodifan dublikat atributlar yaratadi.

### 2.4 `variations` (har bir element = `ProductVariationCreate`)

| Maydon | Tur | Majburiy | Izoh |
|---|---|---|---|
| `price` | float | **ha** | variatsiya narxi |
| `attribute_terms` | 2.3 dagi shakllardan biri | **ha** | masalan `[{"definition_name":"Hajm","term_name":"Katta"}]` |
| `discount` | float | yo'q (0) | foiz |
| `sku` | str | yo'q | |
| `image_index` | int | yo'q | `variation_images[image_index]` fayli; berilmasa variatsiya tartib raqami ishlatiladi |
| `image_url` | str | yo'q | tayyor URL |
| `weight`, `calories` | float | yo'q | |
| `unit` | str | yo'q (`g`) | |
| `dimensions` | str | yo'q | |

### 2.5 Misollar

**Restoran taomi (variatsiya + ombor tarkibi):**
```bash
curl -X POST "$HOST/api/v1/commerce/products" \
  -H "Authorization: Bearer $TOKEN" -H "Accept-Language: uz" \
  -F store_id=12 -F menu_category_id=5 \
  -F 'name={"uz":"Lavash","ru":"Лаваш","en":"Lavash"}' \
  -F 'description={"uz":"Tovuqli lavash"}' \
  -F price=32000 -F prep_average_time=15 -F temperature_requirement=hot \
  -F 'ingredients=[{"warehouse_item_id":7,"quantity_required":0.15}]' \
  -F 'variations=[{"price":32000,"attribute_terms":[{"definition_name":"Hajm","term_name":"Standart"}]},{"price":38000,"image_index":0,"attribute_terms":[{"definition_name":"Hajm","term_name":"Katta"}]}]' \
  -F image=@lavash.jpg -F variation_images=@lavash_big.jpg
```

**Market / do'kon mahsuloti (shtrix-kod, kg da sotish):**
```bash
curl -X POST "$HOST/api/v1/commerce/products" \
  -H "Authorization: Bearer $TOKEN" \
  -F store_id=15 -F category_id=42 \
  -F 'name={"uz":"Pomidor","ru":"Помидор"}' -F price=18000 \
  -F sale_unit=kg -F quantity_step=0.5 -F min_quantity=0.5 \
  -F product_bar_code=2000000000017 -F mxikCode=07020000001000000 \
  -F temperature_requirement=cold -F size_category=medium \
  -F 'attributes=[{"definition_name":"Mamlakat","term_name":"O‘zbekiston"}]' \
  -F images=@pomidor1.jpg -F images=@pomidor2.jpg
```

### 2.6 Javob — `201 Created`, `ProductResponse`

```json
{
  "id": 501, "product_slug": "pomidor", "name": "Pomidor", "description": null,
  "store": {"id": 15, "name": "...", "slug": "..."},
  "category_id": 42, "menu_category_id": null, "master_product_id": null,
  "category_breadcrumb": [{"id": 1, "name": "Oziq-ovqat", "slug": "..."}, {"id": 42, "name": "Sabzavotlar", "slug": "..."}],
  "price": 18000, "discount": 0, "final_price": 18000,
  "sale_unit": "kg", "quantity_step": 0.5, "min_quantity": 0.5,
  "commission_override_type": "inherit", "commission_override_value": null,
  "mxikCode": "07020000001000000", "product_bar_code": "2000000000017",
  "weight": null, "unit": "g", "calories": null, "proteins": null, "fats": null, "carbohydrates": null,
  "dimensions": null, "nutrition_info": null,
  "temperature_requirement": "cold", "size_category": "medium", "is_fragile": false,
  "requires_drink_holder": false, "max_delivery_time": null, "prep_average_time": null,
  "availability_mode": "ready", "preorder_lead_time": null, "available_from": null, "availability_note": null,
  "image_url": "https://.../products/images/a.jpg", "image_urls": ["https://.../a.jpg", "https://.../b.jpg"], "video_url": null,
  "current_quantity": 9999.0, "is_available": true,
  "rate": 0, "review_count": 0, "sales_count": 0, "is_featured": false,
  "has_variations": false, "is_in_cart": false, "cart_quantity": 0, "cart_variation_ids": [],
  "ingredients": [], "product_type": "normal", "selection_groups": [],
  "moderation_status": "pending", "rejection_reason": null, "moderated_at": null
}
```
`current_quantity`: ingredient (ombor) ulanmagan mahsulot uchun `9999` (cheksiz). Ulangan bo'lsa ombor qoldig'idan
hisoblanadi (bir nechta ingredientda eng kami). `is_available` = `in_stock` va (ingredientsiz yoki `current_quantity > 0`).

---

## 3. Master katalog (tayyor shablonlar)

Seller o'zi to'ldirmasdan, admin tayyorlagan katalogdan mahsulot qo'shadi. Master katalogni faqat admin yaratadi/tahrirlaydi.

### 3.1 Qidirish — `GET /commerce/master-products`

| Query | Tur | Default | Izoh |
|---|---|---|---|
| `search` | str | — | uz/ru/en nom, shtrix-kod, brend bo'yicha |
| `category_id` | int | — | |
| `menu_category_id` | int | — | |
| `is_shops` / `is_restaurant` | bool | — | do'kon turi bo'yicha |
| `brand` | str | — | |
| `is_active` | bool | true | |
| `page` | int ≥1 | 1 | |
| `limit` | int 1..100 | 20 | |

Javob:
```json
{ "total": 120, "page": 1, "limit": 20, "pages": 6,
  "items": [ { "id": 7, "name": "Coca-Cola 1.5L", "raw_name": {"uz": "...", "ru": "..."},
    "description": "...", "raw_description": {...}, "category_id": 42, "category_name": "Ichimliklar",
    "menu_category_id": null, "menu_category_name": null, "is_shops": true, "is_restaurant": false,
    "mxikCode": "...", "product_bar_code": "4780000000001", "brand": "Coca-Cola",
    "weight": 1500, "unit": "ml", "calories": null, "proteins": null, "fats": null, "carbohydrates": null,
    "dimensions": null, "temperature_requirement": "ambient", "size_category": "small",
    "is_fragile": false, "requires_drink_holder": false, "max_delivery_time": null,
    "image_url": "...", "image_urls": ["..."], "video_url": null, "is_active": true } ] }
```

### 3.2 Shtrix-kod bilan topish — `GET /commerce/master-products/barcode/{barcode}`
`200 MasterProductResponse` yoki `404 master_product_not_found_with_barcode`. Skanerdan keyin formani avtomatik to'ldirish uchun.

### 3.3 Bitta master — `GET /commerce/master-products/{master_id}` → `MasterProductResponse`.

### 3.4 Bittasini do'konga qo'shish — `POST /commerce/products/from-master` (JSON)

| Maydon | Tur | Majburiy | Izoh |
|---|---|---|---|
| `master_product_id` | int | **ha** | |
| `store_id` | int | **ha** | |
| `price` | float | **ha** | seller narxi (bu endpointda >0 tekshirilmaydi) |
| `discount` | float | yo'q (0) | foiz |
| `menu_category_id` | int | yo'q | berilmasa masterdagisi |
| `prep_average_time` | int | yo'q | |
| `in_stock` | bool | yo'q (true) | |
| `is_featured` | bool | yo'q (false) | |
| `mxikCode` | str ≤255 | yo'q | yuborilsa (hatto null) masternikini almashtiradi |
| `custom_name` | `{"uz":..}` | yo'q | ⚠️ yuborilsa moderatsiyaga tushadi |
| `custom_description` | `{"uz":..}` | yo'q | ⚠️ moderatsiya |
| `custom_image_url` | str | yo'q | ⚠️ moderatsiya |
| `custom_bar_code` | str | yo'q | moderatsiya talab qilmaydi |

Kategoriya, nom, tavsif, rasmlar, video, ozuqa qiymati, og'irlik, yetkazish parametrlari masterdan nusxalanadi.
`sale_unit` har doim `piece`. Javob: `201 ProductResponse`.
Xatolar: `404 store_not_found`, `403 not_authorized_to_add_products_to_this_store`, `400 store_not_verified_by_admin`, `404 master_product_not_found`.

```json
{ "master_product_id": 7, "store_id": 15, "price": 16000, "discount": 0, "in_stock": true }
```

### 3.5 Ko'pini qo'shish — `POST /commerce/products/from-master/bulk` (JSON, bitta tranzaksiya)

```json
{ "store_id": 15,
  "products": [
    { "master_product_id": 7, "store_id": 15, "price": 16000 },
    { "master_product_id": 9, "store_id": 15, "price": 9000, "discount": 10 }
  ] }
```
Qoidalar: `products` bo'sh bo'lmasin, ≤ 100 ta, hammasida bir xil `store_id` (= tashqi `store_id`), bir master ikki marta bo'lmasin, har bir `price > 0`.
Bittasi xato bo'lsa **hech biri saqlanmaydi** (rollback).
Javob `201`: `{"items": [ProductResponse, ...]}`.
Xatolar: `422` (bo'sh / >100 / turli store), `400 duplicate_master_products_in_request`, `400 store_id_mismatch`, `400 product_price_must_be_positive`, + 3.4 dagilar.

> Kodda shu yo'lga ikkita handler bor; FastAPI birinchisini ishlatadi (yuqoridagi tranzaksion variant, javobi `{"items": [...]}`).

---

## 4. Ro'yxat va tafsilot

### 4.1 `GET /commerce/seller/stores/{slug}/products`
Do'kondagi **barcha** mahsulotlar (nofaol, pending, rejected ham). Faqat do'kon egasi yoki admin (`403 not_authorized_to_access_products_of_this_store`).

| Query | Tur | Default |
|---|---|---|
| `q` | str | nom, shtrix-kod yoki slug bo'yicha qidiruv |
| `category_slug` | str | kategoriya filtri |
| `skip` | int | 0 |
| `limit` | int 1..500 | 20 |

Javob (`SellerProductListResponse`):
```json
{ "items": [ { "id": 501, "name": "Pomidor", "product_slug": "pomidor", "price": 18000, "discount": 0,
    "final_price": 18000, "sale_unit": "kg", "quantity_step": 0.5, "min_quantity": 0.5,
    "category_id": 42, "master_product_id": null, "image_url": "...", "image_urls": ["..."],
    "is_active": true, "current_quantity": 9999.0, "is_available": true,
    "has_variations": false, "variations_count": 0, "sales_count": 0, "review_count": 0, "rate": 0,
    "product_type": "normal", "availability_mode": "ready",
    "moderation_status": "pending", "rejection_reason": null, "moderated_at": null, "...": "..." } ],
  "categories": [ { "id": 42, "name": "Sabzavotlar", "slug": "sabzavotlar", "image_url": null,
    "is_has_child": false, "is_shops": true, "is_restaurant": false } ],
  "total": 37, "skip": 0, "limit": 20 }
```
`categories` — do'kon mahsulotlarida ishlatilgan kategoriyalar (filtr chiplari uchun).

### 4.2 `GET /commerce/seller/stores/{slug}/detail-page`
Seller ko'rinishidagi do'kon sahifasi: barcha mahsulotlar moderatsiya holati bilan. Query: `category_slug`, `menu_category_id`, `q`, `sort_by` (`most_ordered|price_asc|price_desc`), `skip`, `limit` (≤500).

### 4.3 `GET /commerce/seller/products/{product_id}` — tahrirlash formasi uchun
`SellerProductDetailResponse` — **tarjima qilinmagan** ko'p tilli maydonlar bilan:
```json
{ "id": 501, "store_id": 15, "category_id": 42, "menu_category_id": null,
  "name": {"uz": "Pomidor", "ru": "Помидор"}, "description": null,
  "price": 18000, "discount": 0, "sale_unit": "kg", "quantity_step": 0.5, "min_quantity": 0.5,
  "commission_override_type": "inherit", "commission_override_value": null,
  "product_slug": "pomidor", "image_url": "...", "video_url": null,
  "category_slug": "sabzavotlar", "category_breadcrumb": [...],
  "is_active": true, "current_quantity": 9999.0, "is_available": true,
  "attributes": { "3": [ {"id": 31, "name": "O‘zbekiston", "slug": "ozbekiston", "description": null, "image_url": null} ] },
  "ingredients": [ {"id": 1, "product_id": 501, "warehouse_item_id": 7, "name": "Pomidor (ombor)", "quantity_required": 1} ],
  "variations": [ { "id": 88, "price": 38000, "discount": 0, "sku": null, "image_url": "...", "weight": null,
      "unit": "g", "calories": null, "dimensions": null, "is_active": true,
      "attribute_terms": { "5": [ {"id": 40, "name": "Katta", "slug": "katta"} ] } } ],
  "product_type": "normal", "selection_groups": [],
  "availability_mode": "ready", "preorder_lead_time": null, "available_from": null,
  "availability_note": null, "moderation_status": "approved", "rejection_reason": null, "moderated_at": "..." }
```
`attributes` va `attribute_terms` kaliti = attribute **definition ID**. Tahrirlashda shu obyektni 3-shaklda (`{"3": ["ozbekiston"]}`) qaytarib yuborish mumkin.

---

## 5. Tahrirlash — `PUT /commerce/products/{product_id}`

`multipart/form-data`. **Qisman yangilash**: yuborilmagan (yoki bo'sh) maydon o'zgarmaydi. Maydonlar 2.2 bilan bir xil
(`store_id`, `master_product_id` yo'q), qo'shimcha:

| Maydon | Izoh |
|---|---|
| `image_urls` | JSON str: **saqlab qolinadigan** galereya URL lari ro'yxati. Yuborilsa galereya shu ro'yxat + yangi yuklangan `images` bo'ladi; ro'yxatda yo'q eski rasmlar olib tashlanadi. Birinchisi asosiy rasm bo'ladi (agar yangi `image` yuklanmasa). Noto'g'ri JSON → `400 invalid_json_for_image_urls`; ro'yxat emas → `400 image_urls_must_be_a_list_of_strings` |
| `image` / `images` | yangi fayllar; `image` + `images` + `image_urls` jami ≤ 10 |
| `attributes` | yuborilsa mahsulot atributlari **to'liq almashtiriladi** |
| `ingredients` | yuborilsa ingredientlar **to'liq almashtiriladi** |
| `variations` | yuborilsa **sinxronlash**: `id` li element yangilanadi, `id` siz element yangi yaratiladi, ro'yxatda yo'q eski variatsiyalar **o'chiriladi**. Har elementda `price` va `attribute_terms` majburiy, `is_active` ixtiyoriy |
| `mxikCode` | formada maydon bo'lsa qo'llanadi; bo'sh qator → null (tozalash) |

Cheklovlar (kod shunday ishlaydi):
- `category_id`, `product_bar_code`, `description` va boshqalarni bo'sh qilib **tozalab bo'lmaydi** (null filtrlanadi).
- `availability_mode` `ready`/`unavailable` ga o'tsa `preorder_lead_time` va `available_from` avtomatik tozalanadi (agar o'zlari yuborilmasa).
- `sale_unit=piece` bo'lsa `quantity_step=1`, `min_quantity` butun son.

Xatolar: `404 product_not_found`, `403 not_authorized_to_update_this_product`, `404 menu_category_not_found`, `422 invalid_sale_unit`, komissiya xatolari (2.1), rasm xatolari.
Javob: `200 ProductResponse`. Moderatsiyaga tushgan bo'lsa `moderation_status: "pending"` (0-bo'limdagi ro'yxat).

```bash
curl -X PUT "$HOST/api/v1/commerce/products/501" -H "Authorization: Bearer $TOKEN" \
  -F price=19000 -F discount=5 \
  -F 'image_urls=["https://.../a.jpg"]' -F images=@new.jpg
```

### 5.1 Moderatsiya tafsiloti — `GET /api/v1/stores/{store_id}/moderation/product/{product_id}`
`store_id` — raqam yoki do'kon UUID. Javob `{"success": true, "data": {"kind": "product", "id", "title", "image_url", "status", "rejection_reason", "reviewed_at", "submitted_at", "changes": [{"field", "label", "before", "after"}]}}`.
Do'kon sizniki bo'lmasa `404 STORE_NOT_FOUND`.

---

## 6. Holat, stop-list, o'chirish

### 6.1 `PATCH /commerce/products/{product_id}/status`
Body: `{"is_active": false}` → `{"id": 501, "is_active": false, "success": true}`. Xato: `404 product_not_found`, `403 not_authorized`.

### 6.2 `POST /commerce/products/{product_id}/toggle-status`
Body yo'q, joriy holatni teskarisiga o'zgartiradi. Javob 6.1 bilan bir xil. `403 not_authorized_to_update_this_product`.

### 6.3 Stop-list — `PATCH /commerce/seller/products/{product_id}/toggle-stock`
Body: `{"in_stock": false, "notes": "Tugadi"}` (`in_stock` default true, `notes` ixtiyoriy).
Do'kon egasi, admin yoki `warehouse.edit` huquqli xodim. Har o'zgarish `StaffActionLog` ga yoziladi.
```json
{ "success": true, "product_id": 501, "product_name": "Pomidor", "in_stock": false,
  "message": "'Pomidor' holati 'Tugagan (Stop-list)' ga o'zgartirildi" }
```
Xato: `404 "Mahsulot topilmadi"`, `403 "Sizga ushbu do'kon mahsulotlarini boshqarish huquqi berilmagan"`.
> `is_active` (katalogdan yashirish) va `in_stock` (vaqtincha tugagan) — ikki xil narsa.
> Seller ilovasidagi `quantity`, `current_quantity`, `stock_threshold` kalitlari bu endpointda **e'tiborsiz** qoldiriladi; aniq qoldiq faqat ombor orqali (9-bo'lim).

### 6.4 Variatsiya — `PATCH /commerce/seller/variations/{variation_id}/status`
Body: `{"is_active": false}` → `{"id": 88, "is_active": false, "success": true}`. `404 variation_not_found`, `403 not_authorized`.

### 6.5 O'chirish — `DELETE /commerce/products/{id}` (yoki `/commerce/seller/products/{id}`, yoki `/seller/products/{id}` — faqat SELLER)
- Mahsulot bo'yicha **buyurtma/sotuv bo'lsa → arxivlanadi**: `is_active=false`, `in_stock=false`, slug ga `-archived-<ts>` qo'shiladi, shtrix-kod tozalanadi (qayta ishlatish uchun), savatlardan olib tashlanadi.
  ```json
  {"id": 501, "success": true, "archived": true, "message": "Product archived and removed from store catalog because it has historical orders"}
  ```
- Bo'lmasa → **butunlay o'chiriladi** (variatsiyalar, atributlar, ingredientlar, tavsiyalar, SET guruhlari, sharhlar bilan).
- Huquq: do'kon egasi, admin yoki do'konning faol xodimi. `404 product_not_found`, `404 store_not_found`, `403 not_authorized`.

---

## 7. SET (kombo) mahsulot

1. `POST /commerce/products` bilan `product_type=set` yuboring.
2. Tanlov guruhlarini qo'shing. Barcha endpointlar: faqat do'kon egasi (`get_current_user` + egalik tekshiruvi).

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/commerce/seller/products/{product_id}/selection-groups` | — | `[Group]` |
| POST | `/commerce/seller/products/{product_id}/selection-groups` | `SelectionGroupCreate` | `201 Group` |
| GET | `/commerce/seller/selection-groups/{group_id}` | — | `Group` |
| PATCH | `/commerce/seller/selection-groups/{group_id}` | `SelectionGroupUpdate` | `Group` |
| DELETE | `/commerce/seller/selection-groups/{group_id}` | — | `204` (variantlari bilan) |
| POST | `/commerce/seller/selection-groups/{group_id}/options` | `SelectionOptionCreate` | `201 Option` |
| PATCH | `/commerce/seller/selection-options/{option_id}` | `SelectionOptionUpdate` | `Option` |
| DELETE | `/commerce/seller/selection-options/{option_id}` | — | `204` |
| GET (public) | `/commerce/products/{product_id}/selection-groups` | — | faqat faol guruh/variantlar |

`SelectionGroupCreate`:
```json
{ "name": {"uz": "Ichimlik tanlang"}, "description": null, "required": true,
  "min_selection": 1, "max_selection": 1, "display_order": 0 }
```
(`min_selection ≥ 0`, `max_selection ≥ min_selection`. Update da ham shu + `is_active`.)

`SelectionOptionCreate`:
```json
{ "product_id": 610, "variation_id": null, "quantity": 1, "extra_price": 0, "display_order": 0 }
```
(`quantity ≥ 1`, `extra_price ≥ 0`; variant mahsuloti **shu do'kondan** va faol bo'lishi kerak; variatsiya shu mahsulotniki bo'lishi kerak.)

Option javobi: `{id, group_id, product_id, variation_id, quantity, extra_price, display_order, is_active, product_name, image_url, ...}`.

Xatolar: `404 product_not_found`, `403 you_do_not_own_this_product`, `400 "Product N is not a SET product ..."`,
`404 selection_group_not_found`, `403 you_do_not_own_this_group`, `404 "product_not_found: N"`,
`400 "Option product must belong to the same store as the SET product."`, `409` (dublikat variant),
`404 selection_option_not_found`, `403 you_do_not_own_this_option`, `422` (min/max/quantity/extra_price).

---

## 8. "Birga olinadi" tavsiyalari

| Metod | Yo'l | Body | Javob |
|---|---|---|---|
| GET | `/commerce/products/{product_id}/recommendations?limit=10` (≤20, public) | — | `[{id, recommended_product_id, score, is_manual, name, price, image_url}]` |
| POST | `/commerce/products/{product_id}/recommendations` | `{"recommended_product_id": 610, "is_bidirectional": false}` | `201 {id, product_id, recommended_product_id, score, is_manual, ...}` |
| POST | `/commerce/products/{product_id}/recommendations/bulk` | `{"recommended_product_ids": [610, 611], "is_bidirectional": true}` | `201 {"created": [...], "skipped": [{"recommended_product_id": 611, "reason": "..."}]}` |
| DELETE | `/commerce/products/{product_id}/recommendations/{recommendation_id}` | — | `204` |

`is_bidirectional=true` — teskari tavsiya ham qo'shiladi. Tavsiya mahsuloti shu do'kondan bo'lishi shart.
Xatolar: `400 product_cannot_recommend_itself`, `404 product_not_found`, `403 not_your_product`,
`404 recommended_product_not_found_in_same_store`, `409 recommendation_already_exists`, `404 recommendation_not_found`.
Bulk `skipped.reason`: `duplicate_in_request`, `product_cannot_recommend_itself`, `recommended_product_not_found_in_same_store`, `recommendation_already_exists`.

---

## 9. Ombor bilan bog'liq mahsulot

### 9.1 Tezkor mahsulot (ombor elementi + katalog mahsuloti birga) — `/api/v1/stores/{store_id}/warehouse/products`
Javoblar `{"success": true, "data": ...}`. `store_id` — raqam yoki UUID. Do'kon tasdiqlangan bo'lishi kerak.

`POST /stores/{store_id}/warehouse/products` (JSON, `201`):
| Maydon | Tur | Majburiy | Izoh |
|---|---|---|---|
| `name` | str 1..255 | **ha** | joriy til (`Accept-Language`) uchun nom; omborda unikal |
| `cost_price` | decimal ≥0 | **ha** | tannarx |
| `selling_price` | decimal ≥0 | **ha** | sotuv narxi → `Product.price` |
| `stock_qty` | decimal ≥0 | **ha** | boshlang'ich qoldiq |
| `min_stock_alert` | decimal ≥0 | yo'q (0) | kam qoldiq ogohlantirishi |
| `unit` | `dona` \| `piece` \| `kg` \| `liter` | yo'q (`dona`) | `dona`/`piece` → `sale_unit=piece` |
| `barcode` | str ≤255 | yo'q | |
| `sku` | str ≤128 | yo'q | |
| `category_id` | int | yo'q | |

Ichkarida: `WarehouseItem` + `Product` (ingredient 1:1) yaratiladi, mahsulot moderatsiyaga (`pending`) tushadi.
`PATCH /stores/{store_id}/warehouse/products/{product_id}` — shu maydonlar ixtiyoriy (qoldiq bor paytda `unit` o'zgarmaydi).
`DELETE /stores/{store_id}/warehouse/products/{product_id}` — `204`. Qoldiq 0 bo'lishi kerak; mahsulot o'chirilmaydi, `is_active=false` qilinadi (ombor elementi boshqa faol mahsulotda ishlatilmasa u ham nofaol bo'ladi).
Xato kodlari: `WAREHOUSE_PRODUCT_NAME_EXISTS`, `WAREHOUSE_STORE_NOT_VERIFIED`, `WAREHOUSE_CATEGORY_NOT_FOUND`,
`WAREHOUSE_UNIT_CHANGE_WITH_STOCK`, `WAREHOUSE_STOCK_NOT_ZERO`, `WAREHOUSE_DIRECT_MAPPING_REQUIRED`, `WAREHOUSE_PRODUCT_NOT_FOUND`, `WAREHOUSE_INVALID_REQUEST`.

### 9.2 Ingredient uchun ombor elementlari ro'yxati
`GET /commerce/seller/warehouse-items?store_id=&name=&is_active=&limit=` → `{items:[{id,name,unit,current_quantity,...}], total, ...}`.
Mahsulot formasidagi `ingredients[].warehouse_item_id` shu ro'yxatdan olinadi. Batafsil: `SELLER_APP_API.md` → `warehouse_repository`.

---

## 10. CSV import / eksport

### 10.1 `POST /commerce/products/upload-csv` (multipart: `store_id`, `file`)
- Fayl nomi `.csv` bilan tugashi shart (`400 only_csv_files_are_allowed`), ≤ 5 MB, UTF-8 (bo'lmasa latin-1).
- Ustunlar: `barcode,name,price,description,category,imageUrl` (`storeId`, `quantity` o'qilmaydi).
- `category` — kategoriyaning **uz nomi** (registrsiz). Topilmasa mahsulot kategoriyasiz saqlanadi va ogohlantirish yoziladi.
- `name` majburiy; noto'g'ri `price` → 0. Barcha tillarga bir xil nom yoziladi.
- Import qilingan mahsulotlar `pending` holatda saqlanadi, lekin adminlarga bildirishnoma **ketmaydi**. Variatsiya/atribut/rasm fayli qo'llab-quvvatlanmaydi.
- Javob: `{"success_count": 10, "error_count": 1, "errors": ["Row 3: Name is required"]}`.
- Xatolar: `404 store_not_found`, `403 not_authorized_to_import_products_to_this_store`, `400 store_not_verified_by_admin`.

### 10.2 `GET /commerce/products/download-csv?store_id=15`
`text/csv` fayl: `storeId,product_id,barcode,name,price,description,category,imageUrl` (`price` = chegirmali narx, nom/tavsif uz tilida).
`403 not_authorized_to_export_products_from_this_store`.

---

## 11. Analitika
`GET /commerce/seller/product-analytics?store_id=15` — so'nggi 30 kun sotuvlari va ombor qoldig'i (`SellerProductAnalyticsResponse`).
`store_id` berilmasa sellerning barcha do'konlari.

---

## 12. Do'kon turiga qarab nima yuboriladi

Backend do'kon turiga qarab maydonlarni majburlamaydi; quyidagi kelishuv frontendda:

| | Restoran | Market / Do'kon / Dorixona |
|---|---|---|
| Kategoriya | `menu_category_id` (`GET /commerce/menu-categories`) | `category_id` (`GET /commerce/categories?all_flat=true&is_shops=true`) |
| Variatsiya atributi | `Hajm` (Kichik/Katta) | `Variant`, `Rang`, `O'lcham`... |
| `prep_average_time` | ha | odatda yo'q |
| `ingredients` | porsiya tarkibi | odatda 1:1 (yoki 9.1 tezkor mahsulot) |
| `mxikCode`, `product_bar_code` | kam | ko'p (skaner → 3.2) |
| `sale_unit` | `piece` | `piece` / `kg` / `liter` |
| `temperature_requirement` | ko'pincha `hot` | `ambient` / `cold` |

---

## 13. Eslatmalar (kodda topilgan nozik joylar)

1. `category_id` mavjudligi create/update da tekshirilmaydi.
2. `temperature_requirement`, `size_category`, `availability_mode`, `product_type` — DB enum; ro'yxatdan tashqari qiymat `500 internal_server_error` beradi.
3. `ingredients` noto'g'ri JSON bo'lsa create/update `500` qaytaradi (boshqa JSON maydonlari kabi 400 emas).
4. Seller ilovasidagi `PATCH /commerce/seller/stores/{slug}/products/{id}` va `.../stock` yo'llari backendda **yo'q** (`SELLER_APP_API.md` da ⚠️ belgilangan). O'rniga 5, 6.1–6.3 va 9.1 dagi endpointlardan foydalaning.
5. CSV import mahsulotlari `pending` bo'ladi, lekin adminlarga xabar yuborilmaydi — admin ularni o'zi topishi kerak.
