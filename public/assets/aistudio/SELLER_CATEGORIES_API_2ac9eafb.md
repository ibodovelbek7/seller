# Seller: kategoriyalar, menyu bo'limlari va atributlar (API)

Manba: `IbodovElbek/taxi_back_python_fast_api`, commit `b3c9604` (2026-12-12).
Fayllar: `app/commerce/routers/catalog.py`, `app/commerce/services.py` (`CategoryService`, `AttributeService`),
`app/commerce/schemas.py`. Mahsulot endpointlari: [SELLER_PRODUCTS_API.md](SELLER_PRODUCTS_API.md).

Barcha yo'llar `/api/v1` bilan boshlanadi. Til: `Accept-Language: uz|ru|en`. O'qish endpointlari token talab qilmaydi.
Muvaffaqiyatli javoblar konvertsiz (to'g'ridan-to'g'ri ro'yxat/obyekt).

---

## 1. Qaysi "kategoriya" qayerda ishlatiladi

Tizimda 4 xil kategoriya bor — adashtirmang:

| Turi | Nima uchun | Seller uni qayerga yuboradi | Kim boshqaradi |
|---|---|---|---|
| **Category** (mahsulot kategoriyasi, daraxt) | Market / do'kon / dorixona mahsulotlari: Oziq-ovqat › Ichimliklar › Gazli | Mahsulotning `category_id` | Admin (texnik jihatdan seller ham — 2.5) |
| **MenuCategory** (menyu bo'limi, tekis ro'yxat) | Restoran menyusi: Burger, Pitsa, Ichimliklar | Mahsulotning `menu_category_id` | Faqat admin |
| **StoreCategory** (do'kon turi) | Do'konning o'zi: Restoran, Market, Dorixona | Do'kon yaratishda | Faqat admin |
| **VenueType** (joy turi) | Restoran/do'kon uslubi: Fast food, Milliy taomlar | Do'kon yaratishda | Faqat admin |

Mahsulot qo'shishda seller faqat **Category** (`category_id`) yoki **MenuCategory** (`menu_category_id`) ni tanlaydi,
hamda **atributlar** (Brend, Rang, Hajm...) ni.

---

## 2. Mahsulot kategoriyalari (Category daraxti)

### 2.1 `GET /commerce/categories` — 4 rejim

| Query | Tur | Ta'siri |
|---|---|---|
| `all_flat` | bool (false) | `true` → **barcha faol** kategoriyalar tekis ro'yxatda, to'liq yo'li bilan. Mahsulot formasidagi tanlov uchun eng qulayi |
| `category_slug` | str | berilsa → shu kategoriya + ajdodlari (breadcrumb) + bolalari |
| `is_root` | bool | faqat ildiz kategoriyalar (hech narsa berilmasa ham shu) |
| `is_shops` | bool | **faqat `all_flat=true` bilan** ishlaydi |
| `is_restaurant` | bool | `all_flat`, ildiz va bolalar ro'yxatida ishlaydi |

**a) Tekis ro'yxat** — `GET /commerce/categories?all_flat=true&is_shops=true` (seller ilovasi shuni ishlatadi):
```json
[
  { "id": 42, "name": "Gazli ichimliklar", "raw_name": {"uz": "Gazli ichimliklar", "ru": "Газированные напитки"},
    "path_name": "Oziq-ovqat > Ichimliklar > Gazli ichimliklar",
    "slug": "gazli-ichimliklar", "parent_id": 17, "is_has_child": false,
    "is_shops": true, "is_restaurant": false, "image_url": null }
]
```
`path_name` bo'yicha alifbo tartibida. Mahsulotga odatda `is_has_child: false` (barg) kategoriya biriktiriladi.

**b) Ildiz** — `GET /commerce/categories` yoki `?is_root=true`:
```json
[ { "id": 1, "name": "Oziq-ovqat", "raw_name": {...}, "slug": "oziq-ovqat", "image_url": "...",
    "description": null, "raw_description": null, "is_active": true, "parent_id": null,
    "product_count": 0, "total_product_count": 320, "child_count": 6, "is_has_child": true,
    "is_shops": true, "is_restaurant": false } ]
```

**c) Daraxt bo'ylab yurish** — `GET /commerce/categories?category_slug=ichimliklar`:
```json
{ "category":  { "id": 17, "name": "Ichimliklar", "raw_name": {...}, "slug": "ichimliklar", "image_url": null,
                 "is_has_child": true, "is_shops": true, "is_restaurant": false },
  "ancestors": [ { "id": 1, "name": "Oziq-ovqat", "slug": "oziq-ovqat", "...": "..." } ],
  "children":  [ { "id": 42, "name": "Gazli ichimliklar", "...": "(b dagi maydonlar)" } ] }
```
Slug topilmasa `404 category_not_found`.

Seller UI uchun tavsiya: bitta qidiruvli ro'yxat kerak bo'lsa (a); bosqichma-bosqich tanlov kerak bo'lsa (b) → (c) → ... `is_has_child=false` gacha.

### 2.2 `GET /commerce/categories/{category_id}`
Bitta kategoriya: `{id, name, slug, image_url, is_has_child, is_shops, is_restaurant, description, parent_id, is_active, product_count, total_product_count, child_count}`. `404 category_not_found`.

### 2.3 `GET /commerce/stores/{store_id}/categories`
Do'kon **sotadigan** kategoriyalar (`store_product_category_pivot` jadvali): `[{id, name, slug, image_url, is_has_child, is_shops, is_restaurant}]`.
⚠️ Bu jadvalga ma'lumot yozadigan API kodda yo'q — ko'p do'konlarda bo'sh qaytishi mumkin. Mahsulot formasi uchun 2.1 (a) ni ishlating.
Seller o'z mahsulotlarida ishlatilgan kategoriyalarni `GET /commerce/seller/stores/{slug}/products` javobidagi `categories` dan oladi.

### 2.4 Mahsulot yaratishda qanday tekshiriladi
- `category_id` mavjudligi **tekshirilmaydi** (noto'g'ri ID → xato yo'q, breadcrumb bo'sh). Faqat ro'yxatdan tanlatish kerak.
- Kategoriya biriktirilsa `category_breadcrumb` (ildizdan bargacha) saqlanadi va `product_count` oshadi.
- Do'kon turi bilan kategoriya mosligi (`is_shops`/`is_restaurant`) backendda **tekshirilmaydi** — frontend filtrlaydi.

### 2.5 Yaratish/tahrirlash/o'chirish (asosan admin uchun)
| Metod | Yo'l | Body |
|---|---|---|
| POST | `/commerce/categories` | multipart: `name`* (JSON str), `description` (JSON str), `parent_id`, `is_active`, `is_shops`, `is_restaurant`, `image` |
| PUT | `/commerce/categories/{id}` | multipart, xuddi shu maydonlar ixtiyoriy |
| DELETE | `/commerce/categories/{id}` | — (bolasi yoki mahsuloti bo'lsa `400 cannot_delete_category_with_subcategories_or_products`) |

⚠️ Bu uch endpoint `get_current_seller_or_admin` bilan himoyalangan va **qo'shimcha rol tekshiruvi yo'q** — ya'ni har qanday seller umumiy
kategoriya daraxtini o'zgartira/o'chira oladi. Seller ilovasida bu tugmalarni ko'rsatmang; backendda admin-only qilish tavsiya etiladi.

---

## 3. Restoran menyu bo'limlari (MenuCategory)

### 3.1 `GET /commerce/menu-categories?is_active=true`
Barcha menyu bo'limlari (`display_order`, keyin `id` bo'yicha):
```json
[ { "id": 5, "name": {"uz": "Lavashlar", "ru": "Лаваши", "en": "Lavash"}, "slug": "lavash",
    "icon_url": "https://...", "display_order": 1, "is_active": true } ]
```
⚠️ `name` bu yerda **tarjima qilinmagan obyekt** — UI tilni o'zi tanlaydi.
`is_active` berilmasa nofaollar ham keladi — seller formasi uchun `is_active=true` yuboring.

### 3.2 `GET /commerce/stores/{store_id}/menu-categories`
Shu do'kon ishlatayotgan faol bo'limlar (shu formatda). Mahsulotga `menu_category_id` berilganda do'kon bilan **avtomatik** bog'lanadi.
`404 store_not_found`.

### 3.3 Yaratish/tahrirlash/o'chirish — faqat admin
`POST/PUT/DELETE /commerce/menu-categories[/{id}]` → seller uchun `403 only_admin_can_create_menu_categories` (va h.k.).

---

## 4. Atributlar (Brend, Rang, Hajm, Variant...)

Atribut = **definition** (masalan "Rang") + uning **term** lari ("Qizil", "Ko'k"). Mahsulotga yoki variatsiyaga termlar biriktiriladi.

### 4.1 `GET /commerce/attributes/definitions?name=&scope=`
| Query | Izoh |
|---|---|
| `name` | aniq nom bo'yicha (masalan `brand`) |
| `scope` | `product` \| `variation` \| `both` (yoki boshqa saqlangan qiymat) |

```json
[ { "id": 3, "name": "rang", "label": "Rang", "label_translations": {"uz": "Rang", "ru": "Цвет"},
    "description": null, "description_translations": null,
    "attribute_type": "select", "is_required": false, "is_searchable": true, "is_filterable": true,
    "display_order": 0, "is_active": true, "category_ids": [42, 43], "scope": "product",
    "terms": [ { "id": 31, "name": "Qizil", "name_translations": {"uz": "Qizil", "ru": "Красный"},
                 "slug": "qizil", "image_url": null, "description": null, "description_translations": null,
                 "parent_id": null, "term_order": 0, "is_active": true } ] } ]
```
Ta'riflar `label` bo'yicha alifbo, termlar nom bo'yicha tartiblangan. ⚠️ Nofaol termlar ham qaytadi — UI `is_active=true` larini ko'rsatsin.
`category_ids` — shu atribut qaysi kategoriyalarga tegishli (frontend tanlangan `category_id` bo'yicha filtrlashi mumkin; backend majburlamaydi).
`is_required` backend tomonidan mahsulot yaratishda tekshirilmaydi.

### 4.2 Mahsulotga qanday yuboriladi
`attributes` (mahsulot) va `variations[].attribute_terms` (variatsiya) — 3 shakl:
```jsonc
[31, 40]                                            // term ID lari (tavsiya)
{"3": ["qizil"], "5": ["katta"]}                   // definition_id -> term slug
[{"definition_name": "Rang", "term_name": "Qizil"}] // nom bilan; yo'q bo'lsa avtomatik yaratiladi
```
Seller tahrir formasini ochganda `GET /commerce/seller/products/{id}` → `attributes: {"<definition_id>": [term...]}` keladi.

### 4.3 Seller yangi atribut/term qo'sha oladi
| Metod | Yo'l | Body | Kim |
|---|---|---|---|
| POST | `/commerce/attributes/definitions` | `{"name": "material", "label": {"uz": "Material", "ru": "Материал"}, "scope": "product"}` (+ `AttributeDefinitionCreate` boshqa maydonlari, lekin faqat `name`, `label`, `scope` ishlatiladi) | seller/admin |
| POST | `/commerce/attributes/terms` | `{"attribute_id": 3, "name": {"uz": "Yashil", "ru": "Зелёный"}}` | seller/admin |
| PUT/DELETE | `/commerce/attributes/definitions/{id}`, `/commerce/attributes/terms/{id}`, `POST /commerce/attributes/bulk-delete` | — | faqat admin |

Ikkalasi ham "bor bo'lsa qaytar, yo'q bo'lsa yarat" (get-or-create) ishlaydi.
Term javobi: `201 {id, name, slug, attribute_id, term_count, price, description, image_url, term_order, is_active}`.
Xatolar: definition topilmasa `404` (xabar matni), definition yaratishda kutilmagan xato `500 "Failed to create attribute definition: ..."`.

---

## 5. Do'kon turlari va joy turlari (ma'lumot uchun)

| Metod | Yo'l | Javob |
|---|---|---|
| GET | `/commerce/store-categories` | `[{id, name (tarjima), slug, icon_url, is_shops, is_restaurant}]` |
| GET | `/commerce/venue-types?store_type=restaurant` | `[{id, name, raw_name, slug, store_type, store_types, icon_url, is_active}]` (`store_type`: `grocery\|pharmacy\|restaurant\|shop`) |

Yaratish/tahrirlash/o'chirish — faqat admin (`403 only_admin_can_*` yoki `403 "Only admin can ... venue types"`).
⚠️ `DELETE /commerce/store-categories/{id}` da admin tekshiruvi **yo'q** — seller ham o'chira oladi (do'konlar ishlatmayotgan bo'lsa). Backendda tuzatish tavsiya etiladi.

---

## 6. Mahsulot formasi uchun tavsiya etilgan oqim

1. Do'kon turini aniqlang (restoran yoki boshqa).
2. **Restoran** → `GET /commerce/menu-categories?is_active=true` → `menu_category_id`.
   **Market/do'kon/dorixona** → `GET /commerce/categories?all_flat=true&is_shops=true` → `is_has_child=false` bo'lganini tanlatib `category_id`.
3. `GET /commerce/attributes/definitions` → tanlangan kategoriyaga mos (`category_ids`) definitionlarni ko'rsatish; termlarni ID bilan yuborish.
4. Ingredient kerak bo'lsa `GET /commerce/seller/warehouse-items?store_id=` → `warehouse_item_id`.
5. Shtrix-kod skanerlansa avval `GET /commerce/master-products/barcode/{barcode}` — topilsa `POST /commerce/products/from-master` (moderatsiyasiz), topilmasa `POST /commerce/products`.
