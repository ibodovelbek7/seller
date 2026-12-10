# Seller App — API, MQTT va WebSocket qo‘llanmasi

Manba: `seller_app_stitch` kodi (repository fayllari) + backend OpenAPI (`super_app_taxi`, 666 yo‘l). Quyidagi jadvalda har bir repository (ya’ni ekran ostidagi ma’lumot qatlami) ishlatadigan endpointlar, ilova yuboradigan so‘rov va serverning javob maydonlari keltirilgan. `*` — majburiy maydon.

## 1. Umumiy qoidalar
- **Base URL:** `https://api.olibkel.app/api/v1/` (rasmlar: `https://taxi.olibkel.app`). Nisbiy yo‘llar avtomatik `/api/v1` bilan boshlanadi.
- **Headerlar (har so‘rovda):** `Authorization: Bearer <access_token>`, `Accept-Language: uz|ru|en`, `X-App-Version`, `Accept/Content-Type: application/json`.
- **Do‘kon ichidagi endpointlar:** `/api/v1/stores/{store_id}/...`; javob odatda `{ "success": true, "data": ... }` konvertida.
- **Idempotency:** pul to‘lovlari (`payroll/pay`, sotuv, qarz to‘lovi) `Idempotency-Key` header (kamida 16 belgi, uuid) talab qiladi.
- **Autentifikatsiya:** login → `access_token` + `refresh_token`. 401 bo‘lsa ilova `POST /auth/refresh` bilan yangilaydi; yangilanmasa yoki 403 bo‘lsa chiqib ketadi.
- **Xatolar:** 401 Unauthorized, 403 Forbidden, 404 NotFound, 422 Validation (`detail`), qolganlari `ApiException(message,statusCode)`.
- **Demo rejim:** `AppSettings.isDemoMode` bo‘lsa so‘rovlar tarmoqqa chiqmaydi, `DemoDataStore` dan javob olinadi.

## 2. Realtime kanallar

### 2.1 MQTT over WebSocket (buyurtmalar)
- Servis: `lib/core/realtime/order_realtime_service.dart` (`OrderRealtimeService`), `main.dart` da ishga tushadi, buyurtmalar ekrani (`orders_tab_view`) tinglaydi.
- **Broker:** `wss://mqtt.olibkel.app`, port **443**, MQTT-over-WebSocket, keepAlive 30 s, autoReconnect.
- **Token olish:** `GET /api/v1/auth/mqtt-token` (header `X-Client-App: SELLER|STORE_STAFF` ixtiyoriy) → `{ "username": "seller_<userId>", "password": "<token>", "expires_in": 3600 }`. Token 1 soat; ilova muddati tugashiga 5 daqiqa qolganda qayta ulanadi (20 s oraliqda supervisor tekshiradi).
- **ClientId:** `<username>_app_<millis>`.
- **Subscribe (ilova):**
  - `ei/commerce/seller/{userId}/notification` — shaxsiy hodisalar (yangi buyurtma, kuryer qabul qildi, ...)
  - `ei/commerce/store/{storeId}/orders` — har bir do‘kon uchun buyurtma holati o‘zgarishi (do‘konlar `getMyStores()` dan)
- **Ruxsat (ACL, serverda):** seller roli: `ei/taxi/customer/{id}/notification`, `ei/taxi/seller/{id}/notification`, `ei/commerce/seller/{id}/notification`, `ei/commerce/seller/{id}/#`. Xodim (`store_staff`): `ei/commerce/staff/{id}/#`.
- **Xabar (JSON):** ilova `type`/`event`, `order_id`, `status` maydonlarini o‘qiydi (`OrderRealtimeEvent`); qolgan maydonlar e’tiborsiz. Server `publish_to_seller` / `publish_store_order_update` orqali QoS 1, retain=false yuboradi.
- Xatolar jim yutiladi: realtime — qo‘shimcha tezlashtirish, ekranlar baribir API dan yuklaydi.

### 2.2 SSE (Server-Sent Events, bildirishnomalar)
- `GET /api/v1/seller/notifications/events` (`text/event-stream`, `Last-Event-ID` / `after_id`, `store_id` query). Server ~20 marta × 15 s (≈5 daqiqa) yozadi, so‘ng ulanish yopiladi va mijoz qayta ulanadi.
- Eventlar: `NOTIFICATIONS_SYNC` → `{total_count, unread_count}`; `NOTIFICATION_RECEIVED` → `{event, payload:<notification item>}` (`id:` = kursor).
- Bildirishnomalar ro‘yxati va o‘qilgan deb belgilash: `/seller/notifications` bo‘limiga qarang.

### 2.3 Boshqa WebSocket
Backendda seller ilovasi uchun alohida `@websocket` marshrut yo‘q; ilovada MQTT-WS dan boshqa WebSocket ishlatilmaydi. Push uchun Firebase: token `POST /api/v1/seller/firebase-token`.

## 3. Endpointlar (repository bo‘yicha)
> ⚠️ belgisi: ilova chaqiradi, lekin backend OpenAPI’da shu yo‘l topilmadi (SMS `/sms/*`, `/communications`, `/notifications/*`, `/commerce/seller/stores/{slug}/products*`, `/staff/{id}` PATCH/POST va h.k.). Ular yo demo/eski yo‘llar, yoki backendda hali yo‘q — ishga tushirishdan oldin tekshirish kerak.
> «Ilova o‘qiydigan javob kalitlari» — kod ichidagi `json['kalit']` o‘qishlari (taxminiy, repository bo‘yicha jamlangan).


### order_realtime_service
**Ishlatadigan sahifalar:** order_detail_view, orders_tab_view

- **GET `/api/v1/auth/mqtt-token`** — Get Mqtt Token
  - Server qabul qiladigan param/header: `X-Client-App`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `expires_in`, `password`, `username`

### api_staff_extras_repository
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **GET `/api/v1/stores/{store_id}/staff`** — Listing
  - Server qabul qiladigan param/header: `status`(query), `role_id`(query), `search`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `full_name`, `id`, `items`, `name`, `permissions`, `role`, `role_key`, `role_name`, `staff`, `status`
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}`** — Update
  - Ilova yuboradigan body kalitlari: `permissions`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StaffUpdate): `role_id`: integer/null; `status`: string/null; `receive_bot_notification`: boolean/null; `receive_push_notification`: boolean/null; `receive_sms`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/stores/{store_id}/staff/invitations`** — Invitations
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `access_package`, `created_at`, `data`, `employee_id`, `full_name`, `id`, `invitations`, `items`, `monthly_salary`, `name`, `pay_day_label`, `permission_count`, `phone`, `phone_number`, `role`, `role_key`, `role_name`, `salary_date`, `user_id`
- **POST `/api/v1/stores/{store_id}/staff/invitations/{invitation_id}/approve`** — Approve
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, Approve): `approved`*: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **DELETE `/api/v1/stores/{store_id}/staff/invitations/{invitation_id}`** — Cancel
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### seller_auth_api_repository
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **POST `/api/v1/auth/seller/login`** — Seller Login
  - Body (application/json, UserLogin): `phone_number`*: string; `password`*: string; `preferred_language`: string/null
  - Response 200: TokenResponse → `access_token`*: string; `refresh_token`*: string; `token_type`: string; `role`*: string; `user_id`*: integer; `preferred_language`*: string; `expires_in`*: integer; `refresh_expires_in`*: integer; `user`*: UserInfo
  - Ilova o‘qiydigan javob kalitlari: `access_token`, `error`, `id`, `name`, `phone_number`, `success`, `user`
- **POST `/api/v1/customer/forgot-password`** — Forgot Password
  - Ilova yuboradigan body kalitlari: `phone_number`
  - Body (application/json, ForgotPasswordRequest): `phone_number`*: string
  - Response 200: ForgotPasswordResponse → `success`*: boolean; `message`*: string; `phone_number`*: string; `user_exists`*: boolean; `sms_sent`: boolean
- **POST `/api/v1/customer/forgot-password/verify`** — Verify Forgot Password
  - Query: `phone_number`
  - Ilova yuboradigan body kalitlari: `code`, `phone`
  - Body (application/json, ForgotPasswordVerifyRequest): `phone`*: string; `code`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `reset_token`, `success`

### seller_order_api_repository
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **PATCH `/api/v1/commerce/orders/{order_id}/status`** — Update Order Status
  - Ilova yuboradigan body kalitlari: `status`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, OrderUpdateStatus): `status`*: OrderStatus
  - Response 200: OrderResponse → `id`*: integer; `customer_id`*: integer; `store_id`*: integer; `status`*: string; `order_type`*: string; `delivery_time`: string/null; `total_amount`*: number; `delivery_address`: string/null; `delivery_lat`: number/null; `delivery_lng`: number/null; `trip_id`: integer/null; `coupon_code`: string/null; `discount_amount`: number; `service_fee`: number; `payment_method`: ?/null; `payment_status`: ?/null; `created_at`*: string; `updated_at`: string/null; `items`*: array<OrderItemResponse>

### seller_product_api_repository
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **PATCH `/api/v1/commerce/seller/products/{product_id}/toggle-stock`** — Toggle Seller Product Stock
  - Ilova yuboradigan body kalitlari: `in_stock`
  - Body (application/json): erkin JSON
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/commerce/categories`** — Get Categories
  - Server qabul qiladigan param/header: `is_root`(query), `category_slug`(query), `all_flat`(query), `is_shops`(query), `is_restaurant`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `categories`, `items`
- **GET `/api/v1/commerce/master-products`** — List Master Products
  - Query: `page`
  - Server qabul qiladigan param/header: `search`(query), `category_id`(query), `menu_category_id`(query), `is_shops`(query), `is_restaurant`(query), `brand`(query), `is_active`(query), `page`(query), `limit`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `items`

### auth_repository
**Ishlatadigan sahifalar:** dashboard_tab_view, forgot_password_view, login_view, profile_destination_views, profile_tab_view, store_selection_view

- **GET `/api/v1/seller/profile`** — Read Profile
  - Server qabul qiladigan param/header: `Accept-Language`(header), `X-App-Version`(header)
  - Response 200: SellerProfileResponse → `success`: boolean; `status_code`: integer; `data`*: SellerProfileData; `id`*: integer; `full_name`*: string; `phone_number`*: string/null; `email`*: string/null; `avatar_url`*: string/null; `role`*: string; `created_at`*: string/null
- **POST `/api/v1/auth/seller/login`** — Seller Login
  - Ilova yuboradigan body kalitlari: `password`, `phone_number`, `preferred_language`
  - Body (application/json, UserLogin): `phone_number`*: string; `password`*: string; `preferred_language`: string/null
  - Response 200: TokenResponse → `access_token`*: string; `refresh_token`*: string; `token_type`: string; `role`*: string; `user_id`*: integer; `preferred_language`*: string; `expires_in`*: integer; `refresh_expires_in`*: integer; `user`*: UserInfo
  - Ilova o‘qiydigan javob kalitlari: `access_token`, `data`, `refresh_token`, `user`
- **POST `/api/v1/customer/forgot-password`** — Forgot Password
  - Ilova yuboradigan body kalitlari: `phone_number`
  - Body (application/json, ForgotPasswordRequest): `phone_number`*: string
  - Response 200: ForgotPasswordResponse → `success`*: boolean; `message`*: string; `phone_number`*: string; `user_exists`*: boolean; `sms_sent`: boolean
- **POST `/api/v1/customer/forgot-password/verify`** — Verify Forgot Password
  - Ilova yuboradigan body kalitlari: `code`, `phone`
  - Body (application/json, ForgotPasswordVerifyRequest): `phone`*: string; `code`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `error`, `reset_token`, `success`
- **POST `/api/v1/customer/forgot-password/reset`** — Reset Password
  - Ilova yuboradigan body kalitlari: `new_password`, `phone`, `reset_token`
  - Body (application/json, ForgotPasswordResetRequest): `phone`*: string; `reset_token`*: string; `new_password`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/auth/logout`** — Logout
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### change_password_repository
**Ishlatadigan sahifalar:** change_password_view

- **POST `/api/v1/seller/change-password`** — Change Seller Password
  - Ilova yuboradigan body kalitlari: `confirm_password`, `current_password`, `logout_other_devices`, `new_password`
  - Body (application/json, PasswordChange): `current_password`*: string; `new_password`*: string; `confirm_password`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### communication_history_repository
**Ishlatadigan sahifalar:** communication_history_view

- **GET `/api/v1/stores/{}/communications`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `data`, `delivered`, `delivery_percent`, `failed_count`, `items`, `pending_count`, `push_count`, `records`, `sms_count`, `telegram_count`, `total_sent`

### courier_handoff_repository
**Ishlatadigan sahifalar:** courier_handoff_success_view, courier_handoff_view

- **POST `/api/v1/commerce/seller/orders/{order_id}/retry-delivery`** — Retry Seller Order Delivery
  - Ilova yuboradigan body kalitlari: `note`, `reason`
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### credit_sale_repository
**Ishlatadigan sahifalar:** credit_sale_confirmation_view, credit_sale_view

- **POST `/api/v1/stores/{store_id}/debts`** — Create Debt
  - Ilova yuboradigan body kalitlari: `amount`, `debtor_id`, `due_date`, `initial_payment`, `note`, `notify_sms`, `total_amount`
  - Server qabul qiladigan param/header: `Idempotency-Key`(header), `Accept-Language`(header)
  - Body (application/json, app__schemas__seller_debts__DebtCreate): `debtor_id`*: integer; `amount`*: number/string; `due_date`: string/null; `note`: string/null; `source`: string; `order_id`: integer/null; `send_sms_notification`: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/pos/sales`** — Checkout
  - Ilova yuboradigan body kalitlari: `debt_amount`, `debtor_id`, `discount_amount`, `is_credit`, `items`, `paid_amount`, `payment_method`, `product_id`, `quantity`, `unit_price`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, Checkout): `offline_id`*: string; `shift_id`*: integer; `items`*: array<Line>; `subtotal`*: number/string; `discount_total`: number/string; `total_amount`*: number/string; `payment_method`*: string; `paid_amount`*: number/string; `change_amount`: number/string; `cash_amount`: number/string/null; `card_amount`: number/string/null; `debtor_id`: integer/null; `sold_at`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### dashboard_repository
**Ishlatadigan sahifalar:** dashboard_destination_views, dashboard_tab_view, main_shell_view, orders_tab_view, store_selection_view

- **GET `/api/v1/commerce/seller/statistics`** — Get Seller Statistics
  - Response 200: SellerStatisticsResponse → `orders_count_7d`*: integer; `product_count`*: integer; `store_count`*: integer; `restaurant_count`*: integer; `revenue_7d`*: number; `revenue_today`: number; `orders_count_today`: integer; `revenue_yesterday`: number; `stores_daily_revenue`*: array<SellerStatStoreRevenue>; `recent_orders`*: array<SellerStatRecentOrder>
  - Ilova o‘qiydigan javob kalitlari: `active_orders_summary`, `average_order_value`, `avg_order_value`, `daily_growth_percent`, `daily_revenue`, `data`, `day_1`, `day_2`, `day_3`, `day_4`, `day_5`, `day_6`, `day_7`, `financial_metrics`, `fri`, `is_active`, `is_open`, `low_stock_count`, `mon`, `name`, `new_orders_count`, `order_count`, `orders_count`, `orders_count_today`, `pending_orders_count`, `product_count`, `revenue`, `revenue_30d`, `revenue_7d`, `revenue_change_percent`, `revenue_last_30_days`, `revenue_last_7_days`, `revenue_today`, `revenue_yesterday`, `sat`, `store_name`, `stores_daily_revenue`, `sun`, `thu`, `today_orders_count`
- **GET `/api/v1/seller/dashboard/summary`** — Seller Dashboard Summary
  - Server qabul qiladigan param/header: `store_id`*(query)
  - Response 200: SellerDashboardSummaryResponse → `success`: boolean; `data`*: SellerDashboardData
  - Ilova o‘qiydigan javob kalitlari: `active_orders_summary`, `average_order_value`, `avg_order_value`, `daily_growth_percent`, `daily_revenue`, `data`, `day_1`, `day_2`, `day_3`, `day_4`, `day_5`, `day_6`, `day_7`, `financial_metrics`, `fri`, `is_active`, `is_open`, `low_stock_count`, `mon`, `name`, `new_orders_count`, `order_count`, `orders_count`, `orders_count_today`, `pending_orders_count`, `product_count`, `revenue`, `revenue_30d`, `revenue_7d`, `revenue_change_percent`, `revenue_last_30_days`, `revenue_last_7_days`, `revenue_today`, `revenue_yesterday`, `sat`, `store_name`, `stores_daily_revenue`, `sun`, `thu`, `today_orders_count`
- **GET `/api/v1/commerce/seller/product-analytics`** — Get Seller Products Analytics
  - Server qabul qiladigan param/header: `store_id`(query)
  - Response 200: SellerProductAnalyticsResponse → `period_start`*: string; `period_end`*: string; `stores`*: array<SellerSmsStore>; `top_products`*: array<SellerProductAnalyticsItem>; `stock_products`*: array<SellerProductAnalyticsItem>; `warehouse_items`*: array<SellerWarehouseAnalyticsItem>; `tracked_product_count`*: integer; `low_stock_product_count`*: integer; `low_stock_warehouse_count`*: integer
  - Ilova o‘qiydigan javob kalitlari: `active_orders_summary`, `average_ticket`, `category`, `category_name`, `critical_alerts`, `data`, `financial_metrics`, `gross_revenue`, `id`, `image`, `image_url`, `is_low_stock`, `name`, `new_orders_count`, `orders_count`, `preparing_count`, `price`, `product_id`, `quantity_sold`, `ready_for_pickup`, `remaining`, `remaining_quantity`, `revenue`, `revenue_growth_pct`, `stock_products`, `store_name`, `store_slug`, `top_products`, `unit`

### debt_calendar_repository
**Ishlatadigan sahifalar:** debt_repayment_calendar_view

- **GET `/api/v1/stores/{store_id}/debts/calendar`** — Calendar
  - Server qabul qiladigan param/header: `month`*(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `customer_name`, `data`, `day`, `description`, `due_hint`, `full_name`, `id`, `month_expected`, `overdue_amount`, `overdue_entries`, `phone`, `reference`, `today_entries`, `upcoming_entries`

### debt_document_repository
**Ishlatadigan sahifalar:** debtor_document_detail_view

- **GET `/api/v1/stores/{store_id}/debts/{debt_id}`** — Debt Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `debt`, `items`, `transactions`

### debt_notification_target
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **GET `/api/v1/stores/{store_id}/debts/{debt_id}`** — Debt Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `debt`, `debtor`, `debtor_id`, `due_date`, `full_name`, `overdue_amount`, `phone`, `total_debt`
- **GET `/api/v1/stores/{store_id}/debtors/{debtor_id}`** — Debtor Detail
  - Server qabul qiladigan param/header: `status`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `debt`, `debtor`, `debtor_id`, `due_date`, `full_name`, `overdue_amount`, `phone`, `total_debt`

### debt_repository
**Ishlatadigan sahifalar:** financial_overview_view

- **GET `/api/v1/commerce/seller/debts`** — Get Debts
  - Query: `limit`, `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `q`(query), `start_date`(query), `end_date`(query), `creditor_type`(query), `type_source`(query), `creditor_phone`(query), `creditor_name`(query), `status`(query), `sort_by_debt`(query), `sort_by_due_date`(query), `skip`(query), `limit`(query)
  - Response 200: DebtListResponse → `items`*: array<DebtResponse>; `total`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `debts`, `items`
- **POST `/api/v1/commerce/seller/debts/{debt_id}/transactions`** — Create Debt Transaction
  - Ilova yuboradigan body kalitlari: `amount`, `type`
  - Body (application/json, DebtTransactionCreate): `amount`*: number; `type`*: DebtTransactionType; `description`: string/null; `idempotency_key`: string/null
  - Response 200: DebtTransactionResponse → `id`*: integer; `debt_id`*: integer; `amount`*: number; `type`*: DebtTransactionType; `description`: string/null; `created_at`*: string

### debtor_dashboard_repository
**Ishlatadigan sahifalar:** credit_sale_confirmation_view, debt_registration_view, debt_repayment_calendar_view, debtor_dashboard_view, debtor_filters_view, debtor_search_view, sms_message_details_view

- **GET `/api/v1/stores/{store_id}/debtors`** — Debtors
  - Query: `limit`, `store_id`
  - Server qabul qiladigan param/header: `search`(query), `status`(query), `sort`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `balance`, `collected_today`, `customer_name`, `data`, `debtors`, `debts`, `due_7d`, `due_7d_count`, `due_date`, `due_today`, `due_today_count`, `full_name`, `id`, `installment_count`, `items`, `name`, `overdue_amount`, `overdue_days`, `phone`, `phone_number`, `remaining_amount`, `schedule_label`, `summary`, `total_balance`, `total_debt`, `total_debt_amount`, `total_debtors_count`
- **GET `/api/v1/commerce/seller/debts`** — Get Debts
  - Query: `limit`, `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `q`(query), `start_date`(query), `end_date`(query), `creditor_type`(query), `type_source`(query), `creditor_phone`(query), `creditor_name`(query), `status`(query), `sort_by_debt`(query), `sort_by_due_date`(query), `skip`(query), `limit`(query)
  - Response 200: DebtListResponse → `items`*: array<DebtResponse>; `total`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `balance`, `collected_today`, `customer_name`, `data`, `debtors`, `debts`, `due_7d`, `due_7d_count`, `due_date`, `due_today`, `due_today_count`, `full_name`, `id`, `installment_count`, `items`, `name`, `overdue_amount`, `overdue_days`, `phone`, `phone_number`, `remaining_amount`, `schedule_label`, `summary`, `total_balance`, `total_debt`, `total_debt_amount`, `total_debtors_count`
- **POST `/api/v1/stores/{store_id}/debtors/{debtor_id}/payments`** — Payment
  - Ilova yuboradigan body kalitlari: `amount`
  - Server qabul qiladigan param/header: `Idempotency-Key`(header), `Accept-Language`(header)
  - Body (application/json, PaymentCreate): `debt_id`: integer/null; `amount`*: number/string; `payment_method`: string; `note`: string/null; `send_sms_receipt`: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/debts`** — Create Debt
  - Ilova yuboradigan body kalitlari: `amount`, `debtor_id`
  - Server qabul qiladigan param/header: `Idempotency-Key`(header), `Accept-Language`(header)
  - Body (application/json, app__schemas__seller_debts__DebtCreate): `debtor_id`*: integer; `amount`*: number/string; `due_date`: string/null; `note`: string/null; `source`: string; `order_id`: integer/null; `send_sms_notification`: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### debtor_profile_repository
**Ishlatadigan sahifalar:** debtor_profile_view, sms_message_details_view

- **GET `/api/v1/stores/{store_id}/debtors/{debtor_id}`** — Debtor Detail
  - Query: `limit`, `page`, `status`
  - Server qabul qiladigan param/header: `status`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `address`, `data`, `debtor`, `debts`, `has_next`, `name`, `pagination`

### debtor_search_repository
**Ishlatadigan sahifalar:** credit_sale_view, debtor_search_view, new_debtor_view

- **GET `/api/v1/stores/{store_id}/debtors`** — Debtors
  - Server qabul qiladigan param/header: `search`(query), `status`(query), `sort`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `badge`, `balance`, `data`, `debtors`, `full_name`, `id`, `items`, `last_credit_date`, `name`, `overdue_amount`, `overdue_days`, `phone`, `phone_number`, `sale_total`, `total_debt`
- **POST `/api/v1/stores/{store_id}/debtors`** — Create Debtor
  - Ilova yuboradigan body kalitlari: `address`, `full_name`, `note`, `phone`, `secondary_phone`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, DebtorCreate): `full_name`*: string; `phone`*: string; `note`: string/null; `credit_limit`: number/string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `full_name`, `id`, `phone`, `total_debt`

### employee_audit_repository
**Ishlatadigan sahifalar:** employee_audit_view

- **GET `/api/v1/seller/staff/{staff_id}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Query: `store_id`
  - Ilova o‘qiydigan javob kalitlari: `action`, `category`, `created_at`, `data`, `description`, `id`, `items`, `logs`, `reference`, `title`

### employee_notification_settings_repository
**Ishlatadigan sahifalar:** employee_notification_settings_view, staff_notification_management_view

- **GET `/api/v1/seller/notification-preferences`** — Get Notification Preferences
  - Query: `store_id`
  - Server qabul qiladigan param/header: `store_id`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `connected`, `preferences`, `push_enabled`, `telegram_enabled`
- **GET `/api/v1/seller/telegram/status`** — Telegram Status
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `connected`, `preferences`, `push_enabled`, `telegram_enabled`
- **PUT `/api/v1/seller/notification-preferences`** — Update Notification Preferences
  - Query: `store_id`
  - Ilova yuboradigan body kalitlari: `push_enabled`, `telegram_enabled`
  - Server qabul qiladigan param/header: `store_id`(query)
  - Body (application/json, SellerNotificationPreferences): `push_enabled`: boolean; `sound_enabled`: boolean; `telegram_enabled`: boolean; `category_channels`: object; `muted_types`: array<string>
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### employee_profile_repository
**Ishlatadigan sahifalar:** employee_profile_view

- **GET `/api/v1/seller/profile`** — Read Profile
  - Server qabul qiladigan param/header: `Accept-Language`(header), `X-App-Version`(header)
  - Response 200: SellerProfileResponse → `success`: boolean; `status_code`: integer; `data`*: SellerProfileData; `id`*: integer; `full_name`*: string; `phone_number`*: string/null; `email`*: string/null; `avatar_url`*: string/null; `role`*: string; `created_at`*: string/null
  - Ilova o‘qiydigan javob kalitlari: `created_at`, `data`, `full_name`, `id`, `monthly_salary`, `name`, `pay_day`, `phone`, `phone_number`, `role`, `role_name`, `start_date`, `status`, `store_name`
- **GET `/api/v1/stores/{store_id}/staff/{staff_id}`** — Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `created_at`, `data`, `full_name`, `id`, `monthly_salary`, `name`, `pay_day`, `phone`, `phone_number`, `role`, `role_name`, `start_date`, `status`, `store_name`
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}`** — Update
  - Ilova yuboradigan body kalitlari: `status`, `suspended`, `terminated`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StaffUpdate): `role_id`: integer/null; `status`: string/null; `receive_bot_notification`: boolean/null; `receive_push_notification`: boolean/null; `receive_sms`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### employee_salary_settings_repository
**Ishlatadigan sahifalar:** employee_profile_view, employee_salary_settings_view

- **GET `/api/v1/stores/{store_id}/staff/{staff_id}/salary-config`** — Config
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `effective_date`, `employee_name`, `monthly_salary`, `pay_day`, `reason`, `role`, `status`, `store_name`
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}/salary-config`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `monthly_salary`, `pay_day`, `reason`

### expense_analytics_repository
**Ishlatadigan sahifalar:** expense_analytics_view

- **GET `/api/v1/stores/{store_id}/expenses/analytics`** — Analytics
  - Server qabul qiladigan param/header: `period`(query), `from`(query), `to`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `average_footnote`, `change`, `chart_average`, `data`, `fixed_share`, `fixed_summary`, `fixed_total`, `largest_category`, `largest_category_amount`, `largest_category_share`, `paid_share`, `paid_total`, `pending_caption`, `pending_share`, `pending_total`, `previous_month_total`, `total`, `variable_share`, `variable_summary`, `variable_total`

### expense_category_repository
**Ishlatadigan sahifalar:** expense_categories_view, expense_create_view

- **GET `/api/v1/stores/{store_id}/expense-categories`** — Categories
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `categories`, `data`, `description`, `icon`, `id`, `is_archived`, `items`, `name`, `spent_amount`, `subtitle`, `transactions_count`
- **POST `/api/v1/stores/{store_id}/expense-categories`** — Create Category
  - Ilova yuboradigan body kalitlari: `description`, `icon`, `name`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, CategoryCreate): `name`*: string; `icon`: string; `color`: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **PATCH `/api/v1/stores/{store_id}/expense-categories/{category_id}`** — Update Category
  - Ilova yuboradigan body kalitlari: `description`, `icon`, `name`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, CategoryUpdate): `name`: string/null; `icon`: string/null; `color`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### expense_obligations_repository
**Ishlatadigan sahifalar:** obligation_payment, recurring_expenses_view, store_expenses_dashboard_view

- **GET `/api/v1/stores/{store_id}/expenses/obligations`** — Obligations
  - Server qabul qiladigan param/header: `month`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/payroll/pay`** — Pay
  - Ilova yuboradigan body kalitlari: `amount`, `note`, `payment_method`, `period`, `staff_id`
  - Server qabul qiladigan param/header: `Idempotency-Key`*(header), `Accept-Language`(header)
  - Body (application/json, PayrollPay): `staff_id`*: integer; `amount`*: number/string; `payment_method`*: string; `period`*: string; `note`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}/pay`** — Pay Recurring
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### expense_repository
**Ishlatadigan sahifalar:** financial_overview_view

- **GET `/api/v1/commerce/seller/expenses`** — Get Store Expenses
  - Query: `limit`, `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `category`(query), `staff_id`(query), `start_date`(query), `end_date`(query), `skip`(query), `limit`(query)
  - Response 200: StoreExpenseListResponse → `items`*: array<StoreExpenseResponse>; `total`*: number; `count`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `expenses`, `items`
- **POST `/api/v1/commerce/seller/expenses`** — Create Store Expense
  - Ilova yuboradigan body kalitlari: `amount`, `category`, `expense_date`, `store_id`, `title`
  - Body (application/json, StoreExpenseCreate): `store_id`*: integer; `category`*: string; `title`*: string; `amount`*: number; `expense_date`: string/null; `staff_id`: integer/null; `staff_name`: string/null; `note`: string/null
  - Response 200: StoreExpenseResponse → `id`*: integer; `store_id`*: integer; `created_by`*: integer; `category`*: string; `title`*: string; `amount`*: number; `expense_date`*: string; `staff_id`: integer/null; `staff_name`: string/null; `note`: string/null; `created_at`*: string; `updated_at`: string/null

### moderation_detail_repository
**Ishlatadigan sahifalar:** moderation_detail_view

- **GET `/api/v1/stores/{store_id}/moderation/{kind}/{item_id}`** — Moderation Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`

### notification_repository
**Ishlatadigan sahifalar:** notifications_view, orders_tab_view, profile_tab_view

- **GET `/api/v1/notifications`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `data`, `items`
- **POST `/api/v1/notifications/{}/read`** ⚠️ (backend OpenAPI’da topilmadi)

- **POST `/api/v1/notifications/read-all`** ⚠️ (backend OpenAPI’da topilmadi)

- **POST `/api/v1/seller/notifications/{notification_id}/read`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `reply`

### order_repository
**Ishlatadigan sahifalar:** courier_handoff_success_view, courier_handoff_view, dashboard_tab_view, order_detail_view, orders_tab_view

- **GET `/api/v1/commerce/seller/orders`** — Get Seller Orders
  - Server qabul qiladigan param/header: `store_id`(query), `status`(query), `page`(query), `limit`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/commerce/orders/{order_id}`** — Get Order Detail
  - Response 200: MyOrderDetailResponse → `id`*: integer; `order_number`*: string; `trip_id`: integer/null; `store`: ?/null; `status`*: string; `order_note`: string/null; `total_amount`*: number; `discount_amount`*: number; `service_fee`: number; `payment`*: PaymentMeta; `created_at`*: string; `items`*: array<MyOrderItemResponse>; `rating`: ?/null; `order_type`: string/null; `delivery_time`: string/null; `subtotal`*: number; `delivering_fee`*: number; `commission_tier`: OrderCommissionTierInfo; `shipping_address`: string/null; `delivery_lat`: number/null; `delivery_lng`: number/null; `updated_at`: string/null; `recipient_name`: string/null; `recipient_phone`: string/null; `sender_name`: string/null; `sender_phone`: string/null; `delivery_instructions`: string/null
  - Ilova o‘qiydigan javob kalitlari: `data`, `id`
- **PATCH `/api/v1/commerce/seller/orders/{order_id}/status`** — Update Order Status
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, OrderUpdateStatus): `status`*: OrderStatus
  - Response 200: OrderResponse → `id`*: integer; `customer_id`*: integer; `store_id`*: integer; `status`*: string; `order_type`*: string; `delivery_time`: string/null; `total_amount`*: number; `delivery_address`: string/null; `delivery_lat`: number/null; `delivery_lng`: number/null; `trip_id`: integer/null; `coupon_code`: string/null; `discount_amount`: number; `service_fee`: number; `payment_method`: ?/null; `payment_status`: ?/null; `created_at`*: string; `updated_at`: string/null; `items`*: array<OrderItemResponse>
- **PATCH `/api/v1/commerce/orders/{order_id}/status`** — Update Order Status
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, OrderUpdateStatus): `status`*: OrderStatus
  - Response 200: OrderResponse → `id`*: integer; `customer_id`*: integer; `store_id`*: integer; `status`*: string; `order_type`*: string; `delivery_time`: string/null; `total_amount`*: number; `delivery_address`: string/null; `delivery_lat`: number/null; `delivery_lng`: number/null; `trip_id`: integer/null; `coupon_code`: string/null; `discount_amount`: number; `service_fee`: number; `payment_method`: ?/null; `payment_status`: ?/null; `created_at`*: string; `updated_at`: string/null; `items`*: array<OrderItemResponse>

### payroll_dashboard_repository
**Ishlatadigan sahifalar:** payroll_dashboard_view

- **GET `/api/v1/stores/{store_id}/payroll`** — Payroll
  - Server qabul qiladigan param/header: `month`*(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `avatar_url`, `data`, `employees`, `full_name`, `id`, `items`, `monthly_salary`, `name`, `paid_amount`, `payment_date`, `payment_method`, `role`, `role_name`, `salary`, `staff_id`, `status`

### platform_settlement_repository
**Ishlatadigan sahifalar:** platform_settlements_view

- **GET `/api/v1/stores/{store_id}/finance/settlements`** — Settlements
  - Server qabul qiladigan param/header: `year`*(query), `month`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `logistics`, `next_payout_date`, `online_orders_count`, `paid_orders_count`, `summary`, `unsettled_orders_count`, `voucher_compensation`
- **GET `/api/v1/stores/{store_id}/finance/settlements/history`** — History
  - Query: `limit`, `page`
  - Server qabul qiladigan param/header: `year`*(query), `month`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `logistics`, `next_payout_date`, `online_orders_count`, `paid_orders_count`, `summary`, `unsettled_orders_count`, `voucher_compensation`

### pos_analytics_repository
**Ishlatadigan sahifalar:** pos_analytics_view

- **GET `/api/v1/stores/{store_id}/analytics`** — Analytics
  - Server qabul qiladigan param/header: `period`(query), `from`(query), `to`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `average_check`, `average_receipt`, `comparison`, `credit_amount`, `credit_percent`, `data`, `kpi`, `orders`, `products_sold`, `receipt_count`, `revenue`, `revenue_change`, `total_sales`, `units_per_hour`

### pos_register_shift_repository
**Ishlatadigan sahifalar:** pos_register_shift_view

- **GET `/api/v1/stores/{store_id}/pos/shifts/current`** — Current
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `cash_in`, `cash_out`, `cash_sales`, `cashier_id`, `cashier_name`, `counted_cash`, `data`, `debt_customers`, `debt_repayments`, `debt_total`, `expected_cash`, `id`, `is_open`, `online_count`, `online_total`, `opened_at`, `opening_cash`, `receipts_count`, `refunds`, `shift_id`, `terminal_count`, `terminal_total`, `total_sales`
- **POST `/api/v1/stores/{store_id}/pos/shifts/{shift_id}/close`** — Close
  - Ilova yuboradigan body kalitlari: `counted_cash`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, CloseShift): `actual_cash`*: number/string; `note`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/pos/shifts/open`** — Open Shift
  - Ilova yuboradigan body kalitlari: `opening_cash`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, OpenShift): `opening_cash`*: number/string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### pos_sales_history_repository
**Ishlatadigan sahifalar:** pos_sales_history_view

- **GET `/api/v1/stores/{store_id}/pos/sales`** — History
  - Query: `store_id`
  - Server qabul qiladigan param/header: `search`(query), `payment_method`(query), `status`(query), `cashier_id`(query), `from`(query), `to`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `cashier_name`, `change_amount`, `created_at`, `customer_name`, `customer_phone`, `data`, `id`, `items`, `items_count`, `items_summary`, `payment_method`, `refund_reason`, `sale_number`, `sales`, `sold_at`, `status`, `total`, `total_amount`
- **GET `/api/v1/commerce/seller/sales`** — Get Sales
  - Query: `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `start_date`(query), `end_date`(query), `payment_method`(query), `is_paid`(query), `skip`(query), `limit`(query)
  - Response 200: SaleListResponse → `items`*: array<SaleResponse>; `total`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `cashier_name`, `change_amount`, `created_at`, `customer_name`, `customer_phone`, `data`, `id`, `items`, `items_count`, `items_summary`, `payment_method`, `refund_reason`, `sale_number`, `sales`, `sold_at`, `status`, `total`, `total_amount`
- **POST `/api/v1/stores/{store_id}/pos/sales/{sale_id}/refund`** — Refund
  - Ilova yuboradigan body kalitlari: `amount`, `reason`, `refund_id`
  - Server qabul qiladigan param/header: `Idempotency-Key`*(header), `Accept-Language`(header)
  - Body (application/json, Refund): `reason`*: string; `refund_method`*: string; `items`*: array<RefundLine>
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### pos_transaction_details_repository
**Ishlatadigan sahifalar:** pos_sales_history_view, pos_transaction_details_view

- **GET `/api/v1/stores/{store_id}/pos/sales/{sale_id}`** — Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `barcode`, `cashier_name`, `change_amount`, `created_at`, `data`, `fiscal_module`, `items`, `name`, `paid_amount`, `payment_method`, `price`, `product_name`, `quantity`, `receipt_series`, `refund_reason`, `refunded_amount`, `register_name`, `sale_number`, `shift_name`, `sold_at`, `status`, `store_name`, `terminal_rrn`, `total`, `total_amount`, `unit_price`
- **POST `/api/v1/stores/{store_id}/pos/sales/{sale_id}/refund`** — Refund
  - Ilova yuboradigan body kalitlari: `amount`, `item_indexes`, `reason`
  - Server qabul qiladigan param/header: `Idempotency-Key`*(header), `Accept-Language`(header)
  - Body (application/json, Refund): `reason`*: string; `refund_method`*: string; `items`*: array<RefundLine>
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### product_edit_repository
**Ishlatadigan sahifalar:** product_edit_view

- **PATCH `/api/v1/commerce/seller/stores/{}/products/{}`** ⚠️ (backend OpenAPI’da topilmadi)


### product_form_repository
**Ishlatadigan sahifalar:** product_form_view

- **POST `/api/v1/commerce/products`** — Create Product
  - Body (multipart/form-data, Body_create_product_api_v1_commerce_products_post): `store_id`*: integer; `category_id`: integer/null; `menu_category_id`: integer/null; `master_product_id`: integer/null; `name`*: string; `description`: string/null; `price`*: number; `sale_unit`: string; `quantity_step`: number; `min_quantity`: number; `discount`: number; `commission_override_type`: string/null; `commission_override_value`: number/null; `prep_average_time`: integer/null; `mxikCode`: string/null; `product_bar_code`: string/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: string/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean/null; `requires_drink_holder`: boolean/null; `max_delivery_time`: integer/null; `availability_mode`: string/null; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: string/null; `ingredients`: string/null; `attributes`: string/null; `variations`: string/null; `product_type`: string/null; `image`: string/null; `images`: array<string>; `video`: string/null; `variation_images`: array<string>
  - Response 200: ProductResponse → `mxikCode`: string/null; `name`*: string; `description`: string/null; `price`*: number; `sale_unit`: string; `quantity_step`: number; `min_quantity`: number; `discount`: number; `commission_override_type`: string/null; `commission_override_value`: number/null; `prep_average_time`: integer/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: object/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean/null; `requires_drink_holder`: boolean/null; `max_delivery_time`: integer/null; `availability_mode`: string/null; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: string/null; `id`*: integer; `category_id`: integer/null; `menu_category_id`: integer/null; `master_product_id`: integer/null; `product_slug`: string/null; `rate`*: number; `product_bar_code`: string/null; `current_quantity`: number; `is_available`: boolean; `image_url`: string/null; `image_urls`: array/null; `video_url`: string/null; `category_breadcrumb`: array/null; `final_price`*: number; `is_featured`: boolean/null; `sales_count`: integer/null; `review_count`: integer; `store`: ?/null; `has_variations`: boolean; `is_in_cart`: boolean; `cart_quantity`: number; `cart_variation_ids`: array<integer>; `ingredients`: array<ProductIngredientResponse>; `product_type`: string; `selection_groups`: array<SelectionGroupOut>; `moderation_status`: string; `rejection_reason`: string/null; `moderated_at`: string/null
- **PUT `/api/v1/commerce/products/{product_id}`** — Update Product
  - Body (multipart/form-data, Body_update_product_api_v1_commerce_products__product_id__put): `category_id`: integer/null; `menu_category_id`: integer/null; `name`: string/null; `description`: string/null; `price`: number/null; `sale_unit`: string/null; `quantity_step`: number/null; `min_quantity`: number/null; `discount`: number/null; `commission_override_type`: string/null; `commission_override_value`: number/null; `prep_average_time`: integer/null; `mxikCode`: string/null; `product_bar_code`: string/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: string/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean/null; `requires_drink_holder`: boolean/null; `max_delivery_time`: integer/null; `availability_mode`: string/null; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: string/null; `ingredients`: string/null; `attributes`: string/null; `variations`: string/null; `product_type`: string/null; `image`: string/null; `images`: array<string>; `image_urls`: string/null; `video`: string/null; `variation_images`: array<string>
  - Response 200: ProductResponse → `mxikCode`: string/null; `name`*: string; `description`: string/null; `price`*: number; `sale_unit`: string; `quantity_step`: number; `min_quantity`: number; `discount`: number; `commission_override_type`: string/null; `commission_override_value`: number/null; `prep_average_time`: integer/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: object/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean/null; `requires_drink_holder`: boolean/null; `max_delivery_time`: integer/null; `availability_mode`: string/null; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: string/null; `id`*: integer; `category_id`: integer/null; `menu_category_id`: integer/null; `master_product_id`: integer/null; `product_slug`: string/null; `rate`*: number; `product_bar_code`: string/null; `current_quantity`: number; `is_available`: boolean; `image_url`: string/null; `image_urls`: array/null; `video_url`: string/null; `category_breadcrumb`: array/null; `final_price`*: number; `is_featured`: boolean/null; `sales_count`: integer/null; `review_count`: integer; `store`: ?/null; `has_variations`: boolean; `is_in_cart`: boolean; `cart_quantity`: number; `cart_variation_ids`: array<integer>; `ingredients`: array<ProductIngredientResponse>; `product_type`: string; `selection_groups`: array<SelectionGroupOut>; `moderation_status`: string; `rejection_reason`: string/null; `moderated_at`: string/null
- **GET `/api/v1/commerce/seller/products/{product_id}`** — Get Seller Product Detail
  - Response 200: SellerProductDetailResponse → `id`*: integer; `store_id`*: integer; `category_id`: integer/null; `menu_category_id`: integer/null; `name`*: object; `description`: object/null; `price`*: number; `sale_unit`: string; `quantity_step`: number; `min_quantity`: number; `discount`*: number; `commission_override_type`: string/null; `commission_override_value`: number/null; `product_slug`*: string; `image_url`: string/null; `video_url`: string/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: object/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean; `requires_drink_holder`: boolean; `max_delivery_time`: integer/null; `is_active`*: boolean; `category_slug`: string/null; `category_breadcrumb`: array/null; `prep_average_time`: integer/null; `mxikCode`: string/null; `product_bar_code`: string/null; `current_quantity`: number; `is_available`: boolean; `attributes`*: object; `ingredients`: array<ProductIngredientResponse>; `variations`*: array<SellerProductVariationResponse>; `product_type`: string; `selection_groups`: array<SelectionGroupOut>; `availability_mode`: string; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: object/null; `moderation_status`: string; `rejection_reason`: string/null; `moderated_at`: string/null
- **GET `/api/v1/commerce/menu-categories`** — List Menu Categories
  - Query: `is_active`
  - Server qabul qiladigan param/header: `is_active`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `is_has_child`, `name`, `parent_id`, `path_name`
- **GET `/api/v1/commerce/categories`** — Get Categories
  - Query: `all_flat`, `is_shops`
  - Server qabul qiladigan param/header: `is_root`(query), `category_slug`(query), `all_flat`(query), `is_shops`(query), `is_restaurant`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `is_has_child`, `name`, `parent_id`, `path_name`
- **GET `/api/v1/commerce/seller/warehouse-items`** — Get Warehouse Items
  - Query: `is_active`, `limit`, `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `name`(query), `unit`(query), `is_active`(query), `sort_quantity`(query), `current_page`(query), `limit`(query)
  - Response 200: WarehouseItemListResponse → `items`*: array<WarehouseItemResponse>; `max_page`*: integer; `current_page`*: integer; `next_page`: integer/null; `prev_page`: integer/null; `total`*: integer
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `name`, `unit`
- **GET `/api/v1/commerce/attributes/definitions`** — Get Attribute Definitions
  - Server qabul qiladigan param/header: `name`(query), `scope`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `label`, `name`, `terms`
- **GET `/api/v1/commerce/seller/products/{product_id}/selection-groups`** — List all selection groups for a SET product
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `extra_price`, `id`, `max_selection`, `min_selection`, `name`, `options`, `product_id`, `product_name`, `quantity`, `required`, `variation_id`
- **DELETE `/api/v1/commerce/seller/selection-groups/{group_id}`** — Delete a selection group and all its options
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **POST `/api/v1/commerce/seller/products/{product_id}/selection-groups`** — Create a selection group for a SET product
  - Body (application/json, SelectionGroupCreate): `name`*: object; `description`: object/null; `required`: boolean; `min_selection`: integer; `max_selection`: integer; `display_order`: integer
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **PATCH `/api/v1/commerce/seller/selection-groups/{group_id}`** — Update a selection group
  - Body (application/json, SelectionGroupUpdate): `name`: object/null; `description`: object/null; `required`: boolean/null; `min_selection`: integer/null; `max_selection`: integer/null; `display_order`: integer/null; `is_active`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **DELETE `/api/v1/commerce/seller/selection-options/{option_id}`** — Remove an option from a selection group
  - Ilova yuboradigan body kalitlari: `display_order`, `extra_price`, `product_id`, `quantity`, `variation_id`
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **POST `/api/v1/commerce/seller/selection-groups/{group_id}/options`** — Add an option to a selection group
  - Ilova yuboradigan body kalitlari: `display_order`, `extra_price`, `product_id`, `quantity`, `variation_id`
  - Body (application/json, SelectionOptionCreate): `product_id`*: integer; `variation_id`: integer/null; `quantity`: integer; `extra_price`: number; `display_order`: integer
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **PATCH `/api/v1/commerce/seller/selection-options/{option_id}`** — Update a selection option
  - Ilova yuboradigan body kalitlari: `display_order`, `extra_price`, `quantity`
  - Body (application/json, SelectionOptionUpdate): `quantity`: integer/null; `extra_price`: number/null; `display_order`: integer/null; `is_active`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`
- **GET `/api/v1/commerce/seller/stores/{slug}/products`** — Get Seller Store Products
  - Query: `limit`, `skip`
  - Server qabul qiladigan param/header: `q`(query), `category_slug`(query), `skip`(query), `limit`(query)
  - Response 200: SellerProductListResponse → `items`*: array<SellerStoreProductResponse>; `categories`: array<CategoryMinimalResponse>; `total`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `name`, `products`

### product_repository
**Ishlatadigan sahifalar:** dashboard_destination_views, dashboard_tab_view, products_tab_view

- **GET `/api/v1/commerce/seller/stores/{slug}/products`** — Get Seller Store Products
  - Query: `skip`
  - Server qabul qiladigan param/header: `q`(query), `category_slug`(query), `skip`(query), `limit`(query)
  - Response 200: SellerProductListResponse → `items`*: array<SellerStoreProductResponse>; `categories`: array<CategoryMinimalResponse>; `total`*: integer; `skip`*: integer; `limit`*: integer
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `payload`, `products`
- **GET `/api/v1/commerce/master-products`** — List Master Products
  - Query: `page`
  - Server qabul qiladigan param/header: `search`(query), `category_id`(query), `menu_category_id`(query), `is_shops`(query), `is_restaurant`(query), `brand`(query), `is_active`(query), `page`(query), `limit`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `items`
- **POST `/api/v1/commerce/products/from-master`** — Create Product From Master
  - Ilova yuboradigan body kalitlari: `discount`, `in_stock`, `master_product_id`, `price`, `store_id`
  - Body (application/json, ProductCreateFromMaster): `mxikCode`: string/null; `master_product_id`*: integer; `store_id`*: integer; `price`*: number; `discount`: number; `menu_category_id`: integer/null; `prep_average_time`: integer/null; `in_stock`: boolean; `is_featured`: boolean; `custom_name`: object/null; `custom_description`: object/null; `custom_image_url`: string/null; `custom_bar_code`: string/null
  - Response 200: ProductResponse → `mxikCode`: string/null; `name`*: string; `description`: string/null; `price`*: number; `sale_unit`: string; `quantity_step`: number; `min_quantity`: number; `discount`: number; `commission_override_type`: string/null; `commission_override_value`: number/null; `prep_average_time`: integer/null; `weight`: number/null; `unit`: string/null; `calories`: number/null; `proteins`: number/null; `fats`: number/null; `carbohydrates`: number/null; `dimensions`: string/null; `nutrition_info`: object/null; `temperature_requirement`: string/null; `size_category`: string/null; `is_fragile`: boolean/null; `requires_drink_holder`: boolean/null; `max_delivery_time`: integer/null; `availability_mode`: string/null; `preorder_lead_time`: integer/null; `available_from`: string/null; `availability_note`: string/null; `id`*: integer; `category_id`: integer/null; `menu_category_id`: integer/null; `master_product_id`: integer/null; `product_slug`: string/null; `rate`*: number; `product_bar_code`: string/null; `current_quantity`: number; `is_available`: boolean; `image_url`: string/null; `image_urls`: array/null; `video_url`: string/null; `category_breadcrumb`: array/null; `final_price`*: number; `is_featured`: boolean/null; `sales_count`: integer/null; `review_count`: integer; `store`: ?/null; `has_variations`: boolean; `is_in_cart`: boolean; `cart_quantity`: number; `cart_variation_ids`: array<integer>; `ingredients`: array<ProductIngredientResponse>; `product_type`: string; `selection_groups`: array<SelectionGroupOut>; `moderation_status`: string; `rejection_reason`: string/null; `moderated_at`: string/null
- **POST `/api/v1/commerce/seller/stores/{slug}/products`** ⚠️ (backend OpenAPI’da topilmadi)

- **PATCH `/api/v1/commerce/seller/products/{product_id}/toggle-stock`** — Toggle Seller Product Stock
  - Ilova yuboradigan body kalitlari: `in_stock`
  - Body (application/json): erkin JSON
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **PATCH `/api/v1/commerce/seller/stores/{}/products/{}/stock`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `quantity`
- **PATCH `/api/v1/commerce/seller/stores/{}/products/{}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `is_visible`

### quick_stock_repository
**Ishlatadigan sahifalar:** dashboard_destination_views, quick_stock_update_view

- **PATCH `/api/v1/commerce/seller/products/{product_id}/toggle-stock`** — Toggle Seller Product Stock
  - Ilova yuboradigan body kalitlari: `current_quantity`, `in_stock`, `quantity`, `stock_threshold`
  - Body (application/json): erkin JSON
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **PATCH `/api/v1/commerce/seller/stores/{}/products/{}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `current_quantity`, `in_stock`, `quantity`, `stock_threshold`

### received_staff_invitation_repository
**Ishlatadigan sahifalar:** received_staff_invitation_view

- **GET `/api/v1/staff/invitations`** — Mine
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `created_at`, `data`, `employee_name`, `full_name`, `id`, `invitations`, `items`, `message`, `owner_name`, `pay_day`, `position`, `role_code`, `role_name`, `salary`, `schedule`, `start_date`, `store_address`, `store_name`
- **POST `/api/v1/staff/invitations/{invitation_id}/respond`** — Respond
  - Ilova yuboradigan body kalitlari: `accept`, `action`
  - Body (application/json, Respond): `action`*: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### recurring_expense_repository
**Ishlatadigan sahifalar:** recurring_expenses_view

- **GET `/api/v1/stores/{store_id}/expenses/recurring`** — Recurring
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `auto_create`, `category_id`, `frequency`, `id`, `is_active`, `items`, `name`, `next_due_date`, `title`
- **GET `/api/v1/stores/{store_id}/expense-categories`** — Categories
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `auto_create`, `category_id`, `frequency`, `id`, `is_active`, `items`, `name`, `next_due_date`, `title`
- **PATCH `/api/v1/stores/{store_id}/expenses/recurring/{recurring_id}`** — Update Recurring
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, RecurringUpdate): `title`: string/null; `amount`: number/string/null; `category_id`: integer/null; `payment_method`: string/null; `frequency`: string/null; `next_due_date`: string/null; `end_date`: string/null; `clear_end_date`: boolean; `auto_create`: boolean/null; `is_active`: boolean/null; `note`: string/null; `reason`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### salary_payment_repository
**Ishlatadigan sahifalar:** salary_payment_view

- **POST `/api/v1/stores/{store_id}/payroll/pay`** — Pay
  - Ilova yuboradigan body kalitlari: `amount`, `note`, `payment_method`, `staff_id`
  - Server qabul qiladigan param/header: `Idempotency-Key`*(header), `Accept-Language`(header)
  - Body (application/json, PayrollPay): `staff_id`*: integer; `amount`*: number/string; `payment_method`*: string; `period`*: string; `note`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### sale_repository
**Ishlatadigan sahifalar:** pos_barcode_scanner_view, pos_card_payment_view, pos_cart_view, pos_cash_payment_view, pos_checkout_view, pos_quick_search_view, pos_tab_view

- **POST `/api/v1/commerce/seller/sales`** — Create Sale
  - Body (application/json, SaleCreate): `idempotency_key`*: string; `store_id`*: integer; `total`*: number; `discount`: number; `is_paid`: boolean; `payment_method`*: SalePaymentMethod; `debt_amount`: number/null; `debt_id`: integer/null; `debtor_name`: string/null; `debtor_phone`: string/null; `debt_due_date`: string/null; `debt_note`: string/null; `items`*: array<SaleItemCreate>
  - Response 200: SaleResponse → `id`*: integer; `store_id`*: integer; `total`*: number; `discount`*: number; `is_paid`*: boolean; `payment_method`*: SalePaymentMethod; `debt_amount`: number/null; `debt`: ?/null; `created_at`*: string; `items`*: array<SaleItemResponse>
  - Ilova o‘qiydigan javob kalitlari: `id`

### settlement_detail_repository
**Ishlatadigan sahifalar:** settlement_detail_view

- **GET `/api/v1/stores/{store_id}/finance/settlements/{settlement_id}`** — Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `account_number`, `amount`, `bank`, `bank_code`, `branch`, `commission`, `data`, `gross_amount`, `id`, `invoice_id`, `logistics_compensation`, `orders_count`, `paid_at`, `payer`, `payer_tax_id`, `payment_purpose`, `period`, `recipient`, `recipient_tax_id`, `settlement`, `status`, `transaction_line`, `voucher_subsidy`

### sms_billing_repository
**Ishlatadigan sahifalar:** sms_billing_view

- **GET `/api/v1/stores/{}/sms/billing`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `balance`, `connection_status`, `data`, `estimated_messages`, `latin_rate`, `low_balance_threshold`, `month_expense`, `month_segments`, `online_status`, `plan`, `provider`, `store`, `unicode_rate`

### sms_message_details_repository
**Ishlatadigan sahifalar:** sms_message_details_view

- **GET `/api/v1/stores/{}/sms/messages/{}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `cashier`, `data`, `debt_document`, `debt_document_title`, `delivered_at`, `delivered_at_iso`, `delivery_delay`, `duplicate_policy`, `encoding`, `first_segment_length`, `gateway`, `language`, `message`, `message_id`, `per_segment_cost`, `phone`, `provider_code`, `provider_message_id`, `provider_status_code`, `recipient`, `recipient_type`, `register`, `second_segment_length`, `segment_count`, `status`, `store`, `template`, `total_characters`, `total_cost`

### sms_recipient_analytics_repository
**Ishlatadigan sahifalar:** sms_recipient_analytics_view

- **GET `/api/v1/stores/{}/sms/recipients`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `budget_share`, `data`, `items`, `period`, `recipients`, `total_contacts`

### sms_template_repository
**Ishlatadigan sahifalar:** sms_templates_view

- **GET `/api/v1/stores/{}/sms/templates`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `active`, `cost`, `data`, `id`, `items`, `message`, `recipient`, `segments`, `templates`, `title`, `trigger`
- **PUT `/api/v1/stores/{}/sms/templates`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `active`, `id`, `message`, `templates`, `title`

### sms_usage_dashboard_repository
**Ishlatadigan sahifalar:** sms_usage_dashboard_view

- **GET `/api/v1/stores/{}/sms/dashboard`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `budget_limit`, `count`, `daily_volumes`, `data`, `description`, `detail`, `label`, `messages`, `metrics`, `name`, `purposes`, `recipients`, `remaining_amount`, `segments`, `share`, `spent_amount`, `spent_percent`, `suffix`, `trend`, `value`

### staff_custom_role_repository
**Ishlatadigan sahifalar:** staff_custom_role_view

- **GET `/api/v1/stores/{store_id}/roles`** — Roles
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `color`, `data`, `description`, `icon`, `items`, `name`, `permissions`, `roles`
- **POST `/api/v1/stores/{store_id}/roles`** — Role Create
  - Ilova yuboradigan body kalitlari: `color`, `description`, `icon`, `name`, `permissions`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, RoleInput): `name`*: string; `permissions`*: array<string>
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### staff_directory_repository
**Ishlatadigan sahifalar:** employee_profile_view, received_staff_invitation_view, staff_invite_view, staff_management_view

- **GET `/api/v1/stores/{store_id}/staff`** — Listing
  - Query: `store_id`
  - Server qabul qiladigan param/header: `status`(query), `role_id`(query), `search`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `items`, `staff`
- **GET `/api/v1/seller/staff`** — Get Seller Staff
  - Query: `store_id`
  - Server qabul qiladigan param/header: `store_id`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `items`, `staff`
- **DELETE `/api/v1/stores/{store_id}/staff/invitations/{invitation_id}`** — Cancel
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/staff/invitations/{invitation_id}/approve`** — Approve
  - Ilova yuboradigan body kalitlari: `active`, `status`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, Approve): `approved`*: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}`** — Update
  - Ilova yuboradigan body kalitlari: `active`, `status`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StaffUpdate): `role_id`: integer/null; `status`: string/null; `receive_bot_notification`: boolean/null; `receive_push_notification`: boolean/null; `receive_sms`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### staff_member_detail_repository
**Ishlatadigan sahifalar:** staff_member_detail_view

- **GET `/api/v1/stores/{store_id}/staff/{staff_id}`** — Detail
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/stores/{store_id}/roles`** — Roles
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `name`, `permissions`, `roles`
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}`** — Update
  - Ilova yuboradigan body kalitlari: `role_id`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StaffUpdate): `role_id`: integer/null; `status`: string/null; `receive_bot_notification`: boolean/null; `receive_push_notification`: boolean/null; `receive_sms`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/stores/{store_id}/staff/{staff_id}/activity-logs`** — Logs
  - Query: `action_type`
  - Server qabul qiladigan param/header: `action_type`(query), `from_date`(query), `to_date`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `action`, `amount`, `created_at`, `items`, `log_id`, `pagination`, `title`, `total`

### staff_notification_repository
**Ishlatadigan sahifalar:** staff_notification_management_view

- **GET `/api/v1/stores/{store_id}/staff`** — Listing
  - Query: `limit`, `status`
  - Server qabul qiladigan param/header: `status`(query), `role_id`(query), `search`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `items`
- **PATCH `/api/v1/stores/{store_id}/staff/{staff_id}`** — Update
  - Ilova yuboradigan body kalitlari: `receive_bot_notification`, `receive_push_notification`, `receive_sms`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StaffUpdate): `role_id`: integer/null; `status`: string/null; `receive_bot_notification`: boolean/null; `receive_push_notification`: boolean/null; `receive_sms`: boolean/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/staff/{staff_id}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `bot_url`, `code`, `deep_link`, `expires_in_seconds`

### staff_repository
**Ishlatadigan sahifalar:** — (servis/umumiy)

- **GET `/api/v1/seller/staff`** — Get Seller Staff
  - Query: `store_id`
  - Server qabul qiladigan param/header: `store_id`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `items`
- **POST `/api/v1/seller/staff/invite`** — Invite Store Staff
  - Ilova yuboradigan body kalitlari: `phone_number`, `role`, `store_ids`
  - Body (application/json, StaffInviteRequest): `phone_number`*: string; `store_ids`*: array<integer>; `role`: string; `receive_bot_notification`: boolean; `receive_push_notification`: boolean; `receive_sms`: boolean; `can_update_status`: boolean; `can_cancel_order`: boolean; `can_manage_stock`: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### staff_salary_config_repository
**Ishlatadigan sahifalar:** recurring_expenses_view, salary_config_sheet, staff_management_view

- **GET `/api/v1/stores/{store_id}/staff/{staff_id}/salary-config`** — Config
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`
- **PUT `/api/v1/stores/{store_id}/staff/{staff_id}/salary-config`** — Salary
  - Ilova yuboradigan body kalitlari: `effective_from`, `fixed_amount`, `include_online_orders`, `payment_day`, `salary_type`, `sales_percent`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, SalaryConfig): `salary_type`*: string; `fixed_amount`*: number/string; `sales_percent`*: number/string; `payment_day`*: integer; `include_online_orders`: boolean; `effective_from`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### store_analytics_detail_repository
**Ishlatadigan sahifalar:** store_branch_analytics_view

- **GET `/api/v1/stores/{store_id}/analytics`** — Analytics
  - Server qabul qiladigan param/header: `period`(query), `from`(query), `to`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `average_check`, `average_check_note`, `cancel_rate`, `cancelled_orders`, `daily_average_revenue`, `data`, `day`, `delivered_orders`, `id`, `image_url`, `in_progress_orders`, `kpi`, `label`, `last_sync`, `name`, `order_change`, `order_count`, `orders`, `peak_day`, `quantity`, `rating`, `revenue`, `revenue_change`, `review_count`, `store`, `store_name`, `top_products`, `units_sold`, `variant`, `weekly_revenue`

### store_analytics_repository
**Ishlatadigan sahifalar:** store_analytics_view

- **GET `/api/v1/analytics/multi-store`** — Multi Store
  - Server qabul qiladigan param/header: `period`(query), `from`(query), `to`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `average_check`, `average_check_growth`, `average_daily_revenue`, `branches`, `cancel_count`, `cancel_rate`, `category`, `couriers`, `daily_revenue`, `data`, `delivered_count`, `delivery_rate`, `growth`, `icon`, `id`, `image_url`, `last_sync_label`, `name`, `order_count`, `order_growth`, `orders`, `orders_count`, `overall_kpi`, `quantity_sold`, `rating`, `revenue`, `revenue_growth`, `share`, `sold_count`, `store_name`, `stores`, `top_products`, `total_orders`, `total_revenue`, `weekend_growth`

### store_expense_dashboard_repository
**Ishlatadigan sahifalar:** expense_create_view, recurring_expenses_view, store_expenses_dashboard_view

- **GET `/api/v1/stores/{store_id}/expenses`** — Listing
  - Server qabul qiladigan param/header: `search`(query), `category_id`(query), `payment_method`(query), `from`(query), `to`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `is_current`, `items`, `month`, `total_amount`, `year`
- **GET `/api/v1/stores/{store_id}/expense-categories`** — Categories
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `name`
- **POST `/api/v1/stores/{store_id}/expenses`** — Create
  - Ilova yuboradigan body kalitlari: `amount`, `category_id`, `expense_date`, `note`, `payment_method`, `title`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, app__schemas__seller_expenses__ExpenseCreate): `title`*: string; `amount`*: number/string; `category_id`*: integer; `payment_method`*: string; `expense_date`*: string; `note`: string/null; `receipt_url`: string/null; `is_recurring`: boolean
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `items`, `name`

### store_financial_overview_repository
**Ishlatadigan sahifalar:** store_financial_overview_view

- **GET `/api/v1/stores/{store_id}/finance/overview`** — Overview
  - Server qabul qiladigan param/header: `year`*(query), `month`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `active_debt`, `active_debtor_count`, `bank_balance`, `cash_balance`, `data`, `expenses`, `liquid_funds`, `margin`, `net_profit`, `online_revenue`, `payout`, `pending_settlement`, `pos_revenue`, `profit_change`, `revenue`, `store_name`

### store_form_repository
**Ishlatadigan sahifalar:** store_form_view

- **GET `/api/v1/commerce/venue-types`** — List Venue Types
  - Query: `store_type`
  - Server qabul qiladigan param/header: `store_type`(query), `all`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `id`, `is_active`, `name`, `slug`
- **GET `/api/v1/api/regions`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `id`, `name`, `title`
- **GET `/api/v1/commerce/stores/detail/{slug}`** — Get Store Detail
  - Response 200: StoreDetailComplexResponse → `name`*: string; `slug`: string/null; `description`: string/null; `address`: string/null; `phone`: string/null; `email`: string/null; `image_url`: string/null; `main_image_url`: string/null; `logo_url`: string/null; `is_active`: boolean; `region_id`: integer/null; `latitude`: number/null; `longitude`: number/null; `id`*: integer; `uuid`: string/null; `owner_user_id`: integer/null; `is_verified`: boolean/null; `rating_avg`: number/null; `rating_count`: integer/null; `receive_order_sms`: boolean/null; `receive_order_fcm`: boolean/null; `receive_order_telegram`: boolean/null; `receive_low_rating_alert`: boolean/null; `low_rating_threshold`: integer/null; `created_at`: string/null; `updated_at`: string/null; `store_type`: string/null; `venue_type_ids`: array/null; `categories`: array<CategoryWithProducts>; `store_categories`: array<StoreCategoryResponse>; `working_hours`: array<StoreWorkingHoursResponse>; `logo`: ?/null; `gallery`: array<StoreMediaResponse>; `media`: array<StoreMediaResponse>; `reviews`: array<StoreReviewResponse>; `features`: array<StoreFeatureResponse>; `store_attributes`: array<GroupedAttributeResponse>; `restaurant_data`: ?/null; `shop_data`: ?/null; `attribute_definitions`: array<app__commerce__schemas__AttributeDefinitionResponse>; `attributes`: array<AttributeTermMinimalResponse>
  - Ilova o‘qiydigan javob kalitlari: `average_prep_time`, `cuisine_type`, `data`, `id`, `image_url`, `is_active`, `latitude`, `logo_url`, `longitude`, `low_rating_threshold`, `receive_low_rating_alert`, `receive_order_fcm`, `receive_order_sms`, `receive_order_telegram`, `region_id`, `restaurant_data`, `venue_type_ids`
- **POST `/api/v1/commerce/stores/{store_id}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova o‘qiydigan javob kalitlari: `data`, `id`
- **PUT `/api/v1/commerce/stores/{store_id}`** ⚠️ (backend OpenAPI’da topilmadi)

- **POST `/api/v1/commerce/stores/{store_id}/logo`** — Upload or update store logo
  - Body (multipart/form-data, Body_upload_store_logo_api_v1_commerce_stores__store_id__logo_post): `image`*: string
  - Response 200: StoreMediaResponse → `id`*: integer; `media_type`*: string; `url`*: string; `is_logo`*: boolean; `display_order`*: integer; `moderation_status`: string; `rejection_reason`: string/null; `moderated_at`: string/null

### store_management_repository
**Ishlatadigan sahifalar:** store_gallery_view, store_hours_view, store_management_dashboard_content, store_management_destination_view, store_management_view

- **GET `/api/v1/stores/{store_id}/detail`** — Detail
  - Server qabul qiladigan param/header: `period`(query), `Accept-Language`(header)
  - Response 200: StoreDetailResponse → `success`: boolean; `data`*: StoreDetailData
  - Ilova o‘qiydigan javob kalitlari: `active_debt_total`, `active_products_count`, `analytics_growth`, `average_preparation_time`, `badges`, `category`, `data`, `debt_balance`, `description`, `filial_code`, `gallery`, `id`, `image_url`, `is_main`, `kpis`, `landmark`, `logo_url`, `low_stock_count`, `month_expenses`, `name`, `new_orders_count`, `orders_pending`, `pending_orders`, `phone`, `rating`, `reviews_count`, `settlement_pending`, `shift_label`, `slug`, `staff_count`, `store`, `summary`, `today_revenue`, `url`, `working_hours_today`
- **GET `/api/v1/commerce/stores/detail/{slug}`** — Get Store Detail
  - Response 200: StoreDetailComplexResponse → `name`*: string; `slug`: string/null; `description`: string/null; `address`: string/null; `phone`: string/null; `email`: string/null; `image_url`: string/null; `main_image_url`: string/null; `logo_url`: string/null; `is_active`: boolean; `region_id`: integer/null; `latitude`: number/null; `longitude`: number/null; `id`*: integer; `uuid`: string/null; `owner_user_id`: integer/null; `is_verified`: boolean/null; `rating_avg`: number/null; `rating_count`: integer/null; `receive_order_sms`: boolean/null; `receive_order_fcm`: boolean/null; `receive_order_telegram`: boolean/null; `receive_low_rating_alert`: boolean/null; `low_rating_threshold`: integer/null; `created_at`: string/null; `updated_at`: string/null; `store_type`: string/null; `venue_type_ids`: array/null; `categories`: array<CategoryWithProducts>; `store_categories`: array<StoreCategoryResponse>; `working_hours`: array<StoreWorkingHoursResponse>; `logo`: ?/null; `gallery`: array<StoreMediaResponse>; `media`: array<StoreMediaResponse>; `reviews`: array<StoreReviewResponse>; `features`: array<StoreFeatureResponse>; `store_attributes`: array<GroupedAttributeResponse>; `restaurant_data`: ?/null; `shop_data`: ?/null; `attribute_definitions`: array<app__commerce__schemas__AttributeDefinitionResponse>; `attributes`: array<AttributeTermMinimalResponse>
  - Ilova o‘qiydigan javob kalitlari: `active_debt_total`, `active_products_count`, `analytics_growth`, `average_preparation_time`, `badges`, `category`, `data`, `debt_balance`, `description`, `filial_code`, `gallery`, `id`, `image_url`, `is_main`, `kpis`, `landmark`, `logo_url`, `low_stock_count`, `month_expenses`, `name`, `new_orders_count`, `orders_pending`, `pending_orders`, `phone`, `rating`, `reviews_count`, `settlement_pending`, `shift_label`, `slug`, `staff_count`, `store`, `summary`, `today_revenue`, `url`, `working_hours_today`
- **GET `/api/v1/commerce/stores/{store_id}/working-hours`** — Get Store Working Hours
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `closing_time`, `data`, `day_of_week`, `is_closed`, `opening_time`
- **PUT `/api/v1/commerce/stores/{store_id}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `address`, `description`, `name`, `phone`
- **PATCH `/api/v1/stores/{store_id}/status`** — Change Status
  - Ilova yuboradigan body kalitlari: `is_open`
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StoreStatusUpdate): `is_open`*: boolean/null
  - Response 200: StoreStatusResponse → `success`: boolean; `message`*: string; `data`*: StoreStatusData
- **PUT `/api/v1/commerce/stores/{store_id}/working-hours`** — Update Store Working Hours
  - Body (application/json): erkin JSON
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### store_notification_settings_repository
**Ishlatadigan sahifalar:** store_notification_settings_view

- **GET `/api/v1/seller/notification-preferences`** — Get Notification Preferences
  - Query: `store_id`
  - Server qabul qiladigan param/header: `store_id`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`
- **PATCH `/api/v1/seller/notification-preferences`** ⚠️ (backend OpenAPI’da topilmadi)
  - Query: `store_id`

### store_profit_loss_repository
**Ishlatadigan sahifalar:** store_profit_loss_view

- **GET `/api/v1/stores/{store_id}/expenses/months`** — Months
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `is_current`, `items`, `month`, `year`
- **GET `/api/v1/stores/{store_id}/finance/profit-loss`** — Profit Loss
  - Server qabul qiladigan param/header: `from`*(query), `to`*(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/stores/{store_id}/finance/profit-loss/lines`** — Profit Loss Lines
  - Server qabul qiladigan param/header: `kind`*(query), `from`*(query), `to`*(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `amount`, `category`, `cogs`, `commission`, `date`, `discount`, `has_next`, `items`, `pagination`, `ref`, `staff`, `title`

### store_qr_repository
**Ishlatadigan sahifalar:** store_qr_view

- **GET `/api/v1/commerce/stores/{store_id}/qr`** — Get store QR code and deep links
  - Server qabul qiladigan param/header: `format`(query)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `primary_link`, `qr_url`, `store_code`, `store_id`, `url`, `web_link`

### store_repository
**Ishlatadigan sahifalar:** dashboard_destination_views, dashboard_tab_view, orders_tab_view, profile_tab_view, store_management_dashboard_content, store_module_navigation, store_selection_view

- **GET `/api/v1/commerce/stores/my`** — Get My Stores
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/seller/stores/list`** — Seller Store List
  - Server qabul qiladigan param/header: `search`(query), `sort_by`(query), `venue_type_id`(query), `status`(query), `region_id`(query), `district_id`(query), `has_low_stock`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: SellerStoreListResponse → `success`: boolean; `status_code`: integer; `data`*: SellerStoreListData
- **POST `/api/v1/commerce/stores/{store_id}`** ⚠️ (backend OpenAPI’da topilmadi)
  - Ilova yuboradigan body kalitlari: `address`, `is_active`, `name`, `phone`
  - Ilova o‘qiydigan javob kalitlari: `data`, `id`

### store_review_repository
**Ishlatadigan sahifalar:** store_reviews_view

- **GET `/api/v1/stores/{store_id}/reviews`** — Reviews
  - Query: `limit`, `page`
  - Server qabul qiladigan param/header: `rating`(query), `has_reply`(query), `sort`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: StoreReviewsResponse → `success`: boolean; `data`*: StoreReviewsData
  - Ilova o‘qiydigan javob kalitlari: `average_rating`, `current_page`, `data`, `distribution`, `has_next`, `items`, `pagination`, `summary`, `total_reviews`, `unreplied_count`

### telegram_bot_connection_repository
**Ishlatadigan sahifalar:** telegram_bot_connection_view

- **GET `/api/v1/seller/telegram/status`** — Telegram Status
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `connected`
- **POST `/api/v1/seller/telegram/link-code`** — Telegram Link Code
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `bot_url`, `code`, `deep_link`, `expires_in_seconds`
- **DELETE `/api/v1/seller/telegram`** — Telegram Disconnect
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)

### unsettled_order_repository
**Ishlatadigan sahifalar:** unsettled_orders_view

- **GET `/api/v1/stores/{store_id}/finance/unsettled-orders`** — Unsettled
  - Server qabul qiladigan param/header: `year`*(query), `month`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `commission`, `created_at`, `customer_name`, `data`, `gross_amount`, `id`, `items`, `net_amount`, `notice`, `order_number`, `orders`, `status`, `total_amount`

### warehouse_repository
**Ishlatadigan sahifalar:** product_ingredients_section, warehouse_insights_section, warehouse_views

- **GET `/api/v1/commerce/seller/warehouse-items`** — Get Warehouse Items
  - Query: `current_page`, `limit`, `store_id`
  - Server qabul qiladigan param/header: `store_id`*(query), `name`(query), `unit`(query), `is_active`(query), `sort_quantity`(query), `current_page`(query), `limit`(query)
  - Response 200: WarehouseItemListResponse → `items`*: array<WarehouseItemResponse>; `max_page`*: integer; `current_page`*: integer; `next_page`: integer/null; `prev_page`: integer/null; `total`*: integer
  - Ilova o‘qiydigan javob kalitlari: `items`, `next_page`
- **GET `/api/v1/stores/{store_id}/warehouse/overview`** — Overview
  - Query: `limit`, `page`
  - Server qabul qiladigan param/header: `search`(query), `supplier_id`(query), `payment_status`(query), `from`(query), `to`(query), `page`(query), `limit`(query), `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`, `has_next`, `invoices`, `pagination`
- **PATCH `/api/v1/stores/{store_id}/warehouse/products/{product_id}`** — Update Product
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StockProductUpdate): `name`: string/null; `barcode`: string/null; `sku`: string/null; `category_id`: integer/null; `cost_price`: number/string/null; `selling_price`: number/string/null; `stock_qty`: number/string/null; `min_stock_alert`: number/string/null; `unit`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/warehouse/products`** — Create Product
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, StockProductCreate): `name`*: string; `barcode`: string/null; `sku`: string/null; `category_id`: integer/null; `cost_price`*: number/string; `selling_price`*: number/string; `stock_qty`*: number/string; `min_stock_alert`: number/string; `unit`: string
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **GET `/api/v1/stores/{store_id}/warehouse/items/{item_id}/insights`** — Item Insights
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
  - Ilova o‘qiydigan javob kalitlari: `data`
- **DELETE `/api/v1/stores/{store_id}/warehouse/products/{product_id}`** — Delete Product
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **PATCH `/api/v1/stores/{store_id}/warehouse/suppliers/{supplier_id}`** — Update Supplier
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, app__schemas__seller_warehouse__SupplierUpdate): `name`: string/null; `contact_person`: string/null; `phone`: string/null; `address`: string/null; `note`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/warehouse/suppliers`** — Create Supplier
  - Server qabul qiladigan param/header: `Accept-Language`(header)
  - Body (application/json, app__schemas__seller_warehouse__SupplierCreate): `name`*: string; `contact_person`: string/null; `phone`*: string; `address`: string/null; `note`: string/null
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
- **POST `/api/v1/stores/{store_id}/warehouse/invoices`** — Create Invoice
  - Ilova yuboradigan body kalitlari: `cost_price`, `invoice_number`, `items`, `paid_amount`, `product_id`, `quantity`, `received_at`, `supplier_id`
  - Server qabul qiladigan param/header: `Idempotency-Key`*(header), `Accept-Language`(header)
  - Body (application/json, InvoiceCreate): `supplier_id`*: integer; `invoice_number`*: string; `received_at`*: string; `paid_amount`*: number/string; `payment_method`*: string; `note`: string/null; `items`*: array<InvoiceLine>
  - Response 200: JSON (sxema e’lon qilinmagan; `{success,data}` konverti)
