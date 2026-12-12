# Seller API — Xarajatlar (Expenses)

> Manba: `IbodovElbek/taxi_back_python_fast_api`, `main` @ `fa354b5` (2026-12-12). Hammasi koddan tekshirildi:
> `app/api/seller_expenses.py`, `app/schemas/seller_expenses.py`, `app/services/seller_expenses.py`,
> `app/services/seller_obligations.py`, `app/services/seller_expense_scheduler.py`, `app/models/seller_expenses.py`,
> `app/services/seller_staff_access.py`, `app/commerce/routers/finance.py`, `app/commerce/schemas.py`, `app/commerce/warehouse_models.py`.
> "Ilovada" ustuni `seller_app_stitch/lib` dagi chaqiruvlar bo'yicha belgilandi.

Umumiy qoidalar (ikki API oilasi, auth, xato formati, pagination) ombor hujjatidagi bilan bir xil: [../seller-warehouse/README.md](../seller-warehouse/README.md). Quyida faqat xarajatlarga xos narsalar.

## 0. Tushunchalar

| Tushuncha | Jadval | Izoh |
|---|---|---|
| **Xarajat** (`StoreExpense`) | `commerce.store_expenses` | Bitta to'lov yozuvi: `title`, `amount`, `expense_date`, `category_id` + eski `category` kodi, `payment_method`, `note`, `receipt_url`, `is_recurring`, `recurring_id`, `staff_id`/`staff_name` (oylik bo'lsa). Yangi va eski API **bitta jadval** bilan ishlaydi. |
| **Kategoriya** (`SellerExpenseCategory`) | `commerce.expense_categories` | Do'kon bo'yicha. 8 ta **asosiy** kategoriya (`legacy_code` bor) birinchi so'rovda avtomatik yaratiladi va o'chirilmaydi. Seller o'z kategoriyalarini qo'sha oladi. `name` — `{uz, ru, en}` JSON. |
| **Takroriy xarajat shabloni** (`RecurringExpense`) | `commerce.recurring_expenses` | `frequency` = `daily/weekly/monthly/yearly`, `next_due_date`, `end_date`, `auto_create`, `is_active`. |
| **Hodisa** (`ExpenseOccurrence`) | `commerce.expense_occurrences` | Shablondan qaysi sana uchun xarajat yaratilganini belgilaydi (`recurring_id + due_date` unikal) — ikki marta yaratilmaydi. |
| **Audit** (`ExpenseAuditLog`) | `commerce.expense_audit_logs` | Kim, qachon, nimani nimaga o'zgartirdi: `changes = { field: { old, new } }`. |

### Asosiy kategoriyalar

| `legacy_code` | uz | ru | en | `icon` | `color` |
|---|---|---|---|---|---|
| `rent` | Ijara | Аренда | Rent | `home_work` | `#059669` |
| `utilities` | Kommunal to'lovlar | Коммунальные услуги | Utilities | `bolt` | `#EAB308` |
| `salary` | Ish haqi | Зарплата | Salary | `badge` | `#8B5CF6` |
| `marketing` | Marketing | Маркетинг | Marketing | `campaign` | `#0EA5E9` |
| `equipment` | Jihozlar | Оборудование | Equipment | `build` | `#64748B` |
| `logistics` | Logistika | Логистика | Logistics | `local_shipping` | `#F97316` |
| `packaging` | Qadoqlash | Упаковка | Packaging | `inventory_2` | `#14B8A6` |
| `other` | Boshqa | Другое | Other | `receipt_long` | `#64748B` |

Seller yaratgan kategoriya bilan qo'shilgan xarajat eski `category` ustuniga `other` bo'lib yoziladi (eski API va P&L uni `other` deb ko'radi).

### Takroriy xarajatlarning ishlashi

- **`auto_create = true`**: fon worker har **60 soniyada** `is_active && auto_create && next_due_date <= bugun` shablonlar uchun xarajat yaratadi (o'tib ketgan har bir sana uchun alohida, bir tikda do'kon bo'yicha maks 100 ta), `next_due_date` ni oldinga suradi. `end_date` dan o'tgan bo'lsa shablon `is_active=false` bo'ladi.
- **`auto_create = false`**: xarajat faqat `POST .../recurring/{id}/pay` bilan yoziladi.
- Sana surilishi: `daily` +1 kun, `weekly` +7 kun, `monthly` keyingi oyning `anchor_day` kuni (oy qisqa bo'lsa oxirgi kun), `yearly` keyingi yil `anchor_month/anchor_day`. Anchor `next_due_date` dan olinadi.
- Yaratilgan xarajatlar — o'zgarmas "snapshot": shablon summasini o'zgartirish faqat keyingi sanalarga ta'sir qiladi.
- **Ish haqi (`salary`) kategoriyasi bilan shablon yaratib bo'lmaydi** → `400 RECURRING_PAYROLL_NOT_ALLOWED`. Oylik Xodimlar → Payroll bo'limida to'lanadi; majburiyatlar ro'yxatida u alohida (`kind: "payroll"`) chiqadi.
- Oylik ekvivalent (`recurring_monthly_total`, `monthly_amount`): `monthly ×1`, `yearly ×1/12`, `weekly ×52/12`, `daily ×365.2425/12`; faqat faol shablonlar.

## Endpointlar ro'yxati

| § | Metod | Yo'l | Ruxsat | Ilovada |
|---|---|---|---|---|
| §2 | GET | `/api/v1/stores/{store_id}/expenses` | `expenses.view` | ✅ |
| §3 | POST | `/api/v1/stores/{store_id}/expenses` | `expenses.create` | ✅ |
| §4 | GET | `/api/v1/stores/{store_id}/expenses/{expense_id}` | `expenses.view` | ✅ |
| §5 | PATCH | `/api/v1/stores/{store_id}/expenses/{expense_id}` | `expenses.edit` | ✅ |
| §6 | DELETE | `/api/v1/stores/{store_id}/expenses/{expense_id}` | `expenses.delete` | ✅ |
| §7 | GET | `/api/v1/stores/{store_id}/expenses/{expense_id}/history` | `expenses.view` | ❌ |
| §8 | GET | `/api/v1/stores/{store_id}/expenses/analytics` | `expenses.view` | ✅ |
| §9 | GET | `/api/v1/stores/{store_id}/expenses/months` | `expenses.view` | ✅ (P&L ekrani) |
| §10 | GET | `/api/v1/stores/{store_id}/expense-categories` | `expenses.view` | ✅ |
| §11 | POST | `/api/v1/stores/{store_id}/expense-categories` | `expenses.create` | ✅ |
| §12 | PATCH | `/api/v1/stores/{store_id}/expense-categories/{category_id}` | `expenses.edit` | ✅ |
| §13 | DELETE | `/api/v1/stores/{store_id}/expense-categories/{category_id}` | `expenses.delete` | ✅ |
| §14 | GET | `/api/v1/stores/{store_id}/expenses/recurring` | `expenses.view` | ✅ |
| §15 | POST | `/api/v1/stores/{store_id}/expenses/recurring` | `expenses.create` | ✅ |
| §16 | PATCH | `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}` | `expenses.edit` | ✅ |
| §17 | DELETE | `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}` | `expenses.delete` | ✅ |
| §18 | POST | `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}/pay` | `expenses.create` | ✅ |
| §19 | GET | `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}/history` | `expenses.view` | ❌ |
| §20 | GET | `/api/v1/stores/{store_id}/expenses/obligations` | `expenses.view` (+ `payroll.view` oyliklar uchun) | ✅ |
| §21 | GET | `/api/v1/stores/{store_id}/finance/profit-loss/lines?kind=expenses` | `finance.view` | — (P&L) |
| §22 | GET | `/api/v1/commerce/seller/expenses` | seller egasi | ✅ (eski `ExpenseRepository`) |
| §23 | POST | `/api/v1/commerce/seller/expenses` | seller egasi | ✅ (eski `ExpenseRepository`) |
| §24 | PUT | `/api/v1/commerce/seller/expenses/{expense_id}` | seller egasi | ❌ |
| §25 | DELETE | `/api/v1/commerce/seller/expenses/{expense_id}` | seller egasi | ❌ |
| §26 | GET | `/api/v1/commerce/seller/expenses/summary/{store_id}` | seller egasi | ❌ |

## 1. Umumiy (yangi API)

- `store_id` (path) — raqamli ID **yoki** store UUID.
- Header: `Authorization: Bearer <token>` (yo'q bo'lsa `401 UNAUTHORIZED`), `Accept-Language: uz|ru|en` (default `uz`) — kategoriya nomlari va xato xabarlari shu tilda.
- Javob: `{ "success": true, "data": ..., "message"?: string }`. Xato: `{ "success": false, "error": { "code", "message" } }`.
- **Ruxsatlar** (`request_permission`): yo'lda `/expense` bo'lsa — `GET` → `expenses.view`, `POST` → `expenses.create`, `PATCH` → `expenses.edit`, `DELETE` → `expenses.delete`. Do'kon egasida hammasi bor. Tizim rollari: `manager` — barcha `expenses.*`; `cashier`, `warehouse`, `cook` — **yo'q**. Role'siz eski xodimlarda ham yo'q. Ruxsat yo'q → `403 INSUFFICIENT_PERMISSIONS`.
- Har bir o'zgartiruvchi so'rov xodimlar harakat logiga (`StaffActionLog`, `action_type = expenses.create` va h.k.) yoziladi.
- **Pul**: javobda `number` (2 kasr). So'rovda `number` yoki raqamli `string`; `> 0`, maks 15 raqam, 2 kasr xona, `NaN/Infinity` taqiqlangan. Valyuta `UZS`.
- **Sana** `YYYY-MM-DD`; **sana-vaqt** — ISO-8601, Toshkent vaqti (`+05:00`).
- Body'da noma'lum kalit → `422 VALIDATION_ERROR` (`extra="forbid"`), stringlar `strip` qilinadi.
- `payment_method` qiymatlari: `cash | card | bank_transfer | click | payme | other`.
- Pagination: `{ current_page, total_pages, total_items, limit, has_next }` (bo'sh ro'yxatda `total_pages = 0`).

### Xato kodlari

| HTTP | `code` | Qachon |
|---|---|---|
| 401 | `UNAUTHORIZED` | Bearer token yo'q / yaroqsiz |
| 403 | `INSUFFICIENT_PERMISSIONS` | Kerakli `expenses.*` ruxsati yo'q |
| 404 | `STORE_NOT_FOUND` | Do'kon topilmadi yoki sizniki emas |
| 404 | `EXPENSE_NOT_FOUND` | Xarajat topilmadi (boshqa do'konniki ham) |
| 404 | `EXPENSE_CATEGORY_NOT_FOUND` | Kategoriya topilmadi / boshqa do'konniki |
| 404 | `RECURRING_EXPENSE_NOT_FOUND` | Shablon topilmadi |
| 409 | `EXPENSE_CATEGORY_PROTECTED` | Asosiy kategoriyani o'chirishga urinish |
| 409 | `EXPENSE_CATEGORY_IN_USE` | Kategoriyada xarajat yoki shablon bor |
| 409 | `PAYROLL_EXPENSE_LOCKED` | Payroll to'lovidan yaratilgan xarajatni tahrirlash/o'chirish (u Xodimlar bo'limidan boshqariladi) |
| 400 | `RECURRING_PAYROLL_NOT_ALLOWED` | `salary` kategoriyali takroriy shablon |
| 400 | `INVALID_EXPENSE_REQUEST` | `from > to`, oraliq > 3660 kun, bo'sh PATCH, majburiy maydonga `null`, `end_date < next_due_date`, nofaol shablonni to'lash va h.k. |
| 422 | `VALIDATION_ERROR` | Pydantic validatsiyasi (tur, uzunlik, pattern, noma'lum kalit) |

Xabar matnlari (uz): `Xarajat topilmadi`, `Kategoriya topilmadi`, `Asosiy kategoriya o'chirilmaydi`, `Kategoriya ishlatilmoqda`, `Takroriy xarajat topilmadi`, `Ish haqi takroriy xarajat bo'la olmaydi: xodim oyligi Xodimlar bo'limida to'lanadi`, `Xarajat so'rovi noto'g'ri`. `PAYROLL_EXPENSE_LOCKED` uchun xabar umumiy: `So'rovni tekshiring: PAYROLL_EXPENSE_LOCKED`.

---

## 2. GET `/api/v1/stores/{store_id}/expenses` — ro'yxat + xulosa

Query:

| Param | Tur | Default | Izoh |
|---|---|---|---|
| `search` | string ≤255 | `""` | `title` yoki `note` ichida (katta-kichik harf farqsiz) |
| `category_id` | `all` \| musbat int | `all` | Boshqa do'kon kategoriyasi → `404 EXPENSE_CATEGORY_NOT_FOUND` |
| `payment_method` | `all` \| `cash` \| `card` \| `bank_transfer` \| `click` \| `payme` \| `other` | `all` | |
| `from` | date | — | `expense_date >= from` |
| `to` | date | — | `expense_date <= to`; `from > to` yoki >3660 kun → `400 INVALID_EXPENSE_REQUEST` |
| `page` | int ≥1 | 1 | |
| `limit` | int 1..100 | 20 | |

Saralash: `expense_date desc, id desc`.

`summary`:
- `total_expense_amount`, `transactions_count` — **filtrlangan** natija bo'yicha;
- `this_month_amount` — joriy oy (Toshkent vaqti) bo'yicha, filtrlarga bog'liq emas;
- `recurring_monthly_total` — faol shablonlarning oylik ekvivalenti.

Javob `200`:
```json
{
  "success": true,
  "data": {
    "summary": {
      "total_expense_amount": 4750000.0,
      "transactions_count": 3,
      "this_month_amount": 3250000.0,
      "recurring_monthly_total": 2500000.0,
      "currency": "UZS"
    },
    "items": [
      {
        "id": 128,
        "title": "Dekabr ijarasi",
        "amount": 2500000.0,
        "category": { "id": 11, "name": "Ijara", "icon": "home_work", "color": "#059669" },
        "payment_method": "bank_transfer",
        "expense_date": "2026-12-01",
        "is_recurring": true,
        "recurring_id": 4,
        "created_by": "Elbek Ibodov",
        "created_by_id": 17,
        "note": null,
        "receipt_url": null,
        "created_at": "2026-12-01T00:00:12+05:00",
        "updated_at": null
      }
    ],
    "pagination": { "current_page": 1, "total_pages": 1, "total_items": 3, "limit": 20, "has_next": false }
  }
}
```

> Eski API orqali yozilgan yozuvlarda `payment_method` `null` bo'lishi mumkin; `category` eski kod bo'yicha mos asosiy kategoriyaga bog'lanadi. `created_by` — foydalanuvchi to'liq ismi (topilmasa `"Foydalanuvchi"`/`"Пользователь"`/`"User"`).

## 3. POST `/api/v1/stores/{store_id}/expenses` — xarajat qo'shish

Body:

| Maydon | Tur | Majburiy | Validatsiya |
|---|---|---|---|
| `title` | string | ✅ | 1..255 |
| `amount` | number | ✅ | `> 0`, maks 15 raqam, 2 kasr |
| `category_id` | int | ✅ | `1..2147483647`, shu do'konniki bo'lishi kerak |
| `payment_method` | enum | ✅ | `cash\|card\|bank_transfer\|click\|payme\|other` |
| `expense_date` | date | ✅ | kelajak sanasi ham qabul qilinadi |
| `note` | string \| null | | ≤4000 |
| `receipt_url` | URL \| null | | to'g'ri `http(s)` URL, ≤2000 belgi |
| `is_recurring` | bool (strict) | | default `false`. ⚠️ Faqat belgi — **shablon yaratmaydi**. Takroriy xarajat uchun §15 ni ishlating. |

```json
{
  "title": "Elektr to'lovi",
  "amount": 450000,
  "category_id": 12,
  "payment_method": "click",
  "expense_date": "2026-12-12",
  "note": "Noyabr oyi uchun"
}
```

Javob `201`: `{ "success": true, "data": Expense, "message": "Xarajat muvaffaqiyatli qo'shildi" }` (`Expense` — §2 dagi element).

Xatolar: `404 EXPENSE_CATEGORY_NOT_FOUND`, `422 VALIDATION_ERROR`, `403 INSUFFICIENT_PERMISSIONS`. Yaratish audit logga yozilmaydi (faqat tahrir/o'chirish).

## 4. GET `/api/v1/stores/{store_id}/expenses/{expense_id}` — bitta xarajat

Javob `200`: `{ "success": true, "data": Expense }`. Xato: `404 EXPENSE_NOT_FOUND`.

## 5. PATCH `/api/v1/stores/{store_id}/expenses/{expense_id}` — tahrirlash

Body — §3 dagi maydonlar, hammasi ixtiyoriy (validatsiya bir xil). Qoidalar:
- Kamida bitta maydon bo'lishi shart, aks holda `400 INVALID_EXPENSE_REQUEST`.
- `null` faqat `note` va `receipt_url` uchun ruxsat (tozalash). Boshqa maydonga `null` → `400 INVALID_EXPENSE_REQUEST`.
- Haqiqatan o'zgargan maydonlar audit logga yoziladi (`action: "update"`).
- Xarajat xodimga biriktirilgan (`staff_id`) bo'lsa va `amount` o'zgarsa — xodimga bildirishnoma (push / in-app / Telegram) qayta yuboriladi.
- Payroll to'lovidan yaratilgan xarajat → `409 PAYROLL_EXPENSE_LOCKED`.

```json
{ "amount": 480000, "note": null }
```

Javob `200`: `{ "success": true, "data": Expense }` (`updated_at` to'ldiriladi).

## 6. DELETE `/api/v1/stores/{store_id}/expenses/{expense_id}`

Hard delete. Audit logga `action: "delete"` (title, amount, expense_date eski qiymatlari) yoziladi. Javob **`204`** (body yo'q).
Xatolar: `404 EXPENSE_NOT_FOUND`, `409 PAYROLL_EXPENSE_LOCKED`.

> Agar xarajat shablondan yaratilgan bo'lsa ham shablonga ta'sir qilmaydi; o'sha sana qayta yaratilmaydi (hodisa yozuvi qoladi).

## 7. GET `/api/v1/stores/{store_id}/expenses/{expense_id}/history` — o'zgarishlar tarixi

Query: `page` ≥1 (1), `limit` 1..100 (20). Saralash: eng yangisi birinchi. O'chirilgan xarajat uchun `404 EXPENSE_NOT_FOUND`.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 55,
        "action": "update",
        "changes": { "amount": { "old": "450000.00", "new": "480000.00" }, "note": { "old": "Noyabr oyi uchun", "new": null } },
        "reason": null,
        "effective_date": "2026-12-12",
        "changed_by": "Elbek Ibodov",
        "changed_by_id": 17,
        "created_at": "2026-12-12T18:02:41+05:00"
      }
    ],
    "pagination": { "current_page": 1, "total_pages": 1, "total_items": 1, "limit": 20, "has_next": false }
  }
}
```
> `changes` ichida pul qiymatlari **string** (`"480000.00"`), sanalar `YYYY-MM-DD`.

## 8. GET `/api/v1/stores/{store_id}/expenses/analytics` — tahlil

Query:

| Param | Tur | Default | Izoh |
|---|---|---|---|
| `period` | `today` \| `week` \| `month` \| `year` | `month` | `from/to` berilmasa ishlatiladi: bugun / dushanbadan / oy boshidan / yil boshidan → bugungacha |
| `from`, `to` | date | — | Ikkalasi birga berilishi shart (bittasi → `400 INVALID_EXPENSE_REQUEST`); `from ≤ to`, ≤3660 kun |

Oldingi davr — xuddi shu uzunlikdagi bevosita oldingi oraliq. `previous_period_diff_percent`: oldingi davr 0 bo'lsa — joriy ham 0 bo'lsa `0`, aks holda `null`.

```json
{
  "success": true,
  "data": {
    "period": "month",
    "from": "2026-12-01",
    "to": "2026-12-12",
    "previous_from": "2026-11-19",
    "previous_to": "2026-11-30",
    "currency": "UZS",
    "total_amount": 3250000.0,
    "previous_period_diff_percent": 12.07,
    "by_category": [
      { "category_id": 11, "name": "Ijara", "amount": 2500000.0, "percentage": 76.92, "color": "#059669" },
      { "category_id": 12, "name": "Kommunal to'lovlar", "amount": 750000.0, "percentage": 23.08, "color": "#EAB308" }
    ],
    "daily_trend": [
      { "date": "2026-12-01", "amount": 2500000.0 },
      { "date": "2026-12-02", "amount": 0.0 }
    ]
  }
}
```
`by_category` summa bo'yicha kamayish tartibida; `daily_trend` oraliqdagi **har bir kun** uchun (0 bo'lsa ham).

## 9. GET `/api/v1/stores/{store_id}/expenses/months` — oylar ro'yxati

Do'kon yaratilgan / birinchi xarajat oyidan joriy oygacha (yangisi birinchi), har oy uchun jami.

```json
{
  "success": true,
  "data": {
    "items": [
      { "year": 2026, "month": 12, "total_amount": 3250000.0, "transactions_count": 4, "is_current": true },
      { "year": 2026, "month": 11, "total_amount": 2900000.0, "transactions_count": 3, "is_current": false }
    ],
    "current": { "year": 2026, "month": 12 }
  }
}
```

---

## 10. GET `/api/v1/stores/{store_id}/expense-categories`

Asosiy 8 ta kategoriya yo'q bo'lsa shu yerda yaratiladi. Tartib kafolatlanmagan (amalda `id` bo'yicha) — ilovada saralang. `name` — `Accept-Language` tilida (yo'q bo'lsa `uz`, keyin birinchi mavjud til).

```json
{
  "success": true,
  "data": {
    "items": [
      { "id": 11, "name": "Ijara", "icon": "home_work", "color": "#059669" },
      { "id": 19, "name": "Kofe-breyk", "icon": "local_cafe", "color": "#A16207" }
    ]
  }
}
```
> Javobda `is_default`/`legacy_code` **yo'q** — asosiy kategoriyani o'chirib bo'lmasligini ilova faqat `409 EXPENSE_CATEGORY_PROTECTED` orqali biladi.

## 11. POST `/api/v1/stores/{store_id}/expense-categories`

| Maydon | Tur | Majburiy | Default | Validatsiya |
|---|---|---|---|---|
| `name` | string | ✅ | | 1..100 |
| `icon` | string | | `receipt_long` | `^[a-z0-9_]{1,64}$` (Material icon nomi) |
| `color` | string | | `#64748B` | `^#[0-9a-fA-F]{6}$` |

`name` faqat **so'rov tilida** saqlanadi (`{ "<lang>": name }`); boshqa tillarda ham shu nom qaytadi. Nom takrori tekshirilmaydi.

Javob `201`: `{ "success": true, "data": { "id", "name", "icon", "color" } }`.

## 12. PATCH `/api/v1/stores/{store_id}/expense-categories/{category_id}`

Body: `{ name?, icon?, color? }` (validatsiya §11 dagidek). Bo'sh body yoki `null` qiymat → `400 INVALID_EXPENSE_REQUEST`. `name` faqat joriy til kalitida yangilanadi (boshqa tillar saqlanib qoladi). **Asosiy kategoriyalarni ham tahrirlash mumkin.**
Javob `200`: `{ "success": true, "data": Category }`. Xato: `404 EXPENSE_CATEGORY_NOT_FOUND`.

## 13. DELETE `/api/v1/stores/{store_id}/expense-categories/{category_id}`

Javob **`204`**. Xatolar: `404 EXPENSE_CATEGORY_NOT_FOUND`, `409 EXPENSE_CATEGORY_PROTECTED` (asosiy), `409 EXPENSE_CATEGORY_IN_USE` (xarajat yoki shablon bog'langan).

---

## 14. GET `/api/v1/stores/{store_id}/expenses/recurring` — shablonlar

Saralash: `next_due_date, id`. Pagination yo'q.

```json
{
  "success": true,
  "data": {
    "items": [
      {
        "id": 4,
        "title": "Do'kon ijarasi",
        "amount": 2500000.0,
        "category_id": 11,
        "payment_method": "bank_transfer",
        "frequency": "monthly",
        "next_due_date": "2027-01-01",
        "end_date": null,
        "auto_create": true,
        "is_active": true,
        "note": null,
        "created_at": "2026-10-28T09:14:03.120000+00:00"
      }
    ]
  }
}
```
> Shablonda `category` obyekti **yo'q**, faqat `category_id` — nom/rangni §10 dan oling. `created_at` DB vaqt zonasida qaytadi (Toshkentga o'girilmaydi).

## 15. POST `/api/v1/stores/{store_id}/expenses/recurring`

| Maydon | Tur | Majburiy | Default | Validatsiya |
|---|---|---|---|---|
| `title` | string | ✅ | | 1..255 |
| `amount` | number | ✅ | | `> 0`, 15 raqam, 2 kasr |
| `category_id` | int | ✅ | | shu do'konniki; `salary` emas |
| `payment_method` | enum | ✅ | | §1 |
| `frequency` | `daily\|weekly\|monthly\|yearly` | | `monthly` | |
| `next_due_date` | date | ✅ | | birinchi to'lov sanasi; o'tgan sana bo'lsa va `auto_create` — worker o'tgan sanalar uchun ham yaratadi |
| `end_date` | date \| null | | `null` | `>= next_due_date` |
| `auto_create` | bool (strict) | | `true` | |
| `note` | string \| null | | | ≤4000 |

Javob `201`: `{ "success": true, "data": RecurringTemplate }`. Audit: `action: "create"`.
Xatolar: `404 EXPENSE_CATEGORY_NOT_FOUND`, `400 RECURRING_PAYROLL_NOT_ALLOWED`, `400 INVALID_EXPENSE_REQUEST` (`end_date < next_due_date`).

## 16. PATCH `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}`

Body — §15 maydonlari (hammasi ixtiyoriy) + qo'shimcha:

| Maydon | Tur | Izoh |
|---|---|---|
| `is_active` | bool | to'xtatish / qayta yoqish |
| `clear_end_date` | bool | `true` → `end_date = null` (`end_date: null` yuborish ham ishlaydi) |
| `reason` | string ≤500 | audit logga yoziladi |

- `null` faqat `end_date` va `note` uchun; bo'sh body → `400 INVALID_EXPENSE_REQUEST`.
- O'zgarish yo'q bo'lsa — hech narsa yozilmaydi, shablon qaytadi.
- `amount` o'zgarishi faqat **joriy `next_due_date` dan boshlab** ta'sir qiladi; oldin yaratilgan xarajatlar o'zgarmaydi.
- `next_due_date` o'zgarsa `anchor_day/anchor_month` ham yangilanadi.
- Audit `action`: faqat `is_active` o'zgarsa `activate` / `deactivate`, aks holda `update`.

```json
{ "amount": 2800000, "reason": "Ijara narxi oshdi" }
```
Javob `200`: `{ "success": true, "data": RecurringTemplate }`.

## 17. DELETE `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}`

- Shablondan hali xarajat yaratilmagan bo'lsa — butunlay o'chiriladi: `{ "deleted": true, "cancelled": false }`.
- Yaratilgan xarajatlar bo'lsa — tarix saqlanishi uchun **bekor qilinadi**: `is_active=false`, `end_date = bugun` (agar keyinroq/bo'sh bo'lsa): `{ "deleted": false, "cancelled": true }`.

Javob **`200`** (204 emas):
```json
{ "success": true, "data": { "deleted": false, "cancelled": true } }
```

## 18. POST `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}/pay` — shu davrni to'lash

Body yo'q. Shablonning joriy `next_due_date` i uchun xarajat yaratadi (`is_recurring: true`, `recurring_id`), `expense_date = min(next_due_date, bugun)`, keyin `next_due_date` ni keyingi davrga suradi. `auto_create` shablonlar uchun ham ishlaydi (oldindan to'lash).

Xatolar: `404 RECURRING_EXPENSE_NOT_FOUND`, `400 INVALID_EXPENSE_REQUEST` (shablon nofaol yoki `next_due_date > end_date`).

```json
{ "success": true, "data": { "expense_id": 131, "next_due_date": "2027-02-01" } }
```

## 19. GET `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}/history`

Query: `page`, `limit` (1..100, 20). Shablon + undan yaratilgan xarajatlar (`expense_date desc`) + shablon auditining oxirgi 50 ta yozuvi.

```json
{
  "success": true,
  "data": {
    "recurring": { "...": "RecurringTemplate" },
    "occurrences": [ { "...": "Expense" } ],
    "occurrences_total": 3,
    "audit": [ { "id": 40, "action": "pay", "changes": { "next_due_date": { "old": "2026-12-01", "new": "2027-01-01" } }, "reason": null, "effective_date": null, "changed_by": "Elbek Ibodov", "changed_by_id": 17, "created_at": "2026-12-01T10:00:00+05:00" } ],
    "pagination": { "current_page": 1, "total_pages": 1, "total_items": 3, "limit": 20, "has_next": false }
  }
}
```
Audit `action` qiymatlari: `create | update | activate | deactivate | pay | cancel | delete`.

## 20. GET `/api/v1/stores/{store_id}/expenses/obligations` — oylik majburiyatlar

Query: `month` = `YYYY-MM` (default — joriy oy, Toshkent vaqti). Noto'g'ri format → `422`.

Ikki xil element (`kind`):
- **`payroll`** — har bir xodim oyligi (payroll konfiguratsiyasidan). Faqat foydalanuvchida `payroll.view` bo'lsa qaytadi (`summary.payroll_visible`). Oylik sozlanmagan xodim → `status: "not_configured"`, summalar 0.
- **`recurring`** — har bir takroriy shablon.

`status`: `paid | partial | upcoming | overdue | not_configured | inactive`.
- payroll: qoldiq 0 → `paid`; muddat o'tgan → `overdue`; qisman to'langan → `partial`; aks holda `upcoming`. `due_date` = shu oyning `payment_day` kuni.
- recurring: nofaol → `inactive`; `next_due_date < bugun` → `overdue`; aks holda `upcoming`. `remaining_amount` = `amount`, agar faol va `next_due_date <= oy oxiri`, aks holda 0.

```json
{
  "success": true,
  "data": {
    "month": "2026-12",
    "today": "2026-12-12",
    "items": [
      {
        "key": "payroll:7", "kind": "payroll", "staff_id": 7, "title": "Aziz Karimov",
        "amount": 3000000.0, "paid_amount": 1000000.0, "remaining_amount": 2000000.0,
        "due_date": "2026-12-10", "status": "overdue", "monthly_amount": 3000000.0,
        "frequency": "monthly", "is_active": true, "fixed_part": 3000000.0, "bonus_part": 0.0
      },
      {
        "key": "recurring:4", "kind": "recurring", "id": 4, "title": "Do'kon ijarasi",
        "category": { "uz": "Ijara", "ru": "Аренда", "en": "Rent" },
        "amount": 2500000.0, "paid_amount": 0.0, "remaining_amount": 0.0,
        "due_date": "2027-01-01", "status": "upcoming", "monthly_amount": 2500000.0,
        "frequency": "monthly", "is_active": true, "auto_create": true
      }
    ],
    "summary": {
      "planned_total": 5500000.0,
      "payroll_planned": 3000000.0,
      "payroll_paid": 1000000.0,
      "payroll_remaining": 2000000.0,
      "recurring_monthly_total": 2500000.0,
      "recurring_paid": 2500000.0,
      "paid_total": 3500000.0,
      "active_count": 2,
      "open_count": 2,
      "open_total": 2000000.0,
      "overdue_count": 1,
      "overdue_total": 2000000.0,
      "soon_count": 1,
      "soon_total": 2000000.0,
      "not_configured_count": 0,
      "payroll_visible": true,
      "currency": "UZS"
    }
  }
}
```
> ⚠️ `recurring` elementida `category` — **til bo'yicha lug'at** (`{uz, ru, en}`), string emas. `soon_*` — muddati 7 kun ichida bo'lgan ochiq elementlar (o'tganlari ham kiradi). `recurring_paid` — shu oyda yozilgan barcha `is_recurring` xarajatlar.
> Oylikni to'lash bu yerda emas — Payroll API orqali ([SELLER_WORKER_API.md](../SELLER_WORKER_API.md)).

## 21. GET `/api/v1/stores/{store_id}/finance/profit-loss/lines?kind=expenses`

P&L hisobotidagi xarajat qatorlari (ruxsat `finance.view`). Query: `kind` = `expenses` (yoki `payroll`), `from`, `to` (majburiy), `page`, `limit`. `staff_id` bor yoki `category = salary` yozuvlar `payroll` ga, qolganlari `expenses` ga tushadi.
Element: `{ "date": "2026-12-01", "title": "Dekabr ijarasi", "category": "rent", "amount": 2500000.0, "staff": null }` — `category` bu yerda **eski kod** (seller kategoriyasi bo'lsa `other`).

---

## 22–26. Eski (commerce) xarajat endpointlari

- Kirish: `role ∈ {seller, admin, super_admin}` va (admin bo'lmasa) `store.owner_user_id == user.id`. **Xodimlar kira olmaydi.** Seller bo'lmagan rol → `403 seller_or_admin_access_required`.
- Javob wrapper'siz; xato: `{ "success": false, "error": "<kod>", "detail": "<kod>", "message": "<kod>", "status_code": N }`. Validatsiya xatosi: `{ "success": false, "error": "invalid_<field>", "status_code": 422 }`.
- Kategoriya — **kod string**: `rent | utilities | salary | marketing | equipment | logistics | packaging | other`. `category_id`, `payment_method`, `receipt_url` bu API'da yo'q (yangi API'da `payment_method: null` ko'rinadi).

### 22. GET `/api/v1/commerce/seller/expenses`

| Param | Tur | Majburiy | Default |
|---|---|---|---|
| `store_id` | int | ✅ | |
| `category` | string | | aniq moslik |
| `staff_id` | int | | |
| `start_date`, `end_date` | datetime (ISO) | | sana qismi ishlatiladi |
| `skip` | int ≥0 | | 0 |
| `limit` | int 1..200 | | 50 |

```json
{
  "items": [
    {
      "id": 128, "store_id": 5, "created_by": 17, "category": "rent", "title": "Dekabr ijarasi",
      "amount": 2500000.0, "expense_date": "2026-12-01", "staff_id": null, "staff_name": null,
      "note": null, "created_at": "2026-12-01T00:00:12.000000+05:00", "updated_at": null
    }
  ],
  "total": 4750000.0,
  "count": 3,
  "skip": 0,
  "limit": 50
}
```
`total` — filtrlangan yozuvlar summasi, `count` — soni.
Xatolar: `404 store_not_found`, `403 not_authorized`.

### 23. POST `/api/v1/commerce/seller/expenses`

Body: `{ "store_id": int*, "category": string*, "title": string*, "amount": number*, "expense_date"?: date (default — server bugungi sanasi), "staff_id"?: int (StoreStaff.id), "staff_name"?: string, "note"?: string }`.
`staff_id` berilib `staff_name` berilmasa — ism avtomatik to'ldiriladi. `salary` yoki `staff_id` bo'lsa xodimga oylik bildirishnomasi yuboriladi.
Javob `201` — §22 dagi element. Xatolar: `404 store_not_found`, `403 not_authorized`, `400 "invalid_category. Valid: [...]"`.
> `amount > 0` tekshirilmaydi; `category_id` to'ldirilmaydi (yangi API o'qishda kodga qarab asosiy kategoriyani topadi).

### 24. PUT `/api/v1/commerce/seller/expenses/{expense_id}`
Body (hammasi ixtiyoriy): `{ category?, title?, amount?, expense_date?, staff_id?, staff_name?, note? }` — `null` "o'zgartirma" degani. Javob `200` — element. `staff_id` yoki (xodimli xarajatda) `amount` o'zgarsa bildirishnoma yuboriladi. Audit logga **yozilmaydi**.
Xatolar: `404 expense_not_found`, `403 not_authorized`, `400 invalid_category...`, `409 PAYROLL_EXPENSE_LOCKED`.

### 25. DELETE `/api/v1/commerce/seller/expenses/{expense_id}`
Javob `204`. Audit yo'q. Xatolar: `404 expense_not_found`, `403 not_authorized`, `409 PAYROLL_EXPENSE_LOCKED`.

### 26. GET `/api/v1/commerce/seller/expenses/summary/{store_id}`
Query: `start_date`, `end_date` (datetime, ixtiyoriy).
```json
{
  "store_id": 5,
  "grand_total": 4750000.0,
  "breakdown": [
    { "category": "rent", "label": "Ijara", "count": 2, "total": 4000000.0 },
    { "category": "utilities", "label": "Kommunal", "count": 1, "total": 750000.0 }
  ],
  "period": { "start_date": null, "end_date": null }
}
```
`label` faqat o'zbekcha; seller kategoriyalari `other` ichida.

---

## 27. TypeScript turlari

```ts
type Money = number;               // so'rovda number | string ham bo'ladi
type ISODate = string;             // "2026-12-12"
type ISODateTime = string;         // "2026-12-12T18:02:41+05:00"
type PaymentMethod = 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
type Frequency = 'daily' | 'weekly' | 'monthly' | 'yearly';

interface Ok<T> { success: true; data: T; message?: string }
interface Err { success: false; error: { code: ExpenseErrorCode; message: string } }
type ExpenseErrorCode =
  | 'UNAUTHORIZED' | 'INSUFFICIENT_PERMISSIONS' | 'STORE_NOT_FOUND' | 'VALIDATION_ERROR'
  | 'EXPENSE_NOT_FOUND' | 'EXPENSE_CATEGORY_NOT_FOUND' | 'EXPENSE_CATEGORY_PROTECTED'
  | 'EXPENSE_CATEGORY_IN_USE' | 'RECURRING_EXPENSE_NOT_FOUND' | 'RECURRING_PAYROLL_NOT_ALLOWED'
  | 'INVALID_EXPENSE_REQUEST' | 'PAYROLL_EXPENSE_LOCKED';

interface Pagination { current_page: number; total_pages: number; total_items: number; limit: number; has_next: boolean }

// Kategoriyalar
interface ExpenseCategory { id: number; name: string; icon: string; color: string }
interface ExpenseCategoryCreate { name: string; icon?: string; color?: string }
type ExpenseCategoryUpdate = Partial<ExpenseCategoryCreate>;

// Xarajatlar
interface Expense {
  id: number;
  title: string;
  amount: Money;
  category: ExpenseCategory | null;
  payment_method: PaymentMethod | null;   // eski yozuvlarda null
  expense_date: ISODate;
  is_recurring: boolean;
  recurring_id: number | null;
  created_by: string;
  created_by_id: number;
  note: string | null;
  receipt_url: string | null;
  created_at: ISODateTime;
  updated_at: ISODateTime | null;
}
interface ExpenseCreate {
  title: string;
  amount: Money | string;
  category_id: number;
  payment_method: PaymentMethod;
  expense_date: ISODate;
  note?: string | null;
  receipt_url?: string | null;
  is_recurring?: boolean;
}
type ExpenseUpdate = Partial<ExpenseCreate>;   // null faqat note / receipt_url uchun

interface ExpenseListQuery {
  search?: string;
  category_id?: 'all' | number;
  payment_method?: 'all' | PaymentMethod;
  from?: ISODate;
  to?: ISODate;
  page?: number;
  limit?: number;
}
interface ExpenseList {
  summary: {
    total_expense_amount: Money;
    transactions_count: number;
    this_month_amount: Money;
    recurring_monthly_total: Money;
    currency: 'UZS';
  };
  items: Expense[];
  pagination: Pagination;
}

interface AuditEntry {
  id: number;
  action: 'create' | 'update' | 'delete' | 'activate' | 'deactivate' | 'pay' | 'cancel';
  changes: Record<string, { old: string | number | boolean | null; new: string | number | boolean | null }>;
  reason: string | null;
  effective_date: ISODate | null;
  changed_by: string | null;
  changed_by_id: number | null;
  created_at: ISODateTime;
}
interface AuditPage { items: AuditEntry[]; pagination: Pagination }

// Tahlil
interface ExpenseAnalytics {
  period: 'today' | 'week' | 'month' | 'year';
  from: ISODate; to: ISODate;
  previous_from: ISODate; previous_to: ISODate;
  currency: 'UZS';
  total_amount: Money;
  previous_period_diff_percent: number | null;
  by_category: { category_id: number; name: string; amount: Money; percentage: number; color: string }[];
  daily_trend: { date: ISODate; amount: Money }[];
}
interface ExpenseMonths {
  items: { year: number; month: number; total_amount: Money; transactions_count: number; is_current: boolean }[];
  current: { year: number; month: number };
}

// Takroriy xarajatlar
interface RecurringTemplate {
  id: number;
  title: string;
  amount: Money;
  category_id: number;
  payment_method: PaymentMethod;
  frequency: Frequency;
  next_due_date: ISODate;
  end_date: ISODate | null;
  auto_create: boolean;
  is_active: boolean;
  note: string | null;
  created_at: ISODateTime;
}
interface RecurringCreate {
  title: string;
  amount: Money | string;
  category_id: number;
  payment_method: PaymentMethod;
  frequency?: Frequency;           // default 'monthly'
  next_due_date: ISODate;
  end_date?: ISODate | null;
  auto_create?: boolean;           // default true
  note?: string | null;
}
interface RecurringUpdate extends Partial<RecurringCreate> {
  is_active?: boolean;
  clear_end_date?: boolean;
  reason?: string | null;
}
interface RecurringDeleteResult { deleted: boolean; cancelled: boolean }
interface RecurringPayResult { expense_id: number; next_due_date: ISODate }
interface RecurringHistory {
  recurring: RecurringTemplate;
  occurrences: Expense[];
  occurrences_total: number;
  audit: AuditEntry[];
  pagination: Pagination;
}

// Majburiyatlar
type ObligationStatus = 'paid' | 'partial' | 'upcoming' | 'overdue' | 'not_configured' | 'inactive';
interface ObligationBase {
  key: string;                     // "payroll:7" | "recurring:4"
  title: string;
  amount: Money;
  paid_amount: Money;
  remaining_amount: Money;
  due_date: ISODate | null;
  status: ObligationStatus;
  monthly_amount: Money;
  frequency: Frequency;
  is_active: boolean;
}
interface PayrollObligation extends ObligationBase {
  kind: 'payroll';
  staff_id: number;
  fixed_part?: Money;              // not_configured bo'lsa yo'q
  bonus_part?: Money;
}
interface RecurringObligation extends ObligationBase {
  kind: 'recurring';
  id: number;
  category: { uz?: string; ru?: string; en?: string } | null;
  auto_create: boolean;
}
interface Obligations {
  month: string;                   // "YYYY-MM"
  today: ISODate;
  items: (PayrollObligation | RecurringObligation)[];
  summary: {
    planned_total: Money; payroll_planned: Money; payroll_paid: Money; payroll_remaining: Money;
    recurring_monthly_total: Money; recurring_paid: Money; paid_total: Money;
    active_count: number; open_count: number; open_total: Money;
    overdue_count: number; overdue_total: Money; soon_count: number; soon_total: Money;
    not_configured_count: number; payroll_visible: boolean; currency: 'UZS';
  };
}

// Eski (commerce) API
type LegacyExpenseCategory = 'rent' | 'utilities' | 'salary' | 'marketing' | 'equipment' | 'logistics' | 'packaging' | 'other';
interface LegacyExpense {
  id: number; store_id: number; created_by: number;
  category: LegacyExpenseCategory; title: string; amount: number; expense_date: ISODate;
  staff_id: number | null; staff_name: string | null; note: string | null;
  created_at: ISODateTime; updated_at: ISODateTime | null;
}
interface LegacyExpenseCreate {
  store_id: number; category: LegacyExpenseCategory; title: string; amount: number;
  expense_date?: ISODate; staff_id?: number; staff_name?: string; note?: string;
}
type LegacyExpenseUpdate = Partial<Omit<LegacyExpenseCreate, 'store_id'>>;
interface LegacyExpenseList { items: LegacyExpense[]; total: number; count: number; skip: number; limit: number }
interface LegacyExpenseSummary {
  store_id: number;
  grand_total: number;
  breakdown: { category: string; label: string; count: number; total: number }[];
  period: { start_date: string | null; end_date: string | null };
}
```

## 28. E'tibor berish kerak bo'lgan joylar

1. **Ilova hali eski API'dan ham foydalanadi**: `lib/data/repositories/expense_repository.dart` (`ExpenseBloc`) `GET/POST /commerce/seller/expenses` chaqiradi. U xodim (staff) tokeni bilan ishlamaydi va `payment_method`/`category_id` yozmaydi. Yangi `/stores/{id}/expenses` ga o'tkazish tavsiya etiladi.
2. `POST .../expenses` dagi `is_recurring: true` shablon yaratmaydi — faqat belgi.
3. DELETE javoblari har xil: xarajat va kategoriya → `204`, takroriy shablon → `200` + `{ deleted, cancelled }`.
4. Kategoriya nomi faqat so'rov tilida saqlanadi — ru tilida yaratilgan kategoriya uz tilida ham ruscha ko'rinadi.
5. Obligations'dagi `category` lug'at, ro'yxatdagi `category` obyekt, shablondagi faqat `category_id` — uch xil shakl.
6. Shablon `created_at` Toshkent vaqtiga o'girilmaydi (xarajat `created_at` dan farqli).
7. Fon worker 60 soniyada ishlaydi — `auto_create` shablon `next_due_date` kelganda xarajat bir daqiqagacha kechikib paydo bo'lishi mumkin.

## 29. Boshqa (seller ilovaga tegishli emas)

- `/api/v1/admin/expense-categories`, `/api/v1/admin/expenses` — platforma (admin) xarajatlari, seller bilan bog'liq emas.
- `/api/v1/printcheck/expenses` (`GET`, `POST`, `PUT /{id}`) — PrintCheck desktop ilovasi uchun; ichida eski commerce funksiyalarini chaqiradi.
- Xarajatlar yig'indisi qo'shimcha ravishda do'kon analitikasi (`seller_analytics`) va store detail/dashboard'da sof foyda hisobida ishlatiladi.
