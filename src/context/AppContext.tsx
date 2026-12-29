import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import {
  ApiClientError,
  apiConfig,
  connectSellerNotificationsSse,
  getReadableErrorMessage,
  resolveMediaUrl,
} from '../services/apiClient';
import { authApi, LoginUserInfo, TokenResponseDto } from '../services/authApi';
import { connectOrdersRealtime } from '../services/ordersRealtime';
import { DebtorDto, DebtorsListResponseDto, debtsApi } from '../services/debtsApi';
import {
  ExpenseCategoryDto,
  ExpenseDto,
  expensesApi,
  RecurringExpenseDto,
  RecurringFrequency,
  ServerPaymentMethod,
} from '../services/expensesApi';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { OrderListStatus, ordersApi, SellerOrderListItemDto } from '../services/ordersApi';
import {
  loadPosCatalogCache,
  loadPosOutbox,
  posApi,
  PosOutboxEntry,
  PosRefundResponseDto,
  PosSaleRequestDto,
  PosSalesHistoryItemDto,
  PosSalesHistoryResponseDto,
  PosShiftDto,
  PosSyncProductDto,
  savePosOutbox,
} from '../services/posApi';
import { ProductAnalyticsResponseDto, productsApi, SellerProductDto } from '../services/productsApi';
import {
  DashboardSummaryDto,
  profileNotificationsApi,
  SellerNotificationItemDto,
  SellerProfileDataDto,
  SellerSmsLogsResponseDto,
  SellerStatisticsDto,
} from '../services/profileNotificationsApi';
import { PayrollDashboardDto, staffApi } from '../services/staffApi';
import { StoreListItemDto, StoreUpdateFields, storesApi } from '../services/storesApi';
import { SupplierDto, warehouseApi, WarehouseInvoiceDto, WarehouseProductDto } from '../services/warehouseApi';
import { ApiSyncState, nasiyaPosReducer } from '../store/nasiyaPosStore';
import {
  formatWorkingHoursSummary,
  mapWorkingHoursFromServer,
  mapWorkingHoursToServer,
  isTelegramLinked,
  mergeTelegramBotState,
} from '../utils/apiMappers';
import {
  computeDaysRemainingTashkent,
  computeMonthlyEquivalent,
  getFrequencyLabelUz,
  getTashkentTodayIso,
  guessExpenseCategoryKey,
  hexToCategoryTone,
  isValidHexColor,
  TONE_STYLES,
} from '../utils/expenseMeta';
import {
  BackendDebtPaymentMethod,
  buildCloseShiftPayload,
  buildCreateDebtorPayload,
  buildCreateDebtPayload,
  buildDebtPaymentPayload,
  buildPosCheckoutPayload,
} from '../utils/posDebtsHelpers';
import { computeNextSseBackoff } from '../utils/requestDedupe';
import {
  extractProductListResponse,
  extractStoreSlugMap,
  isNumericSlugPlaceholder,
  NormalizedProductCategoryRef,
} from '../utils/productHelpers';
import {
  BackendPermissionGroup,
  formatMonthKey,
  mapInvitationDtoToModel,
  mapPayrollDashboardToRecords,
  mapRoleDtoToCustomRole,
  normalizePhoneUzE164,
  normalizeStaffListResponse,
  StaffSummaryCounts,
} from '../utils/staffHelpers';
import {
  mapLegacyWarehouseItemDto,
  resolveWarehouseLinkedProductId,
} from '../utils/warehouseHelpers';
import {
  CustomRole,
  DaySchedule,
  DebtDocument,
  DebtRepaymentReceipt,
  ExpenseCategory,
  ExpenseCategoryItem,
  ExpenseFilterState,
  ExpenseItem,
  ExpensePaymentMethod,
  GalleryPhoto,
  Language,
  NasiyaPayment,
  NasiyaRecord,
  NotificationItem,
  Order,
  OrderStatus,
  OwnerDocument,
  OwnerProfile,
  PayrollRecord,
  PosCheckoutDraft,
  PosDrawerMovement,
  PosReceiptItem,
  PosShiftSession,
  PosTransaction,
  Product,
  ProductFilterState,
  RecurringExpense,
  ReviewItem,
  RoleTemplateKey,
  SalaryChangeAudit,
  ScreenId,
  SettlementRecord,
  SmsBillingSettings,
  SmsCategory,
  SmsChannel,
  SmsMessage,
  SmsRecipientRole,
  SmsTemplate,
  SmsTransaction,
  StaffAuditEvent,
  StaffInvitation,
  StaffMember,
  StaffRole,
  Store,
  StoreNotificationConfig,
  Supplier,
  TelegramBotState,
  UnsettledOrder,
  WarehouseIntake,
  WarehouseItem,
  WarehouseOverviewSummary,
  ZReportRecord,
} from '../types';

export const DEFAULT_FILTERS: ProductFilterState = {
  categories: ['all'],
  status: 'all',
  stockLevel: 'all',
  minPrice: 0,
  maxPrice: 1000000,
  discountOnly: false,
  sortBy: 'popular',
};

export const DEFAULT_EXPENSE_FILTERS: ExpenseFilterState = {
  categoryIds: [],
  datePreset: 'all',
  startDate: '',
  endDate: '',
  minAmount: '',
  maxAmount: '',
  paymentMethods: [],
  recurringFilter: 'all',
  createdBy: 'all',
  sortBy: 'newest',
};

const EMPTY_OWNER_PROFILE: OwnerProfile = {
  fullName: '',
  shortName: '',
  roleTitle: 'Do‘kon egasi',
  partnerSince: '',
  avatarUrl: '',
  primaryPhone: '',
  secondaryPhone: '',
  pinfl: '',
  passportNumber: '',
  birthDate: '',
  ageLabel: '',
  email: '',
  legalEntityName: '',
  brandName: '',
  inn: '',
  certificateNumber: '',
  ownershipTitle: '',
  ownershipShare: '',
  legalAddress: '',
  bankName: '',
  bankAccount: '',
  bankMfo: '',
  currency: 'UZS',
  contractNumber: '',
  contractExpiry: '',
  documents: [],
};

const EMPTY_STORE_NOTIFICATIONS: StoreNotificationConfig = {
  quietHoursEnabled: false,
  quietHoursLabel: '—',
  frequencyLabel: 'Darhol',
  dailyLimit: 0,
  smsBudgetThresholdPct: 0,
  smsBudgetAmount: 0,
  events: [],
};

const DEFAULT_SMS_BILLING_SETTINGS: SmsBillingSettings = {
  balance: 0,
  monthlyLimit: 500000,
  ratePerSegment: 140,
  autoTopUpEnabled: false,
  autoTopUpThreshold: 50000,
  autoTopUpAmount: 300000,
  lowBalanceAlertThreshold: 50000,
};

const DEFAULT_TELEGRAM_BOT_STATE: TelegramBotState = {
  botUsername: '@OlibKelSellerBot',
  botTitle: 'OlibKel Seller Bot',
  linked: false,
  verificationCode: '',
  connectedUsername: '',
  expiresInSeconds: 900,
};

interface ToastState {
  id: number;
  message: string;
  icon: string;
}

const UI_PREFS_KEY = 'olibkel_seller_ui_prefs_v2';

function mapOrderStatusFromServer(status: string): OrderStatus {
  const s = status.toUpperCase();
  if (s === 'NEW' || s === 'PENDING') return 'pending';
  if (s === 'PREPARING' || s === 'ACCEPTED') return 'preparing';
  if (s === 'READY_FOR_PICKUP' || s === 'READY') return 'ready';
  if (s === 'DELIVERING' || s === 'PICKED_UP') return 'delivering';
  if (s === 'DELIVERED') return 'delivered';
  if (s === 'CANCELLED' || s === 'CANCELED') return 'cancelled';
  return 'pending';
}

export function mapOrderStatusToServer(
  status: OrderStatus
): 'new' | 'preparing' | 'ready' | 'delivering' | 'delivered' | 'cancelled' {
  if (status === 'pending') return 'new';
  return status;
}

export function mapOrderStatusToListFilter(status: OrderStatus): OrderListStatus {
  if (status === 'pending') return 'NEW';
  if (status === 'preparing') return 'PREPARING';
  if (status === 'ready') return 'READY_FOR_PICKUP';
  if (status === 'delivering') return 'DELIVERING';
  if (status === 'delivered') return 'DELIVERED';
  return 'CANCELLED';
}

function mapStoreDto(dto: StoreListItemDto): Store {
  const firstVenue = dto.venue_type || dto.venue_types?.[0] || null;
  const catName = firstVenue?.name || 'Do‘kon';
  const catLower = `${catName} ${firstVenue?.slug || ''}`.toLowerCase();
  const isRestaurant =
    catLower.includes('restoran') ||
    catLower.includes('restaurant') ||
    catLower.includes('cafe') ||
    catLower.includes('kafe') ||
    catLower.includes('fast') ||
    catLower.includes('oshxona') ||
    catLower.includes('food');
  const categoryIcon = catLower.includes('dorixona') || catLower.includes('pharm')
    ? 'medication'
    : catLower.includes('market') || catLower.includes('oziq')
    ? 'local_grocery_store'
    : isRestaurant
    ? 'restaurant'
    : 'storefront';

  return {
    id: String(dto.id),
    code: `#${dto.id}`,
    branchId: `#FIL-${dto.id}`,
    slug: dto.slug || String(dto.id),
    name: dto.name,
    category: catName,
    categoryIcon,
    isRestaurant,
    isOpen: dto.is_open,
    isPaused: !dto.is_open,
    is247: dto.is_24_7,
    hoursLabel: dto.working_hours_display || '—',
    rating: dto.rating ?? 0,
    reviewCount: dto.reviews_count ?? 0,
    address: dto.address?.full_address || dto.address?.district || 'Manzil ko‘rsatilmagan',
    landmark: dto.address?.district || '',
    phone: '',
    description: '',
    coverImage: resolveMediaUrl(dto.cover_image_url),
    logoImage: resolveMediaUrl(dto.cover_image_url),
    mapPreviewImage: '',
    latitude: dto.address?.latitude ?? null,
    longitude: dto.address?.longitude ?? null,
    todayRevenue: dto.today_stats?.gross_revenue ?? 0,
    todayOrdersCount: dto.today_stats?.orders_count ?? 0,
    activeProductsCount: dto.today_stats?.active_products_count ?? 0,
    lowStockCount: dto.today_stats?.low_stock_count ?? 0,
    avgPrepTime: '—',
    nasiyaTotal: 0,
    monthlyExpenses: 0,
    pendingSettlement: 0,
    staffCount: 0,
    workingHours: [],
    gallery: dto.cover_image_url
      ? [{ id: 'cover', url: resolveMediaUrl(dto.cover_image_url), label: 'Muqova', isCover: true }]
      : [],
  };
}

function pickLocalizedText(val: unknown, lang: Language = 'uz'): string {
  if (!val) return '';
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          return pickLocalizedText(parsed, lang);
        }
      } catch {
        // Keep raw string when not JSON
      }
    }
    return trimmed;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, string | undefined>;
    return obj[lang] || obj.uz || obj.ru || obj.en || Object.values(obj).find(Boolean) || '';
  }
  return '';
}

function mapProductDto(
  dto: SellerProductDto,
  fallbackStoreId: string,
  categoryById?: Map<number, NormalizedProductCategoryRef>
): Product {
  const uzName = pickLocalizedText(dto.name, 'uz');
  const ruName = pickLocalizedText(dto.name, 'ru') || uzName;
  const enName = pickLocalizedText(dto.name, 'en') || uzName;
  const uzDesc = pickLocalizedText(dto.description, 'uz');
  const ruDesc = pickLocalizedText(dto.description, 'ru') || uzDesc;
  const enDesc = pickLocalizedText(dto.description, 'en') || uzDesc;

  const rawSaleUnit = (dto.sale_unit || dto.unit || 'piece').toLowerCase();
  const saleUnit: Product['saleUnit'] =
    rawSaleUnit === 'kg'
      ? 'kg'
      : rawSaleUnit === 'liter' || rawSaleUnit === 'litr' || rawSaleUnit === 'l'
      ? 'liter'
      : 'piece';

  const unit: Product['unit'] =
    saleUnit === 'kg'
      ? 'kg'
      : saleUnit === 'liter'
      ? 'litr'
      : rawSaleUnit === 'porsiya' || rawSaleUnit === 'portion'
      ? 'porsiya'
      : 'dona';

  const imgs = Array.from(
    new Set(
      [
        ...(dto.image_url ? [resolveMediaUrl(dto.image_url)] : []),
        ...(Array.isArray(dto.image_urls) ? dto.image_urls.map((u) => resolveMediaUrl(u)) : []),
        ...(Array.isArray(dto.images) ? dto.images.map((u) => resolveMediaUrl(u)) : []),
      ].filter(Boolean)
    )
  );

  const matchedCat =
    dto.category_id !== undefined && dto.category_id !== null
      ? categoryById?.get(Number(dto.category_id))
      : undefined;

  const lastBreadcrumb =
    Array.isArray(dto.category_breadcrumb) && dto.category_breadcrumb.length > 0
      ? dto.category_breadcrumb[dto.category_breadcrumb.length - 1]
      : undefined;

  const catName =
    pickLocalizedText(dto.menu_category?.name, 'uz') ||
    pickLocalizedText(dto.category?.name, 'uz') ||
    matchedCat?.name ||
    (lastBreadcrumb ? pickLocalizedText(lastBreadcrumb.name, 'uz') : '') ||
    'Umumiy';

  const hasIngredients = Array.isArray(dto.ingredients) && dto.ingredients.length > 0;
  const currentQtyNum =
    dto.current_quantity !== null && dto.current_quantity !== undefined
      ? Number(dto.current_quantity)
      : null;
  const hasExplicitStock =
    hasIngredients ||
    (dto.stock_qty !== null && dto.stock_qty !== undefined) ||
    (dto.available_stock !== null && dto.available_stock !== undefined) ||
    (currentQtyNum !== null && currentQtyNum < 9999);
  const computedStock = hasExplicitStock
    ? Number(dto.stock_qty ?? dto.available_stock ?? currentQtyNum ?? 0)
    : 0;

  const inStockFlag =
    dto.in_stock !== undefined
      ? Boolean(dto.in_stock)
      : dto.is_available !== undefined
      ? Boolean(dto.is_available)
      : true;

  const price = Number(dto.price ?? 0);
  const discountPercent = Number(dto.discount ?? 0);
  const finalPrice =
    dto.final_price !== undefined && dto.final_price !== null
      ? Number(dto.final_price)
      : discountPercent > 0
      ? Math.round(price * (1 - discountPercent / 100))
      : price;

  const parsedTimestamp =
    typeof dto.created_at === 'string'
      ? Date.parse(dto.created_at)
      : typeof dto.moderated_at === 'string'
      ? Date.parse(dto.moderated_at)
      : NaN;

  return {
    id: String(dto.id),
    storeId: String(dto.store_id ?? dto.store?.id ?? fallbackStoreId),
    sku: dto.sku || `#${dto.id}`,
    barcode: dto.product_bar_code || '',
    mxikCode: dto.mxikCode || undefined,
    category: catName,
    categoryKey:
      dto.category?.slug ||
      dto.category_slug ||
      matchedCat?.slug ||
      (lastBreadcrumb?.slug ? lastBreadcrumb.slug : '') ||
      catName.toLowerCase(),
    categoryId: dto.category_id ?? dto.category?.id ?? null,
    menuCategoryId: dto.menu_category_id ?? dto.menu_category?.id ?? null,
    subcategory: catName,
    unit,
    saleUnit,
    quantityStep: Number(dto.quantity_step ?? (saleUnit === 'piece' ? 1 : 0.5)),
    minQuantity: Number(dto.min_quantity ?? 1),
    name: { uz: uzName, ru: ruName, en: enName },
    description: { uz: uzDesc, ru: ruDesc, en: enDesc },
    price,
    discountPercent,
    finalPrice,
    stock: computedStock,
    inStock: inStockFlag,
    isAvailable: dto.is_available ?? inStockFlag,
    isStockTracked: hasExplicitStock,
    hasIngredients,
    ingredientWarehouseItemIds: Array.isArray(dto.ingredients)
      ? dto.ingredients
          .map((ing) => Number(ing.warehouse_item_id))
          .filter((id) => Number.isFinite(id) && id > 0)
      : undefined,
    threshold: Number(dto.min_stock ?? 5),
    prepTimeMinutes: Number(dto.prep_average_time ?? 15),
    isActive: dto.is_active !== undefined ? Boolean(dto.is_active) : true,
    productType: dto.product_type === 'set' ? 'set' : 'normal',
    availabilityMode:
      dto.availability_mode === 'preorder' ||
      dto.availability_mode === 'scheduled' ||
      dto.availability_mode === 'unavailable'
        ? dto.availability_mode
        : 'ready',
    hasVariations: Boolean(dto.has_variations || (Array.isArray(dto.variations) && dto.variations.length > 0)),
    variationsCount: Number(dto.variations_count ?? (Array.isArray(dto.variations) ? dto.variations.length : 0)),
    masterProductId: dto.master_product_id ?? null,
    moderationStatus: dto.moderation_status,
    rejectionReason: dto.rejection_reason,
    moderatedAt: dto.moderated_at ?? null,
    soldCount: Number(dto.sales_count ?? dto.orders_count ?? dto.sold_count ?? 0),
    images: imgs,
    createdAt: Number.isFinite(parsedTimestamp) ? parsedTimestamp : Date.now(),
  };
}

function mapOrderListItemDto(dto: SellerOrderListItemDto): Order {
  const status = mapOrderStatusFromServer(dto.status);
  return {
    id: String(dto.id),
    orderNumber: dto.order_number || `#${dto.id}`,
    storeId: String(dto.store?.id ?? ''),
    storeName: dto.store?.name || '',
    status,
    statusLabel: dto.status_label,
    timeAgoLabel: dto.time_ago || formatDateTime(dto.created_at),
    createdAt: dto.created_at,
    customerName: dto.customer?.name || 'Mijoz',
    customerPhone: dto.customer?.phone_masked || '—',
    deliveryType: dto.customer?.delivery_type === 'PICKUP' ? 'pickup' : 'delivery',
    address: dto.customer?.delivery_label || '',
    courierName: dto.courier?.name || dto.courier?.service || undefined,
    courierEta: dto.courier?.eta || undefined,
    itemsSummary: dto.items_summary || '',
    itemCount: dto.total_items_count ?? 0,
    note: dto.customer_note || undefined,
    totalAmount: Number(dto.total_amount ?? 0),
    paymentMethod: dto.payment?.display_text || dto.payment?.provider || '—',
    isPaid: dto.payment?.status?.toUpperCase() === 'PAID',
    timerLabel: dto.preparation_timer || undefined,
    cancelReason: dto.cancellation_reason || undefined,
    refundNote: dto.refund_status || undefined,
  };
}

function mapNotificationDto(dto: SellerNotificationItemDto): NotificationItem {
  const route = dto.primary_action?.route || '';
  let targetScreen: ScreenId | undefined;
  if (dto.category === 'NEW_ORDERS' || route.includes('order')) targetScreen = 'orders';
  else if (dto.category === 'INVENTORY' || route.includes('product') || route.includes('warehouse'))
    targetScreen = 'products';
  else if (dto.category === 'REVIEWS' || route.includes('review')) targetScreen = 'reviews';
  else if (dto.category === 'FINANCE' || route.includes('finance') || route.includes('settlement'))
    targetScreen = 'settlements';
  else if (dto.category === 'STAFF' || route.includes('staff')) targetScreen = 'staff';

  return {
    id: String(dto.id),
    title: dto.title,
    body: dto.description,
    time: dto.time_ago || formatDateTime(dto.created_at),
    unread: !dto.is_read,
    targetScreen,
  };
}

function mapDebtorDto(dto: DebtorDto, storeId: string): NasiyaRecord {
  const remaining = Math.max(0, Number(dto.total_debt ?? 0) - Number(dto.total_paid ?? 0));
  const status: NasiyaRecord['status'] =
    dto.status === 'paid' || remaining <= 0
      ? 'closed'
      : dto.status === 'overdue' || dto.overdue_amount > 0
      ? 'overdue'
      : 'active';

  return {
    id: String(dto.id),
    storeId,
    customerName: dto.full_name,
    customerPhone: dto.phone || '—',
    creditLimit: dto.credit_limit ?? null,
    totalDebt: Number(dto.total_debt ?? 0),
    paidAmount: Number(dto.total_paid ?? 0),
    overdueAmount: Number(dto.overdue_amount ?? 0),
    lastTransactionAt: dto.last_transaction_at ?? null,
    dueDate: dto.nearest_due_date ? formatDateShort(dto.nearest_due_date) : 'Belgilanmagan',
    dueIsoDate: dto.nearest_due_date || undefined,
    dueBucket:
      status === 'closed'
        ? 'closed'
        : status === 'overdue'
        ? 'overdue'
        : 'upcoming_7d',
    status,
    itemsNote: dto.note || '',
    createdAtLabel: dto.last_transaction_at ? formatDateShort(dto.last_transaction_at) : '—',
    payments: [],
    documents: [],
  };
}

function mapPosSaleDto(dto: PosSalesHistoryItemDto, storeId: string): PosTransaction {
  const pmLower = (dto.payment_method || '').toLowerCase();
  const paymentMethod: PosTransaction['paymentMethod'] =
    pmLower === 'cash'
      ? 'Naqd'
      : pmLower === 'card'
      ? 'Uzcard / Humo'
      : pmLower === 'debt'
      ? 'Nasiya'
      : pmLower === 'mix' || pmLower === 'mixed'
      ? 'Aralash'
      : 'Click / Payme';

  const status: PosTransaction['status'] =
    dto.status === 'refunded'
      ? 'refunded'
      : dto.status === 'partially_refunded'
      ? 'partial_refund'
      : 'completed';

  return {
    id: String(dto.id),
    receiptNumber: dto.receipt_number || `#POS-${dto.id}`,
    storeId,
    cashierName: dto.cashier?.name || 'Kassir',
    customerName: dto.customer?.name || 'Zal mijozi',
    customerPhone: dto.customer?.phone || undefined,
    debtorId: dto.customer?.id ?? null,
    linkedNasiyaId: dto.customer?.id ? String(dto.customer.id) : undefined,
    paymentMethod,
    rawPaymentMethod: dto.payment_method,
    subtotalAmount: dto.subtotal_amount ?? undefined,
    totalAmount: Number(dto.final_amount ?? dto.total_amount ?? 0),
    timeLabel: formatDateTime(dto.sold_at || dto.created_at),
    status,
    itemsCount: dto.items_count,
    shiftId: dto.shift_id,
    offlineId: dto.offline_id,
    cashReceived: dto.paid_amount ?? undefined,
    changeGiven: dto.change_amount ?? undefined,
    cashAmount: dto.cash_amount,
    cardAmount: dto.card_amount,
    debtAmount: dto.debt_amount,
    netAmount: dto.net_amount,
    unallocatedAmount: dto.unallocated_amount,
    paymentDataComplete: dto.payment_data_complete,
    totalsReconciliationRequired: dto.totals_reconciliation_required,
    refundedAmount: dto.refunded_amount ?? undefined,
    discountAmount: dto.discount_amount ?? undefined,
    items: [],
  };
}

function mapExpensePaymentMethodFromServer(
  m: string | null | undefined
): ExpensePaymentMethod | null {
  if (
    m === 'cash' ||
    m === 'card' ||
    m === 'bank_transfer' ||
    m === 'click' ||
    m === 'payme' ||
    m === 'other'
  ) {
    return m;
  }
  return null;
}

export function mapExpensePaymentMethodToServer(
  m: ExpensePaymentMethod | null | undefined
): ServerPaymentMethod {
  if (
    m === 'cash' ||
    m === 'card' ||
    m === 'bank_transfer' ||
    m === 'click' ||
    m === 'payme' ||
    m === 'other'
  ) {
    return m;
  }
  return 'cash';
}

function mapExpenseCategoryDto(dto: ExpenseCategoryDto): ExpenseCategoryItem {
  const colorHex = dto.color || '#64748B';
  return {
    id: String(dto.id),
    key: guessExpenseCategoryKey(dto.name, dto.icon),
    name: dto.name,
    description: '',
    icon: dto.icon || 'receipt_long',
    colorHex,
    tone: hexToCategoryTone(colorHex),
    isSystem: false,
    isArchived: false,
  };
}

export function mapExpenseDtoToItem(dto: ExpenseDto, storeId: string): ExpenseItem {
  const catName = dto.category?.name || 'Boshqa';
  const catIcon = dto.category?.icon;
  return {
    id: String(dto.id),
    storeId,
    voucherNumber: `#EXP-${dto.id}`,
    title: dto.title,
    category: guessExpenseCategoryKey(catName, catIcon),
    categoryId: dto.category ? String(dto.category.id) : undefined,
    categoryLabel: catName,
    colorHex: dto.category?.color,
    amount: Number(dto.amount ?? 0),
    paidAmount: Number(dto.amount ?? 0),
    status: 'paid',
    dateLabel: formatDateShort(dto.expense_date),
    expenseDateIso: dto.expense_date,
    monthKey: dto.expense_date ? dto.expense_date.slice(0, 7) : undefined,
    paymentMethod: mapExpensePaymentMethodFromServer(dto.payment_method),
    note: dto.note || undefined,
    isRecurring: dto.is_recurring,
    recurringId: dto.recurring_id ?? null,
    createdByName: dto.created_by || undefined,
    createdById: dto.created_by_id ?? null,
    receiptUrl: dto.receipt_url ?? null,
    createdAtIso: dto.created_at,
    updatedAtIso: dto.updated_at ?? null,
  };
}

function mapRecurringExpenseDto(
  dto: RecurringExpenseDto,
  storeId: string,
  cats: ExpenseCategoryItem[]
): RecurringExpense {
  const cat = cats.find((c) => c.id === String(dto.category_id));
  const amount = Number(dto.amount ?? 0);
  return {
    id: String(dto.id),
    storeId,
    title: dto.title,
    category: cat?.key || 'other',
    categoryId: String(dto.category_id),
    categoryLabel: cat?.name || 'Doimiy',
    amount,
    monthlyEquivalent: computeMonthlyEquivalent(amount, dto.frequency),
    cycle: dto.frequency,
    cycleLabel: getFrequencyLabelUz(dto.frequency),
    nextDueDateIso: dto.next_due_date,
    nextDueDateLabel: formatDateShort(dto.next_due_date),
    endDateIso: dto.end_date ?? null,
    daysRemaining: computeDaysRemainingTashkent(dto.next_due_date),
    autoCreate: dto.auto_create,
    isActive: dto.is_active,
    paymentMethod: mapExpensePaymentMethodFromServer(dto.payment_method) ?? 'cash',
    note: dto.note ?? null,
    createdAtIso: dto.created_at,
  };
}

// Staff, invitation, and role DTO mapping is handled by pure helpers in src/utils/staffHelpers.ts

function mapWarehouseProductDto(dto: WarehouseProductDto, storeId: string): WarehouseItem {
  const u = (dto.unit || 'dona').toLowerCase();
  const unit: WarehouseItem['unit'] =
    u === 'kg' ? 'Kg' : u === 'liter' || u === 'litr' ? 'Litr' : 'Dona';
  return {
    id: String(dto.warehouse_item_id || dto.id),
    storeId,
    name: dto.name,
    unit,
    quantity: Number(dto.stock_qty ?? 0),
    minQuantity: Number(dto.min_stock_alert ?? 0),
    barcode: dto.barcode || undefined,
    sku: dto.sku || undefined,
    sellingPrice: Number(dto.selling_price ?? 0) || undefined,
    warehouseItemId: dto.warehouse_item_id || undefined,
    linkedProductId: dto.id || undefined,
    linkedProductIds: dto.id ? [dto.id] : undefined,
    imageUrl: '',
    lastUnitPrice: Number(dto.cost_price ?? 0),
    updatedAt: Date.now(),
  };
}

function mapSupplierDto(dto: SupplierDto, storeId: string): Supplier {
  return {
    id: String(dto.id),
    storeId,
    name: dto.name,
    phone: dto.phone,
    company: dto.contact_person || dto.address || undefined,
    contactPerson: dto.contact_person || undefined,
    address: dto.address || undefined,
    note: dto.note || undefined,
    isActive: dto.is_active,
    totalSuppliedAmount: Number(dto.total_supplied_amount ?? 0),
    totalPaidAmount: dto.total_paid_amount ?? null,
    recordedInvoicePaidAmount: dto.recorded_invoice_paid_amount,
    invoiceDebtAmount: Number(dto.invoice_debt_amount ?? 0),
    debtReconciliationDifference: Number(dto.debt_reconciliation_difference ?? 0),
    reconciliationRequired: Boolean(dto.reconciliation_required),
    debtAmount: Number(dto.current_debt ?? 0),
    lastDeliveryLabel: dto.last_delivery_at ? formatDateShort(dto.last_delivery_at) : undefined,
  };
}

function mapWarehouseInvoiceDto(dto: WarehouseInvoiceDto, storeId: string): WarehouseIntake {
  const paid = Number(dto.paid_amount ?? 0);
  const debt = Number(dto.remaining_debt ?? 0);
  const status =
    dto.payment_status || (debt <= 0 ? 'paid' : paid > 0 ? 'partially_paid' : 'unpaid');
  return {
    id: String(dto.id),
    storeId,
    invoiceNumber: dto.invoice_number,
    supplierId: dto.supplier ? String(dto.supplier.id) : '',
    supplierName: dto.supplier?.name || 'Ta’minotchi',
    supplierPhone: dto.supplier?.phone ?? null,
    warehouseItemId: '',
    itemName: `${dto.items_count} ta pozitsiya`,
    unit: 'Dona',
    quantity: dto.items_count,
    unitPrice: 0,
    totalAmount: Number(dto.total_amount ?? 0),
    paidAmount: paid,
    debtAmount: debt,
    paymentStatus: status,
    paymentMethod: dto.payment_method ?? null,
    receivedBy: dto.received_by ?? null,
    note: dto.note ?? null,
    reconciliationRequired: Boolean(dto.reconciliation_required),
    recordedInvoicePaidAmount: dto.recorded_invoice_paid_amount,
    receivedAtIso: dto.received_at,
    dateLabel: formatDateShort(dto.received_at),
    createdAt: new Date(dto.received_at).getTime() || Date.now(),
  };
}

function mapProfileDtoToOwnerProfile(dto: SellerProfileDataDto): OwnerProfile {
  const u = (dto?.user ?? {}) as Partial<SellerProfileDataDto['user']>;
  const fullName = u.full_name || `${u.first_name || ''} ${u.last_name || ''}`.trim();
  const shortName =
    u.first_name || (fullName ? fullName.split(' ')[0] : 'Foydalanuvchi');
  return {
    fullName,
    shortName,
    roleTitle: u.role_label || u.role || 'Seller',
    partnerSince: u.registered_at ? formatDateShort(u.registered_at) : '—',
    avatarUrl: resolveMediaUrl(u.avatar_url),
    primaryPhone: u.phone || '',
    secondaryPhone: '',
    pinfl: '',
    passportNumber: '',
    birthDate: '',
    ageLabel: '',
    email: u.email || '',
    legalEntityName: dto.business_summary?.legal_entity_name || '',
    brandName: fullName,
    inn: dto.business_summary?.inn_tin || '',
    certificateNumber: '',
    ownershipTitle: u.role_label || '',
    ownershipShare: '',
    legalAddress: '',
    bankName: '',
    bankAccount: '',
    bankMfo: '',
    currency: dto.preferences?.currency || 'UZS',
    contractNumber: '',
    contractExpiry: '',
    documents: [],
  };
}

function mapSmsLogToSmsMessage(
  item: SellerSmsLogsResponseDto['items'][number]
): SmsMessage {
  const status: SmsMessage['status'] =
    item.send_status?.toLowerCase() === 'sent' || item.send_status?.toLowerCase() === 'delivered'
      ? 'delivered'
      : item.send_status?.toLowerCase() === 'failed'
      ? 'failed'
      : 'pending';
  const cat: SmsMessage['category'] =
    item.sms_category === 'debt'
      ? 'debt'
      : item.sms_category?.includes('order')
      ? 'order'
      : 'staff';

  return {
    id: String(item.id),
    storeId: String(item.store_id),
    externalId: `#SMS-${item.id}`,
    channel: 'sms',
    provider: 'SMS Gateway',
    recipientName: item.recipient_role || item.phone_number,
    recipientRole: item.recipient_role === 'debtor' ? 'debtor' : item.recipient_role === 'worker' ? 'staff' : 'customer',
    recipientPhone: item.phone_number,
    maskedPhone: item.phone_number,
    purposeTitle: item.sms_type || item.sms_category,
    category: cat,
    referenceCode: item.order_id ? `#${item.order_id}` : undefined,
    body: item.message_text || '—',
    templateName: item.sms_type || 'Tizim xabari',
    encoding: 'UTF-8',
    charCount: (item.message_text || '').length,
    segments: 1,
    cost: 0,
    status,
    dlrCode: item.send_status?.toUpperCase() || 'SENT',
    errorReason: item.send_fail_reason || undefined,
    dateLabel: formatDateTime(item.created_at),
    deliveredAtLabel: formatDateTime(item.created_at),
    cashierName: item.store_name || '',
    createdAt: new Date(item.created_at).getTime() || Date.now(),
  };
}

interface AppContextValue {
  isAuthenticated: boolean;
  userRole: string | null;
  authUser: LoginUserInfo | null;
  bootstrapLoading: boolean;
  bootstrapError: string | null;
  storesLoading: boolean;
  storesError: string | null;
  storesNoticeBanner: { title: string; description: string } | null;
  sellerProfile: SellerProfileDataDto | null;
  dashboardSummary: DashboardSummaryDto | null;
  sellerStatistics: SellerStatisticsDto | null;
  productAnalytics: ProductAnalyticsResponseDto | null;
  ordersSummaryBadges: {
    total_count: number;
    new_count: number;
    preparing_count: number;
    ready_count: number;
    delivering_count: number;
    delivered_count: number;
    cancelled_count: number;
  } | null;
  ordersLoading: boolean;
  productsLoading: boolean;
  productsError: string | null;
  unreadNotificationsCount: number;
  language: Language;
  darkMode: boolean;
  screen: ScreenId;
  history: ScreenId[];
  selectedStoreId: string;
  selectedProductId: string | null;
  selectedOrderId: string | null;
  selectedWarehouseItemId: string | null;
  selectedSettlementId: string | null;
  selectedSmsId: string | null;
  selectedStaffId: string | null;
  selectedPayrollId: string | null;
  selectedCustomRoleId: string | null;
  selectedInvitationId: string | null;
  selectedExpenseId: string | null;
  selectedDebtorId: string | null;
  selectedDebtDocId: string | null;
  selectedRepaymentReceiptId: string | null;
  selectedPosTransactionId: string | null;
  smsRecipientFilter: string;
  ownerProfile: OwnerProfile;
  stores: Store[];
  products: Product[];
  posCatalog: PosSyncProductDto[];
  posCurrentShift: PosShiftDto | null;
  lastClosedShift: PosShiftDto | null;
  posSalesSummary: PosSalesHistoryResponseDto['summary'] | null;
  debtorsSummary: DebtorsListResponseDto['summary'] | null;
  posOutbox: PosOutboxEntry[];
  orders: Order[];
  notifications: NotificationItem[];
  nasiyaRecords: NasiyaRecord[];
  repaymentReceipts: DebtRepaymentReceipt[];
  expenses: ExpenseItem[];
  expenseCategories: ExpenseCategoryItem[];
  recurringExpenses: RecurringExpense[];
  expenseFilters: ExpenseFilterState;
  expenseFilterOpen: boolean;
  posTransactions: PosTransaction[];
  posShiftOpen: Record<string, boolean>;
  posShifts: Record<string, PosShiftSession>;
  zReports: ZReportRecord[];
  posCart: PosReceiptItem[];
  posDiscount: number;
  posOrderNote: string;
  posCheckoutDraft: PosCheckoutDraft;
  apiSync: ApiSyncState;
  settlements: SettlementRecord[];
  unsettledOrders: UnsettledOrder[];
  staffMembers: StaffMember[];
  staffInvitations: StaffInvitation[];
  customRoles: CustomRole[];
  backendPermissionGroups: BackendPermissionGroup[];
  staffLoading: boolean;
  staffError: string | null;
  staffSummary: StaffSummaryCounts | null;
  payrollMonth: string;
  payrollDashboard: PayrollDashboardDto | null;
  payrollLoading: boolean;
  payrollError: string | null;
  payrollRecords: PayrollRecord[];
  salaryAuditLogs: SalaryChangeAudit[];
  staffAuditEvents: StaffAuditEvent[];
  storeNotifications: StoreNotificationConfig;
  telegramBot: TelegramBotState;
  reviews: ReviewItem[];
  warehouseItems: WarehouseItem[];
  suppliers: Supplier[];
  warehouseIntakes: WarehouseIntake[];
  warehouseSummary: WarehouseOverviewSummary | null;
  warehouseLoading: boolean;
  warehouseError: string | null;
  smsMessages: SmsMessage[];
  smsBillingSettings: SmsBillingSettings;
  smsTransactions: SmsTransaction[];
  smsTemplates: SmsTemplate[];
  filters: ProductFilterState;
  quickStockProductId: string | null;
  filterSheetOpen: boolean;
  toast: ToastState | null;
  login: (phone: string, password: string, mode?: 'seller' | 'worker') => Promise<{ ok: boolean; error?: string }>;
  completeOtpLogin: (tokenRes: TokenResponseDto) => Promise<void>;
  logout: () => void;
  logoutConfirmOpen: boolean;
  requestLogout: () => void;
  cancelLogout: () => void;
  refreshAllBootstrap: () => Promise<void>;
  refreshStores: () => Promise<void>;
  refreshOrders: (options?: { silent?: boolean }) => Promise<void>;
  refreshProducts: (storeId?: string) => Promise<void>;
  refreshNotifications: () => Promise<void>;
  refreshPosState: (storeId?: string) => Promise<void>;
  syncPosCatalog: (storeId?: string, forceFull?: boolean) => Promise<PosSyncProductDto[]>;
  flushPosOutbox: (storeId?: string) => Promise<void>;
  refreshDebtors: (storeId?: string) => Promise<void>;
  refreshWarehouse: (storeId?: string) => Promise<void>;
  refreshExpenses: (storeId?: string) => Promise<void>;
  refreshStaff: (storeId?: string) => Promise<void>;
  refreshPayroll: (monthKey?: string, storeId?: string) => Promise<void>;
  setPayrollMonth: (monthKey: string) => void;
  setLanguage: (lang: Language) => void;
  toggleDarkMode: () => void;
  navigate: (
    next: ScreenId,
    options?: {
      storeId?: string;
      productId?: string;
      orderId?: string;
      warehouseItemId?: string | null;
      settlementId?: string | null;
      smsId?: string | null;
      staffId?: string | null;
      payrollId?: string | null;
      customRoleId?: string | null;
      invitationId?: string | null;
      expenseId?: string | null;
      debtorId?: string | null;
      debtDocId?: string | null;
      repaymentReceiptId?: string | null;
      posTransactionId?: string | null;
      smsRecipientFilter?: string;
    }
  ) => void;
  goBack: () => void;
  selectStore: (storeId: string) => void;
  updateOwnerProfile: (updates: Partial<OwnerProfile>) => Promise<void>;
  addOwnerDocument: (doc: Omit<OwnerDocument, 'id'>) => void;
  toggleStorePause: (storeId: string) => Promise<void>;
  updateStoreLocation: (storeId: string, latitude: number, longitude: number) => Promise<void>;
  /** Resolves to false when the server did not accept the change. */
  updateStoreInfo: (storeId: string, fields: StoreUpdateFields, category?: string) => Promise<boolean>;
  saveStoreWorkingHours: (storeId: string, is247: boolean, workingHours: DaySchedule[]) => Promise<void>;
  applyStoreGallery: (storeId: string, gallery: GalleryPhoto[]) => void;
  applyStoreLogo: (storeId: string, logoUrl: string) => void;
  openQuickStock: (productId: string) => void;
  closeQuickStock: () => void;
  updateProductStock: (productId: string, newStock: number, newThreshold?: number) => Promise<void>;
  toggleProductInStock: (productId: string, inStock: boolean, notes?: string) => Promise<boolean>;
  toggleProductActive: (productId: string) => Promise<void>;
  addProduct: (formData: FormData) => Promise<Product | null>;
  updateProduct: (productId: string, formData: FormData) => Promise<Product | null>;
  archiveProduct: (productId: string) => Promise<void>;
  setFilters: (next: ProductFilterState) => void;
  resetFilters: () => void;
  setFilterSheetOpen: (open: boolean) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus, cancelReason?: string) => Promise<void>;
  createManualDebt: (payload: {
    storeId: string;
    debtorId?: string;
    customerName: string;
    customerPhone: string;
    customerAddress?: string;
    amount: number;
    reason?: string;
    issueDateLabel: string;
    dueDateLabel: string;
    dueIsoDate?: string;
    creditLimit?: number | null;
    note?: string;
    sendSms?: boolean;
  }) => Promise<{ debtor: NasiyaRecord; document: DebtDocument } | null>;
  recordFifoRepayment: (payload: {
    debtorId: string;
    debtorName?: string;
    debtorPhone?: string;
    previousDebt?: number;
    amount: number;
    method: NasiyaPayment['method'];
    mode: 'fifo' | 'manual';
    selectedDocIds?: string[];
    note?: string;
    sendSms?: boolean;
  }) => Promise<DebtRepaymentReceipt | null>;
  openPosShift: (storeId: string, openingCash: number) => Promise<PosShiftDto | null>;
  togglePosShift: (storeId: string, openingCash?: number) => Promise<void>;
  addPosCartItem: (productId: string, qty?: number, productOverride?: { name: string; price: number; sku?: string; stock?: number }) => boolean;
  updatePosCartQty: (productId: string, delta: number) => void;
  removePosCartItem: (productId: string) => void;
  clearPosCart: () => void;
  setPosDiscount: (amount: number) => void;
  setPosOrderNote: (note: string) => void;
  updatePosCheckoutDraft: (updates: Partial<PosCheckoutDraft>) => void;
  completePosCheckoutSale: (params?: {
    cashReceived?: number;
    cashAmount?: number;
    cardAmount?: number;
    terminalCardMask?: string;
    terminalRrn?: string;
  }) => Promise<PosTransaction | null>;
  closePosShiftWithZReport: (payload: {
    storeId: string;
    actualCash: number;
    note?: string;
  }) => Promise<ZReportRecord | null>;
  refundPosTransaction: (payload: {
    transactionId: string;
    reason: string;
    refundMethod: 'cash' | 'card';
    items: Array<{ sale_item_id: number; quantity: number } | { product_id: number; quantity: number }>;
  }) => Promise<PosRefundResponseDto | null>;
  addExpense: (
    expense: Omit<ExpenseItem, 'id' | 'dateLabel' | 'expenseDateIso'> & {
      dateLabel?: string;
      expenseDateIso?: string;
      recurringCycle?: RecurringFrequency;
      recurringNextDueDate?: string;
      recurringEndDate?: string | null;
      recurringAutoCreate?: boolean;
      createTemplateOnly?: boolean;
    }
  ) => Promise<{ expense: ExpenseItem | null; recurring: RecurringExpense | null } | null>;
  deleteExpense: (expenseId: string) => Promise<boolean>;
  updateExpenseItem: (
    expenseId: string,
    updates: Partial<Pick<ExpenseItem, 'title' | 'amount' | 'categoryId' | 'paymentMethod' | 'expenseDateIso' | 'note' | 'receiptUrl'>>
  ) => Promise<ExpenseItem | null>;
  addExpenseCategory: (
    cat: Omit<ExpenseCategoryItem, 'id' | 'isSystem' | 'isArchived'>
  ) => Promise<ExpenseCategoryItem | null>;
  updateExpenseCategory: (categoryId: string, updates: Partial<ExpenseCategoryItem>) => Promise<void>;
  deleteExpenseCategory: (categoryId: string) => Promise<boolean>;
  toggleRecurringExpenseActive: (recurringId: string) => Promise<void>;
  updateRecurringExpense: (
    recurringId: string,
    updates: Partial<{
      title: string;
      amount: number;
      categoryId: string;
      paymentMethod: ExpensePaymentMethod;
      cycle: RecurringFrequency;
      nextDueDateIso: string;
      endDateIso: string | null;
      clearEndDate: boolean;
      autoCreate: boolean;
      note: string | null;
      reason: string | null;
    }>
  ) => Promise<boolean>;
  deleteRecurringExpense: (recurringId: string) => Promise<{ deleted: boolean; cancelled: boolean } | null>;
  setExpenseFilters: (next: ExpenseFilterState) => void;
  resetExpenseFilters: () => void;
  setExpenseFilterOpen: (open: boolean) => void;
  toggleStaffShift: (staffId: string) => Promise<void>;
  toggleStaffSuspended: (staffId: string) => Promise<void>;
  updateStaffMember: (
    staffId: string,
    updates: Partial<StaffMember> & {
      receiveBotNotification?: boolean;
      receivePushNotification?: boolean;
      receiveSms?: boolean;
    }
  ) => Promise<boolean>;
  inviteStaffMember: (params: {
    storeId: string;
    fullName: string;
    phone: string;
    roleId: number;
    note?: string;
  }) => Promise<StaffInvitation | null>;
  approveStaffInvitation: (invitationId: string) => Promise<void>;
  rejectStaffInvitation: (invitationId: string, reason?: string) => Promise<void>;
  cancelStaffInvitation: (invitationId: string) => Promise<void>;
  respondToStaffOffer: (invitationId: string, accepted: boolean) => Promise<void>;
  replyToReview: (reviewId: string, replyText: string) => Promise<void>;
  addWarehouseItem: (
    item: Omit<WarehouseItem, 'id' | 'updatedAt'> & {
      costPrice?: number;
      sellingPrice?: number;
      categoryId?: number | null;
    }
  ) => Promise<WarehouseItem | null>;
  updateWarehouseItem: (
    itemId: string,
    updates: Partial<WarehouseItem> & { costPrice?: number; sellingPrice?: number }
  ) => Promise<boolean>;
  deleteWarehouseItem: (itemId: string) => Promise<void>;
  addSupplier: (
    supplier: Omit<Supplier, 'id' | 'debtAmount'> & { debtAmount?: number }
  ) => Promise<Supplier | null>;
  updateSupplier: (supplierId: string, updates: Partial<Supplier>) => Promise<void>;
  deleteSupplier: (supplierId: string) => Promise<boolean>;
  paySupplierInvoice: (
    invoiceId: number,
    amount: number,
    method: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other',
    note?: string
  ) => Promise<void>;
  createWarehouseIntake: (params: {
    storeId: string;
    supplierId: string;
    invoiceNumber: string;
    receivedAtIso: string;
    paymentMethod: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other';
    paidAmount: number;
    note?: string;
    items: Array<{ product_id: number; quantity: number; cost_price: number; selling_price?: number }>;
  }) => Promise<WarehouseIntake | null>;
  setSmsRecipientFilter: (q: string) => void;
  saveCustomRole: (
    role: Omit<CustomRole, 'id' | 'updatedAtLabel'> & { id?: string }
  ) => Promise<CustomRole | null>;
  deleteCustomRole: (roleId: string) => Promise<void>;
  recordSalaryPayment: (params: {
    staffId: number;
    amount: number;
    method: 'cash' | 'card' | 'bank_transfer';
    period: string;
    note?: string;
  }) => Promise<boolean>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  sendDebtReminder: (payload: {
    storeId: string;
    debtorId: string;
    docId?: string;
    channel: 'sms' | 'telegram';
  }) => void;
  recordRecurringExpensePayment: (payload: {
    recurringId: string;
  }) => Promise<{ expense_id: number; next_due_date: string } | null>;
  addPosCashMovement: (payload: {
    storeId: string;
    type: 'cash_in' | 'encashment';
    amount: number;
    reason: string;
  }) => void;
  topUpSmsBalance: (amount: number, method: string, description?: string) => void;
  updateSmsBillingSettings: (updates: Partial<SmsBillingSettings>) => void;
  sendSmsMessage: (payload: {
    storeId: string;
    channel: SmsChannel;
    recipientName: string;
    recipientRole: SmsRecipientRole;
    recipientPhone: string;
    purposeTitle: string;
    category: SmsCategory;
    body: string;
    templateName?: string;
  }) => void;
  retrySmsMessage: (smsId: string) => void;
  updateSmsTemplate: (templateId: string, updates: Partial<SmsTemplate>) => void;
  addSmsTemplate: (template: Omit<SmsTemplate, 'id' | 'code'>) => SmsTemplate;
  resetDemoData: () => void;
  updateStaffSalary: (params: {
    storeId?: string;
    staffId: string;
    salaryType?: 'fixed' | 'percent' | 'fixed_plus_percent';
    newSalary: number;
    salesPercent?: number;
    includeOnlineOrders?: boolean;
    effectiveFromIso?: string;
    effectiveDateLabel: string;
    paymentDay: number;
    reason: string;
    onError?: (message: string) => void;
  }) => Promise<boolean>;
  requestSettlementPayout: (storeId: string, amount: number, bankAccount: string) => void;
  resendStaffInvitation: (invitationId: string) => Promise<void>;
  removeStaffMember: (staffId: string) => Promise<void>;
  saveStaffPermissions: (
    staffId: string,
    permissionKeys: string[],
    template: RoleTemplateKey,
    customRoleId?: string
  ) => Promise<void>;
  updateStoreNotifications: (next: StoreNotificationConfig) => Promise<void>;
  refreshTelegramStatus: () => Promise<void>;
  verifyTelegramBot: () => Promise<void>;
  disconnectTelegramBot: () => Promise<void>;
  regenerateTelegramCode: () => Promise<void>;
  sendTelegramTestMessage: () => void;
  paySupplierDebt: (
    supplierId: string,
    amount: number,
    method?: 'cash' | 'card' | 'bank_transfer' | 'click' | 'payme' | 'other',
    note?: string,
    invoiceId?: number
  ) => Promise<boolean>;
  showToast: (message: string, icon?: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const loadUiPrefs = () => {
    try {
      const raw = localStorage.getItem(UI_PREFS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  const prefs = loadUiPrefs();

  const initialAuth = Boolean(apiConfig.getAccessToken());
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(initialAuth);
  const [userRole, setUserRole] = useState<string | null>(apiConfig.getUserRole());
  const [authUser, setAuthUser] = useState<LoginUserInfo | null>(null);

  const [bootstrapLoading, setBootstrapLoading] = useState<boolean>(initialAuth);
  const [bootstrapError, setBootstrapError] = useState<string | null>(null);
  const [storesLoading, setStoresLoading] = useState<boolean>(false);
  const [storesError, setStoresError] = useState<string | null>(null);
  const [storesNoticeBanner, setStoresNoticeBanner] = useState<{ title: string; description: string } | null>(null);

  const [language, setLanguageState] = useState<Language>(
    (prefs?.language as Language) || apiConfig.getLanguage()
  );
  const [darkMode, setDarkMode] = useState<boolean>(Boolean(prefs?.darkMode));
  const [screen, setScreen] = useState<ScreenId>(
    !initialAuth ? 'login' : prefs?.screen && prefs.screen !== 'login' ? prefs.screen : 'dashboard'
  );
  const [history, setHistory] = useState<ScreenId[]>([initialAuth ? 'dashboard' : 'login']);
  const [selectedStoreId, setSelectedStoreId] = useState<string>(prefs?.selectedStoreId || '');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);
  const [selectedWarehouseItemId, setSelectedWarehouseItemId] = useState<string | null>(null);
  const [selectedSettlementId, setSelectedSettlementId] = useState<string | null>(null);
  const [selectedSmsId, setSelectedSmsId] = useState<string | null>(null);
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(null);
  const [selectedPayrollId, setSelectedPayrollId] = useState<string | null>(null);
  const [selectedCustomRoleId, setSelectedCustomRoleId] = useState<string | null>(null);
  const [selectedInvitationId, setSelectedInvitationId] = useState<string | null>(null);
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);
  const [selectedDebtorId, setSelectedDebtorId] = useState<string | null>(null);
  const [selectedDebtDocId, setSelectedDebtDocId] = useState<string | null>(null);
  const [selectedRepaymentReceiptId, setSelectedRepaymentReceiptId] = useState<string | null>(null);
  const [selectedPosTransactionId, setSelectedPosTransactionId] = useState<string | null>(null);
  const [smsRecipientFilter, setSmsRecipientFilter] = useState<string>('');

  const [sellerProfile, setSellerProfile] = useState<SellerProfileDataDto | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<OwnerProfile>(EMPTY_OWNER_PROFILE);
  const [dashboardSummary, setDashboardSummary] = useState<DashboardSummaryDto | null>(null);
  const [sellerStatistics, setSellerStatistics] = useState<SellerStatisticsDto | null>(null);
  const [productAnalytics, setProductAnalytics] = useState<ProductAnalyticsResponseDto | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState<boolean>(false);
  const [productsError, setProductsError] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState<boolean>(false);
  const [ordersSummaryBadges, setOrdersSummaryBadges] = useState<AppContextValue['ordersSummaryBadges']>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadNotificationsCount, setUnreadNotificationsCount] = useState<number>(0);

  const [posCatalog, setPosCatalog] = useState<PosSyncProductDto[]>([]);
  const [posCurrentShift, setPosCurrentShift] = useState<PosShiftDto | null>(null);
  const [lastClosedShift, setLastClosedShift] = useState<PosShiftDto | null>(null);
  const [posSalesSummary, setPosSalesSummary] = useState<PosSalesHistoryResponseDto['summary'] | null>(null);
  const [debtorsSummary, setDebtorsSummary] = useState<DebtorsListResponseDto['summary'] | null>(null);
  const [posOutbox, setPosOutbox] = useState<PosOutboxEntry[]>([]);

  const [nasiyaPosState, dispatchNasiyaPos] = useReducer(nasiyaPosReducer, {
    nasiyaRecords: [],
    repaymentReceipts: [],
    posTransactions: [],
    posShiftOpen: {},
    posShifts: {},
    zReports: [],
    sync: {
      status: 'idle',
      lastSyncedAt: null,
      pendingCount: 0,
      lastError: null,
    },
  });

  const {
    nasiyaRecords,
    repaymentReceipts,
    posTransactions,
    posShiftOpen,
    posShifts,
    zReports,
    sync: apiSync,
  } = nasiyaPosState;

  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [expenseCategories, setExpenseCategories] = useState<ExpenseCategoryItem[]>([]);
  const [recurringExpenses, setRecurringExpenses] = useState<RecurringExpense[]>([]);
  const [expenseFilters, setExpenseFilters] = useState<ExpenseFilterState>(DEFAULT_EXPENSE_FILTERS);
  const [expenseFilterOpen, setExpenseFilterOpen] = useState(false);

  const [settlements, setSettlements] = useState<SettlementRecord[]>([]);
  const [unsettledOrders, setUnsettledOrders] = useState<UnsettledOrder[]>([]);
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>([]);
  const [staffInvitations, setStaffInvitations] = useState<StaffInvitation[]>([]);
  const [customRoles, setCustomRoles] = useState<CustomRole[]>([]);
  const [backendPermissionGroups, setBackendPermissionGroups] = useState<BackendPermissionGroup[]>([]);
  const [staffLoading, setStaffLoading] = useState<boolean>(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [staffSummary, setStaffSummary] = useState<StaffSummaryCounts | null>(null);
  const [payrollMonth, setPayrollMonth] = useState<string>(() => formatMonthKey(new Date()));
  const [payrollDashboard, setPayrollDashboard] = useState<PayrollDashboardDto | null>(null);
  const [payrollLoading, setPayrollLoading] = useState<boolean>(false);
  const [payrollError, setPayrollError] = useState<string | null>(null);
  const [payrollRecords, setPayrollRecords] = useState<PayrollRecord[]>([]);
  const [salaryAuditLogs, setSalaryAuditLogs] = useState<SalaryChangeAudit[]>([]);
  const [staffAuditEvents, setStaffAuditEvents] = useState<StaffAuditEvent[]>([]);
  const [storeNotifications, setStoreNotifications] =
    useState<StoreNotificationConfig>(EMPTY_STORE_NOTIFICATIONS);
  const [telegramBot, setTelegramBot] = useState<TelegramBotState>(DEFAULT_TELEGRAM_BOT_STATE);
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [warehouseItems, setWarehouseItems] = useState<WarehouseItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouseIntakes, setWarehouseIntakes] = useState<WarehouseIntake[]>([]);
  const [warehouseSummary, setWarehouseSummary] = useState<WarehouseOverviewSummary | null>(null);
  const [warehouseLoading, setWarehouseLoading] = useState<boolean>(false);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);
  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>([]);
  const [smsBillingSettings, setSmsBillingSettings] = useState<SmsBillingSettings>(
    DEFAULT_SMS_BILLING_SETTINGS
  );
  const [smsTransactions, setSmsTransactions] = useState<SmsTransaction[]>([]);
  const [smsTemplates, setSmsTemplates] = useState<SmsTemplate[]>([]);

  const [filters, setFilters] = useState<ProductFilterState>(DEFAULT_FILTERS);
  const [quickStockProductId, setQuickStockProductId] = useState<string | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [posCart, setPosCart] = useState<PosReceiptItem[]>(prefs?.posCart ?? []);
  const [posDiscount, setPosDiscount] = useState<number>(prefs?.posDiscount ?? 0);
  const [posOrderNote, setPosOrderNote] = useState<string>(prefs?.posOrderNote ?? '');
  const [posCheckoutDraft, setPosCheckoutDraft] = useState<PosCheckoutDraft>({
    paymentChannel: 'cash',
    cardSubTab: 'pos',
    mixCashAmount: 0,
    mixCardAmount: 0,
    initialPaid: 0,
    initialPayMethod: 'Naqd',
    dueDateLabel: '7 kun ichida',
    dueIsoDate: getTashkentTodayIso(new Date(Date.now() + 7 * 86400000)),
    debtorId: null,
    newDebtor: null,
    debtNote: '',
    sendSms: true,
  });

  const lastEventIdRef = useRef<string | null>(null);
  const sseAbortRef = useRef<AbortController | null>(null);
  const storesRef = useRef<Store[]>(stores);
  storesRef.current = stores;
  const posShiftOpenRef = useRef(posShiftOpen);
  posShiftOpenRef.current = posShiftOpen;
  const posShiftsRef = useRef(posShifts);
  posShiftsRef.current = posShifts;
  const ownerShortNameRef = useRef(ownerProfile.shortName);
  ownerShortNameRef.current = ownerProfile.shortName;
  const lastBootstrappedTokenRef = useRef<string | null>(null);
  const bootstrapInFlightRef = useRef<Promise<void> | null>(null);

  const showToast = useCallback((message: string, icon = 'check_circle') => {
    const id = Date.now();
    setToast({ id, message, icon });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3000);
  }, []);

  const setLanguage = useCallback((lang: Language) => {
    setLanguageState(lang);
    apiConfig.setLanguage(lang);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        UI_PREFS_KEY,
        JSON.stringify({
          language,
          darkMode,
          screen: screen === 'login' ? 'dashboard' : screen,
          selectedStoreId,
          posCart,
          posDiscount,
          posOrderNote,
        })
      );
    } catch {
      // ignore storage errors
    }
  }, [language, darkMode, screen, selectedStoreId, posCart, posDiscount, posOrderNote]);

  const ordersRequestRef = useRef(0);

  const clearDomainState = useCallback(() => {
    setSellerProfile(null);
    setOwnerProfile(EMPTY_OWNER_PROFILE);
    setAuthUser(null);
    setDashboardSummary(null);
    setStores([]);
    setProducts([]);
    ordersRequestRef.current += 1;
    setOrders([]);
    setOrdersSummaryBadges(null);
    setNotifications([]);
    setUnreadNotificationsCount(0);
    setPosCatalog([]);
    setPosCurrentShift(null);
    setLastClosedShift(null);
    setPosSalesSummary(null);
    setDebtorsSummary(null);
    setPosOutbox([]);
    dispatchNasiyaPos({
      type: 'HYDRATE_NASIYA_POS',
      payload: {
        nasiyaRecords: [],
        repaymentReceipts: [],
        posTransactions: [],
        posShiftOpen: {},
        posShifts: {},
        zReports: [],
      },
    });
    setExpenses([]);
    setExpenseCategories([]);
    setRecurringExpenses([]);
    setSettlements([]);
    setUnsettledOrders([]);
    setStaffMembers([]);
    setStaffInvitations([]);
    setCustomRoles([]);
    setBackendPermissionGroups([]);
    setStaffSummary(null);
    setStaffError(null);
    setPayrollDashboard(null);
    setPayrollError(null);
    setPayrollRecords([]);
    setStaffAuditEvents([]);
    setReviews([]);
    setWarehouseItems([]);
    setSuppliers([]);
    setWarehouseIntakes([]);
    setWarehouseSummary(null);
    setWarehouseLoading(false);
    setWarehouseError(null);
    setSmsMessages([]);
    setPosCart([]);
    setPosDiscount(0);
    setPosOrderNote('');
  }, []);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const requestLogout = useCallback(() => setLogoutConfirmOpen(true), []);
  const cancelLogout = useCallback(() => setLogoutConfirmOpen(false), []);

  const logout = useCallback(() => {
    setLogoutConfirmOpen(false);
    sseAbortRef.current?.abort();
    sseAbortRef.current = null;
    lastBootstrappedTokenRef.current = null;
    bootstrapInFlightRef.current = null;
    if (apiConfig.getAccessToken()) {
      void authApi.logout().catch(() => {});
    }
    apiConfig.clearSession();
    setIsAuthenticated(false);
    setUserRole(null);
    setSelectedStoreId('');
    setDashboardSummary(null);
    setSellerStatistics(null);
    setProductAnalytics(null);
    clearDomainState();
    setScreen('login');
    setHistory(['login']);
  }, [clearDomainState]);

  useEffect(() => {
    apiConfig.setOnAuthExpired(() => {
      sseAbortRef.current?.abort();
      lastBootstrappedTokenRef.current = null;
      bootstrapInFlightRef.current = null;
      setIsAuthenticated(false);
      setUserRole(null);
      setScreen('login');
      showToast('Sessiya muddati tugadi. Qayta kiring.', 'lock_clock');
    });
    return () => apiConfig.setOnAuthExpired(null);
  }, [showToast]);

  const refreshNotifications = useCallback(async () => {
    if (!apiConfig.getAccessToken()) return;
    try {
      const res = await profileNotificationsApi.getNotifications({ page: 1, limit: 20 });
      const flat = res.notifications_grouped.flatMap((g) => g.items.map(mapNotificationDto));
      setNotifications(flat);
      setUnreadNotificationsCount(res.summary?.unread_count ?? 0);
    } catch {
      // keep existing notifications on transient error
    }
  }, []);

  const refreshStores = useCallback(async () => {
    if (!apiConfig.getAccessToken()) return;
    setStoresLoading(true);
    setStoresError(null);
    try {
      const res = await storesApi.getStoresList({ page: 1, limit: 100 });
      let mapped = res.stores.map(mapStoreDto);
      if (mapped.some((s) => isNumericSlugPlaceholder(s.slug, s.id))) {
        const myStoresRes = await storesApi
          .getMyStores()
          .catch(() => storesApi.getLegacyStores().catch(() => []));
        const slugMap = extractStoreSlugMap(myStoresRes);
        if (slugMap.size > 0) {
          mapped = mapped.map((s) => {
            const resolvedSlug = slugMap.get(s.id);
            return resolvedSlug ? { ...s, slug: resolvedSlug } : s;
          });
        }
      }
      setStores(mapped);
      setStoresNoticeBanner(res.summary?.notice_banner || null);
      setSelectedStoreId((prev) => {
        if (prev && mapped.some((s) => s.id === prev)) return prev;
        return mapped[0]?.id || '';
      });
    } catch (err) {
      // Fallback for worker accounts whose stores come from auth/me assigned_stores
      try {
        const me = await authApi.getMe();
        setAuthUser(me);
        if (Array.isArray(me.assigned_stores) && me.assigned_stores.length > 0) {
          let workerStores: Store[] = me.assigned_stores.map((as) => {
            const sid = String(as.store_id ?? as.id ?? '');
            const rawAs = as as { slug?: string; store_slug?: string };
            return {
              id: sid,
              code: `#${sid}`,
              branchId: `#FIL-${sid}`,
              slug: rawAs.slug || rawAs.store_slug || sid,
              name: as.name || `Filial #${sid}`,
              category: 'Filial',
              categoryIcon: 'storefront',
              isOpen: true,
              isPaused: false,
              is247: false,
              hoursLabel: '—',
              rating: 0,
              reviewCount: 0,
              address: '',
              landmark: '',
              phone: '',
              description: '',
              coverImage: '',
              logoImage: '',
              mapPreviewImage: '',
              todayRevenue: 0,
              todayOrdersCount: 0,
              avgPrepTime: '—',
              nasiyaTotal: 0,
              monthlyExpenses: 0,
              pendingSettlement: 0,
              staffCount: 0,
              workingHours: [],
              gallery: [],
            };
          });
          if (workerStores.some((s) => isNumericSlugPlaceholder(s.slug, s.id))) {
            const myStoresRes = await storesApi.getMyStores().catch(() => []);
            const slugMap = extractStoreSlugMap(myStoresRes);
            if (slugMap.size > 0) {
              workerStores = workerStores.map((s) => {
                const resolvedSlug = slugMap.get(s.id);
                return resolvedSlug ? { ...s, slug: resolvedSlug } : s;
              });
            }
          }
          setStores(workerStores);
          setSelectedStoreId((prev) =>
            prev && workerStores.some((s) => s.id === prev) ? prev : workerStores[0]?.id || ''
          );
          return;
        }
      } catch {
        // ignore fallback error
      }
      setStoresError(getReadableErrorMessage(err, 'Do‘konlar ro‘yxatini yuklab bo‘lmadi'));
    } finally {
      setStoresLoading(false);
    }
  }, []);

  const refreshAllBootstrap = useCallback(async () => {
    const token = apiConfig.getAccessToken();
    if (!token) return;
    if (bootstrapInFlightRef.current) {
      return bootstrapInFlightRef.current;
    }

    const run = (async () => {
      lastBootstrappedTokenRef.current = token;
      setBootstrapLoading(true);
      setBootstrapError(null);
      try {
        const [profileResult, meResult] = await Promise.allSettled([
          profileNotificationsApi.getProfile(),
          authApi.getMe(),
        ]);

        if (profileResult.status === 'fulfilled') {
          const dto = profileResult.value;
          setSellerProfile(dto);
          setOwnerProfile(mapProfileDtoToOwnerProfile(dto));
          if (dto.preferences?.language) {
            setLanguage(dto.preferences.language);
          }
          if (dto.preferences?.theme === 'DARK') setDarkMode(true);
          else if (dto.preferences?.theme === 'LIGHT') setDarkMode(false);
        }
        if (meResult.status === 'fulfilled') {
          const me = meResult.value;
          setAuthUser(me);
          if (me.role) setUserRole(me.role);
          if (profileResult.status !== 'fulfilled') {
            const full = me.full_name || 'Foydalanuvchi';
            setOwnerProfile((prev) => ({
              ...prev,
              fullName: full,
              shortName: full.split(' ')[0] || full,
              primaryPhone: me.phone_number || '',
              email: me.email || '',
              avatarUrl: resolveMediaUrl(me.avatar_url),
              roleTitle: me.role || 'Staff',
            }));
          }
        }

        await Promise.all([refreshStores(), refreshNotifications()]);
      } catch (err) {
        setBootstrapError(getReadableErrorMessage(err, 'Ma’lumotlarni yuklashda xatolik'));
      } finally {
        setBootstrapLoading(false);
        bootstrapInFlightRef.current = null;
      }
    })();

    bootstrapInFlightRef.current = run;
    return run;
  }, [refreshNotifications, refreshStores, setLanguage]);

  useEffect(() => {
    const token = apiConfig.getAccessToken();
    if (isAuthenticated && token && lastBootstrappedTokenRef.current !== token) {
      void refreshAllBootstrap();
    }
  }, [isAuthenticated, refreshAllBootstrap]);

  // Real-time SSE notifications listener
  useEffect(() => {
    if (!isAuthenticated || !apiConfig.getAccessToken() || !selectedStoreId) return;
    let active = true;
    let retryDelay = 3000;
    let hasSyncedOnce = false;

    const startSse = async () => {
      while (active && apiConfig.getAccessToken()) {
        const controller = new AbortController();
        sseAbortRef.current = controller;
        const startedAt = Date.now();
        let errorStatus: number | null = null;

        try {
          await connectSellerNotificationsSse({
            storeId: !Number.isNaN(Number(selectedStoreId)) ? Number(selectedStoreId) : null,
            lastEventId: lastEventIdRef.current,
            signal: controller.signal,
            onCursorUpdate: (cid) => {
              lastEventIdRef.current = cid;
            },
            onSync: (payload) => {
              setUnreadNotificationsCount(payload.unread_count ?? 0);
              if (hasSyncedOnce) {
                void refreshNotifications();
              }
              hasSyncedOnce = true;
            },
            onNotificationReceived: () => {
              void refreshNotifications();
            },
          });
        } catch (err) {
          if (!active) break;
          if (err instanceof ApiClientError) {
            errorStatus = err.status;
          }
        }

        if (!active) break;
        const decision = computeNextSseBackoff({
          currentDelayMs: retryDelay,
          connectionDurationMs: Date.now() - startedAt,
          errorStatus,
        });
        if (!decision.shouldRetry) break;

        retryDelay = decision.nextDelayMs;
        await new Promise((r) => window.setTimeout(r, retryDelay));
      }
    };

    void startSse();

    return () => {
      active = false;
      sseAbortRef.current?.abort();
    };
  }, [isAuthenticated, selectedStoreId, refreshNotifications]);

  // Barcha do‘konlarning buyurtmalari yuklanadi; ekranlar do‘kon bo‘yicha o‘zi ajratadi.
  const refreshOrders = useCallback(
    async (options?: { silent?: boolean }) => {
      if (!apiConfig.getAccessToken()) return;
      const requestId = ++ordersRequestRef.current;
      if (!options?.silent) setOrdersLoading(true);
      try {
        const res = await ordersApi.getOrdersList({
          page: 1,
          limit: 100,
        });
        // Kech kelgan eski javob yangi holatni bosib ketmasin.
        if (requestId !== ordersRequestRef.current) return;
        setOrders(res.orders.map(mapOrderListItemDto));
        setOrdersSummaryBadges(res.summary_badges);
      } catch {
        // handled per screen
      } finally {
        if (requestId === ordersRequestRef.current) setOrdersLoading(false);
      }
    },
    []
  );

  const resolveStoreSlug = useCallback(async (sid: string, forceLookup = false): Promise<string> => {
    const existing = storesRef.current.find((s) => s.id === sid);
    if (!forceLookup && existing && !isNumericSlugPlaceholder(existing.slug, sid)) {
      return existing.slug;
    }

    const applySlugMap = (resolvedMap: Map<string, string>): string | null => {
      if (resolvedMap.size === 0) return null;
      setStores((prev) =>
        prev.map((s) => {
          const nextSlug = resolvedMap.get(s.id);
          return nextSlug && nextSlug !== s.slug ? { ...s, slug: nextSlug } : s;
        })
      );
      return resolvedMap.get(sid) || null;
    };

    try {
      const myRes = await storesApi.getMyStores();
      const matched = applySlugMap(extractStoreSlugMap(myRes));
      if (matched) return matched;
    } catch {
      // try next fallback
    }

    try {
      const legacyRes = await storesApi.getLegacyStores();
      const matched = applySlugMap(extractStoreSlugMap(legacyRes));
      if (matched) return matched;
    } catch {
      // try next fallback
    }

    try {
      const detailRes = await storesApi.getStoreDetail(sid);
      if (detailRes?.store?.slug) {
        applySlugMap(new Map<string, string>([[sid, detailRes.store.slug]]));
        return detailRes.store.slug;
      }
    } catch {
      // try next fallback
    }

    try {
      const qrRes = await storesApi.getStoreQr(sid, 'json');
      if (qrRes?.store_slug) {
        applySlugMap(new Map<string, string>([[sid, qrRes.store_slug]]));
        return qrRes.store_slug;
      }
    } catch {
      // fall through
    }

    return existing?.slug || sid;
  }, []);

  const refreshProducts = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      setProductsLoading(true);
      setProductsError(null);

      const fetchAllForSlug = async (
        targetSlug: string
      ): Promise<{ items: SellerProductDto[]; categoryById: Map<number, NormalizedProductCategoryRef> }> => {
        const pageSize = 200;
        const maxPages = 10;
        const collected: SellerProductDto[] = [];
        const categoryById = new Map<number, NormalizedProductCategoryRef>();
        for (let page = 0; page < maxPages; page++) {
          const skip = page * pageSize;
          const rawRes = await productsApi.getStoreProducts(targetSlug, {
            skip,
            limit: pageSize,
          });
          const { items, categories, total } = extractProductListResponse(rawRes);
          for (const cat of categories) {
            categoryById.set(cat.id, cat);
          }
          collected.push(...items);
          if (items.length < pageSize || collected.length >= total) {
            break;
          }
        }
        return { items: collected, categoryById };
      };

      try {
        let slug = await resolveStoreSlug(sid);
        let result: { items: SellerProductDto[]; categoryById: Map<number, NormalizedProductCategoryRef> };
        try {
          result = await fetchAllForSlug(slug);
        } catch (firstErr) {
          const isNotFound =
            firstErr instanceof ApiClientError &&
            (firstErr.status === 404 ||
              firstErr.code?.toLowerCase().includes('store_not_found'));
          if (isNotFound && isNumericSlugPlaceholder(slug, sid)) {
            const retriedSlug = await resolveStoreSlug(sid, true);
            if (retriedSlug && retriedSlug !== slug) {
              slug = retriedSlug;
              result = await fetchAllForSlug(slug);
            } else {
              throw firstErr;
            }
          } else {
            throw firstErr;
          }
        }
        const mapped = result.items.map((item) => mapProductDto(item, sid, result.categoryById));
        setProducts((prev) => [...prev.filter((p) => p.storeId !== sid), ...mapped]);
      } catch (err) {
        setProductsError(getReadableErrorMessage(err, 'Mahsulotlarni yuklab bo‘lmadi'));
      } finally {
        setProductsLoading(false);
      }
    },
    [selectedStoreId, resolveStoreSlug]
  );

  const syncPosCatalog = useCallback(
    async (storeIdOverride?: string, forceFull = false): Promise<PosSyncProductDto[]> => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!sid) return [];
      const cached = loadPosCatalogCache(sid);
      if (cached.items.length > 0 && !forceFull) {
        setPosCatalog(cached.items);
      }
      dispatchNasiyaPos({ type: 'SYNC_START' });
      try {
        const status = await posApi.checkSyncStatus(sid, {
          local_products_count: cached.items.length,
          last_synced_at: cached.syncedAt,
          local_checksum: cached.checksum,
        });
        if (!status.is_synced || status.full_sync_required || cached.items.length === 0 || forceFull) {
          const synced = await posApi.syncAllProducts(sid, forceFull || status.full_sync_required);
          setPosCatalog(synced.items);
          dispatchNasiyaPos({
            type: 'SYNC_SUCCESS',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          });
          return synced.items;
        }
        dispatchNasiyaPos({
          type: 'SYNC_SUCCESS',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        });
        return cached.items;
      } catch (err) {
        dispatchNasiyaPos({
          type: 'SYNC_ERROR',
          error: getReadableErrorMessage(err, 'POS katalog sinxronizatsiyasi xatoligi'),
        });
        return cached.items;
      }
    },
    [selectedStoreId]
  );

  const flushPosOutbox = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!sid) return;
      const queued = loadPosOutbox(sid);
      setPosOutbox(queued);
      if (queued.length === 0) return;

      try {
        const res = await posApi.batchSyncSales(
          sid,
          queued.map((q) => q.payload)
        );
        const succeeded = new Set<string>();
        const errors = new Map<string, string>();
        res.results.forEach((r) => {
          if (r.success) succeeded.add(r.offline_id);
          else if (r.error?.message) errors.set(r.offline_id, r.error.message);
        });
        const remaining = queued
          .filter((entry) => !succeeded.has(entry.offline_id))
          .map((entry) => ({
            ...entry,
            last_error: errors.get(entry.offline_id) ?? entry.last_error,
          }));
        savePosOutbox(sid, remaining);
        setPosOutbox(remaining);
        if (succeeded.size > 0) {
          showToast(`${succeeded.size} ta navbatdagi chek sinxronlandi`, 'cloud_done');
        }
      } catch {
        // leave in outbox for retry
      }
    },
    [selectedStoreId, showToast]
  );

  const refreshPosState = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      setPosOutbox(loadPosOutbox(sid));
      try {
        const [shift, historyRes] = await Promise.all([
          posApi.getCurrentShift(sid),
          posApi.getSalesHistory(sid, { page: 1, limit: 40 }),
        ]);
        setPosCurrentShift(shift);
        setPosSalesSummary(historyRes.summary ?? null);
        dispatchNasiyaPos({
          type: 'SET_POS_SHIFT_OPEN',
          payload: { ...posShiftOpenRef.current, [sid]: Boolean(shift?.is_open) },
        });
        if (shift) {
          dispatchNasiyaPos({
            type: 'SET_POS_SHIFTS',
            payload: {
              ...posShiftsRef.current,
              [sid]: {
                storeId: sid,
                shiftNumber: shift.id,
                registerName: `Smena #${shift.id}`,
                openedAtLabel: formatDateTime(shift.opened_at),
                openedBy: shift.cashier_name || ownerShortNameRef.current || 'Kassir',
                openingFloat: Number(shift.opening_cash ?? 0),
                movements: [],
              },
            },
          });
        }
        dispatchNasiyaPos({
          type: 'SET_POS_TRANSACTIONS',
          payload: (historyRes.items || []).map((item) => mapPosSaleDto(item, sid)),
        });
      } catch {
        // permission or transient error handled by screens
      }
    },
    [selectedStoreId]
  );

  const refreshDebtors = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      try {
        const res = await debtsApi.getDebtors(sid, { page: 1, limit: 100 });
        setDebtorsSummary(res.summary ?? null);
        dispatchNasiyaPos({
          type: 'SET_NASIYA_RECORDS',
          payload: (res.items || []).map((d) => mapDebtorDto(d, sid)),
        });
      } catch {
        // handled by screen
      }
    },
    [selectedStoreId]
  );

  const refreshWarehouse = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      setWarehouseLoading(true);
      setWarehouseError(null);
      try {
        const [overviewRes, supRes, warehouseItemsRes] = await Promise.all([
          warehouseApi.getOverview(sid, { page: 1, limit: 50 }),
          warehouseApi.getSuppliers(sid, { page: 1, limit: 100 }),
          warehouseApi.getLegacyWarehouseItems(sid, { is_active: true }),
        ]);
        if (overviewRes.summary) {
          setWarehouseSummary({
            totalStockValue: Number(overviewRes.summary.total_stock_value ?? 0),
            totalInvoicesAmount: Number(overviewRes.summary.total_invoices_amount ?? 0),
            totalPaidToSuppliers: overviewRes.summary.total_paid_to_suppliers ?? null,
            recordedInvoicePaidAmount: overviewRes.summary.recorded_invoice_paid_amount,
            totalSupplierDebt: Number(overviewRes.summary.total_supplier_debt ?? 0),
            lowStockItemsCount: Number(overviewRes.summary.low_stock_items_count ?? 0),
            reconciliationRequired: Boolean(overviewRes.summary.reconciliation_required),
            currency: overviewRes.summary.currency || 'UZS',
          });
        }
        setWarehouseIntakes(
          (overviewRes.invoices || []).map((inv) => mapWarehouseInvoiceDto(inv, sid))
        );
        setSuppliers((supRes.items || []).map((s) => mapSupplierDto(s, sid)));
        const mappedWarehouseItems = (warehouseItemsRes || []).map((item) =>
          mapLegacyWarehouseItemDto(item, sid, resolveMediaUrl)
        );
        setWarehouseItems((prev) => [
          ...prev.filter((w) => w.storeId !== sid),
          ...mappedWarehouseItems,
        ]);
      } catch (err) {
        setWarehouseError(getReadableErrorMessage(err, 'Ombor ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        setWarehouseLoading(false);
      }
    },
    [selectedStoreId]
  );

  const refreshExpenses = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      try {
        const [catsRes, expRes, recRes] = await Promise.all([
          expensesApi.getCategories(sid),
          expensesApi.getExpenses(sid, { page: 1, limit: 100 }),
          expensesApi.getRecurringExpenses(sid),
        ]);
        const mappedCats = (catsRes.items || [])
          .map(mapExpenseCategoryDto)
          .sort((a, b) => Number(a.id) - Number(b.id));
        setExpenseCategories(mappedCats);
        setExpenses((expRes.items || []).map((e) => mapExpenseDtoToItem(e, sid)));
        setRecurringExpenses((recRes.items || []).map((r) => mapRecurringExpenseDto(r, sid, mappedCats)));
      } catch {
        // handled by screen
      }
    },
    [selectedStoreId]
  );

  const refreshStaff = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      setStaffLoading(true);
      setStaffError(null);
      try {
        const [staffResult, invResult, rolesResult] = await Promise.allSettled([
          staffApi.getStaffList(sid, { status: 'all', page: 1, limit: 100 }),
          staffApi.getStoreInvitations(sid),
          staffApi.getRoles(sid),
        ]);

        let mappedRoles: CustomRole[] = [];
        if (rolesResult.status === 'fulfilled') {
          mappedRoles = (rolesResult.value.roles || []).map(mapRoleDtoToCustomRole);
          setCustomRoles(mappedRoles);
          setBackendPermissionGroups(rolesResult.value.all_permissions || []);
        }

        let invitedFallback: StaffInvitation[] = [];
        if (staffResult.status === 'fulfilled') {
          const normalized = normalizeStaffListResponse(
            staffResult.value,
            sid,
            mappedRoles,
            resolveMediaUrl
          );
          setStaffMembers(normalized.members);
          setStaffSummary(normalized.summary);
          invitedFallback = normalized.invitedFallback;
          const nextStaffCount = normalized.summary.registeredCount || normalized.members.length;
          setStores((prev) => {
            const existing = prev.find((s) => s.id === sid);
            if (!existing || existing.staffCount === nextStaffCount) return prev;
            return prev.map((s) =>
              s.id === sid ? { ...s, staffCount: nextStaffCount } : s
            );
          });
        }

        if (invResult.status === 'fulfilled') {
          const mappedInvs = (invResult.value.items || []).map((inv) =>
            mapInvitationDtoToModel(inv, mappedRoles)
          );
          setStaffInvitations(mappedInvs.length > 0 ? mappedInvs : invitedFallback);
        } else if (invitedFallback.length > 0) {
          setStaffInvitations(invitedFallback);
        }

        if (
          staffResult.status === 'rejected' &&
          invResult.status === 'rejected' &&
          rolesResult.status === 'rejected'
        ) {
          setStaffError(
            getReadableErrorMessage(
              staffResult.reason,
              'Xodimlar ma’lumotlarini yuklab bo‘lmadi'
            )
          );
        }
      } catch (err) {
        setStaffError(getReadableErrorMessage(err, 'Xodimlar ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        setStaffLoading(false);
      }
    },
    [selectedStoreId]
  );

  const staffMembersRef = useRef<StaffMember[]>(staffMembers);
  staffMembersRef.current = staffMembers;

  const refreshPayroll = useCallback(
    async (monthKeyOverride?: string, storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      const month = monthKeyOverride ?? payrollMonth;
      if (!apiConfig.getAccessToken() || !sid || !month) return;
      setPayrollLoading(true);
      setPayrollError(null);
      try {
        const dto = await staffApi.getPayroll(sid, month);
        setPayrollDashboard(dto);
        setPayrollRecords(mapPayrollDashboardToRecords(dto, sid, staffMembersRef.current));
      } catch (err) {
        setPayrollError(getReadableErrorMessage(err, 'Maosh ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        setPayrollLoading(false);
      }
    },
    [selectedStoreId, payrollMonth]
  );

  const activeStoreSlug = stores.find((s) => s.id === selectedStoreId)?.slug || '';

  // Sync core active store summary and orders when selectedStoreId changes
  useEffect(() => {
    if (!isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) return;
    let cancelled = false;
    const sidNum = Number(selectedStoreId);
    if (Number.isFinite(sidNum) && sidNum > 0) {
      profileNotificationsApi
        .getDashboardSummary(sidNum)
        .then((sum) => {
          if (!cancelled) setDashboardSummary(sum);
        })
        .catch(() => {
          if (!cancelled) setDashboardSummary(null);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, selectedStoreId]);

  useEffect(() => {
    if (isAuthenticated) void refreshOrders();
  }, [isAuthenticated, refreshOrders]);

  // Buyurtmalarni jonli kuzatish: har o‘zgarishda ro‘yxat va ko‘rsatkichlar o‘zi yangilanadi
  const liveStoreIds = stores.map((s) => s.id).sort().join(',');
  const selectedStoreIdRef = useRef(selectedStoreId);
  selectedStoreIdRef.current = selectedStoreId;

  useEffect(() => {
    if (!isAuthenticated || !liveStoreIds) return;
    let connected = false;
    let debounce: number | undefined;

    const reload = () => {
      void refreshOrders({ silent: true });
      const storeId = Number(selectedStoreIdRef.current);
      if (!(storeId > 0)) return;
      profileNotificationsApi
        .getDashboardSummary(storeId)
        .then((summary) => {
          if (Number(selectedStoreIdRef.current) === storeId && apiConfig.getAccessToken()) {
            setDashboardSummary(summary);
          }
        })
        .catch(() => {});
    };
    // Bitta o‘zgarish bir nechta xabar yuborishi mumkin
    const reloadSoon = () => {
      window.clearTimeout(debounce);
      debounce = window.setTimeout(reload, 400);
    };

    const disconnect = connectOrdersRealtime({
      storeIds: liveStoreIds.split(','),
      onEvent: (event) => {
        if (event.kind === 'created') {
          const store = storesRef.current.find((s) => s.id === String(event.storeId));
          showToast(
            `Yangi buyurtma: ${event.orderNumber}${store ? ` · ${store.name}` : ''}`,
            'notifications_active'
          );
        }
        reloadSoon();
      },
      onConnectionChange: (next) => {
        // Ulanish yo‘q paytda o‘zgargan buyurtmalar ham ko‘rinsin
        if (next) reloadSoon();
        connected = next;
      },
    });
    const poll = window.setInterval(() => {
      if (!connected && !document.hidden) reload();
    }, 30_000);
    const onVisible = () => {
      if (!document.hidden) reloadSoon();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      disconnect();
      window.clearTimeout(debounce);
      window.clearInterval(poll);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [isAuthenticated, liveStoreIds, refreshOrders, showToast]);

  // Fetch store products once store metadata (including slug) is available
  useEffect(() => {
    if (!isAuthenticated || !selectedStoreId || !activeStoreSlug || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshProducts(selectedStoreId);
  }, [isAuthenticated, selectedStoreId, activeStoreSlug, refreshProducts]);

  const login: AppContextValue['login'] = async (phone, password, mode = 'seller') => {
    try {
      const res =
        mode === 'worker'
          ? await authApi.workerLogin({
              phone_number: phone,
              password,
              preferred_language: language,
            })
          : await authApi.sellerLogin({
              phone_number: phone,
              password,
              preferred_language: language,
            });
      lastBootstrappedTokenRef.current = apiConfig.getAccessToken();
      setIsAuthenticated(true);
      setUserRole(res.role);
      setAuthUser(res.user);
      setScreen('dashboard');
      setHistory(['dashboard']);
      showToast(`Xush kelibsiz${res.user?.full_name ? `, ${res.user.full_name.split(' ')[0]}` : ''}!`, 'verified_user');
      await refreshAllBootstrap();
      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: getReadableErrorMessage(err, 'Telefon raqami yoki parol noto‘g‘ri'),
      };
    }
  };

  const completeOtpLogin: AppContextValue['completeOtpLogin'] = async (tokenRes) => {
    lastBootstrappedTokenRef.current = apiConfig.getAccessToken();
    setIsAuthenticated(true);
    setUserRole(tokenRes.role);
    setAuthUser(tokenRes.user);
    setScreen('dashboard');
    setHistory(['dashboard']);
    showToast('Muvaffaqiyatli kirdingiz!', 'verified_user');
    await refreshAllBootstrap();
  };

  const navigate: AppContextValue['navigate'] = (next, options) => {
    if (options?.storeId) setSelectedStoreId(options.storeId);
    if (options?.productId !== undefined) setSelectedProductId(options.productId);
    if (options?.orderId !== undefined) setSelectedOrderId(options.orderId);
    if (options?.warehouseItemId !== undefined) setSelectedWarehouseItemId(options.warehouseItemId);
    if (options?.settlementId !== undefined) setSelectedSettlementId(options.settlementId);
    if (options?.smsId !== undefined) setSelectedSmsId(options.smsId);
    if (options?.staffId !== undefined) setSelectedStaffId(options.staffId);
    if (options?.payrollId !== undefined) setSelectedPayrollId(options.payrollId);
    if (options?.customRoleId !== undefined) setSelectedCustomRoleId(options.customRoleId);
    if (options?.invitationId !== undefined) setSelectedInvitationId(options.invitationId);
    if (options?.expenseId !== undefined) setSelectedExpenseId(options.expenseId);
    if (options?.debtorId !== undefined) setSelectedDebtorId(options.debtorId);
    if (options?.debtDocId !== undefined) setSelectedDebtDocId(options.debtDocId);
    if (options?.repaymentReceiptId !== undefined)
      setSelectedRepaymentReceiptId(options.repaymentReceiptId);
    if (options?.posTransactionId !== undefined)
      setSelectedPosTransactionId(options.posTransactionId);
    if (options?.smsRecipientFilter !== undefined)
      setSmsRecipientFilter(options.smsRecipientFilter);
    setHistory((prev) => (prev[prev.length - 1] === next ? prev : [...prev, next]));
    setScreen(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goBack = () => {
    setHistory((prev) => {
      if (prev.length <= 1) {
        setScreen('dashboard');
        return ['dashboard'];
      }
      const nextHist = prev.slice(0, -1);
      setScreen(nextHist[nextHist.length - 1]);
      return nextHist;
    });
  };

  const selectStore = (storeId: string) => {
    setSelectedStoreId(storeId);
  };

  const updateOwnerProfile: AppContextValue['updateOwnerProfile'] = async (updates) => {
    try {
      const nameParts = (updates.fullName || ownerProfile.fullName || '').trim().split(/\s+/);
      const updatedDto = await profileNotificationsApi.updateProfile({
        first_name: nameParts[0] || undefined,
        last_name: nameParts.slice(1).join(' ') || undefined,
        email: updates.email ?? (ownerProfile.email || undefined),
      });
      setSellerProfile(updatedDto);
      setOwnerProfile(mapProfileDtoToOwnerProfile(updatedDto));
      showToast('Profil ma’lumotlari saqlandi', 'verified_user');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Profilni saqlab bo‘lmadi'), 'error');
      throw err;
    }
  };

  const addOwnerDocument: AppContextValue['addOwnerDocument'] = () => {
    showToast('Hujjatlar boshqaruvi OlibKel operatori orqali amalga oshiriladi', 'info');
  };

  const toggleStorePause = async (storeId: string) => {
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    const nextOpen = !store.isOpen;
    try {
      const res = await storesApi.updateStoreStatus(storeId, nextOpen);
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId
            ? {
                ...s,
                isOpen: res.is_open,
                isPaused: !res.is_open,
                manualIsOpen: res.manual_is_open,
              }
            : s
        )
      );
      showToast(
        res.is_open ? `${store.name} ochildi` : `${store.name} vaqtinchalik yopildi`,
        res.is_open ? 'play_circle' : 'pause_circle'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Do‘kon holatini o‘zgartirib bo‘lmadi'), 'error');
    }
  };

  const updateStoreLocation: AppContextValue['updateStoreLocation'] = async (storeId, latitude, longitude) => {
    try {
      const slug = await resolveStoreSlug(storeId);
      await storesApi.updateStoreLocation(slug, latitude, longitude);
      setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, latitude, longitude } : s)));
      showToast('Do‘kon joylashuvi saqlandi', 'location_on');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Joylashuvni saqlab bo‘lmadi'), 'error');
    }
  };

  const updateStoreInfo: AppContextValue['updateStoreInfo'] = async (storeId, fields, category) => {
    try {
      await storesApi.updateStore(await resolveStoreSlug(storeId), fields);
      const { venueTypeIds: _venueTypeIds, ...texts } = fields;
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId ? { ...s, ...texts, category: category || s.category } : s
        )
      );
      showToast('Do‘kon ma’lumotlari saqlandi', 'check_circle');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Do‘kon ma’lumotlarini saqlab bo‘lmadi'), 'error');
      return false;
    }
  };

  const saveStoreWorkingHours: AppContextValue['saveStoreWorkingHours'] = async (
    storeId,
    is247,
    workingHours
  ) => {
    const normalizedSchedule = is247
      ? workingHours.map((d) => ({ ...d, isOpen: true, openTime: '00:00', closeTime: '00:00' }))
      : workingHours;
    try {
      const savedRows = await storesApi.updateWorkingHours(
        storeId,
        mapWorkingHoursToServer(normalizedSchedule)
      );
      const mapped = Array.isArray(savedRows) && savedRows.length > 0
        ? mapWorkingHoursFromServer(savedRows)
        : normalizedSchedule;
      const summaryLabel = is247 ? '24/7' : formatWorkingHoursSummary(mapped);
      setStores((prev) =>
        prev.map((s) =>
          s.id === storeId
            ? {
                ...s,
                is247,
                hoursLabel: summaryLabel,
                workingHours: mapped,
              }
            : s
        )
      );
      showToast('Ish vaqtlari muvaffaqiyatli saqlandi', 'schedule');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ish vaqtlarini saqlab bo‘lmadi'), 'error');
      throw err;
    }
  };

  const applyStoreGallery: AppContextValue['applyStoreGallery'] = (storeId, gallery) => {
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId ? { ...s, gallery, coverImage: gallery[0]?.url || s.logoImage } : s
      )
    );
  };

  const applyStoreLogo: AppContextValue['applyStoreLogo'] = (storeId, logoImage) => {
    setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, logoImage } : s)));
  };

  const openQuickStock = (productId: string) => setQuickStockProductId(productId);
  const closeQuickStock = () => setQuickStockProductId(null);

  const toggleProductInStock = async (
    productId: string,
    inStock: boolean,
    notes?: string
  ): Promise<boolean> => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return false;
    try {
      const res = await productsApi.toggleProductStock(Number(productId), inStock, notes);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                inStock,
                isAvailable: inStock && (!p.hasIngredients || p.stock > 0),
              }
            : p
        )
      );
      showToast(
        res?.message ||
          (inStock
            ? `${prod.name.uz} sotuvda mavjud deb belgilandi`
            : `${prod.name.uz} stop-listga olindi`),
        inStock ? 'check_circle' : 'block'
      );
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Stop-list holatini o‘zgartirib bo‘lmadi'), 'error');
      return false;
    }
  };

  const updateProductStock = async (productId: string, newStock: number, newThreshold?: number) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod || !selectedStoreId) return;
    try {
      const numId = Number(productId);
      await warehouseApi.updateProduct(selectedStoreId, numId, {
        stock_qty: newStock,
        ...(newThreshold !== undefined ? { min_stock_alert: newThreshold } : {}),
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? {
                ...p,
                stock: newStock,
                inStock: newStock > 0,
                isAvailable: newStock > 0,
                isStockTracked: true,
                threshold: newThreshold ?? p.threshold,
              }
            : p
        )
      );
      setQuickStockProductId(null);
      showToast(`Qoldiq yangilandi: ${newStock} ${prod.unit}`, 'check');
      void refreshWarehouse(selectedStoreId);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Qoldiqni yangilab bo‘lmadi'), 'error');
    }
  };

  const toggleProductActive = async (productId: string) => {
    const prod = products.find((p) => p.id === productId);
    if (!prod) return;
    const nextActive = !prod.isActive;
    try {
      await productsApi.toggleProductStatus(Number(productId), nextActive);
      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, isActive: nextActive } : p))
      );
      showToast(
        nextActive ? 'Mahsulot faollashtirildi' : 'Mahsulot katalogdan yashirildi',
        nextActive ? 'check_circle' : 'pause_circle'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Holatni o‘zgartirib bo‘lmadi'), 'error');
    }
  };

  const addProduct: AppContextValue['addProduct'] = async (formData) => {
    const createdDto = await productsApi.createProduct(formData);
    const mapped = mapProductDto(createdDto, selectedStoreId);
    setProducts((prev) => [mapped, ...prev]);
    showToast(
      mapped.moderationStatus === 'pending'
        ? 'Mahsulot yaratildi va moderatsiyaga yuborildi'
        : 'Yangi mahsulot qo‘shildi',
      'check_circle'
    );
    return mapped;
  };

  const updateProduct: AppContextValue['updateProduct'] = async (productId, formData) => {
    const updatedDto = await productsApi.updateProduct(Number(productId), formData);
    const mapped = mapProductDto(updatedDto, selectedStoreId);
    setProducts((prev) => prev.map((p) => (p.id === productId ? mapped : p)));
    showToast(
      mapped.moderationStatus === 'pending'
        ? 'O‘zgarishlar saqlandi va qayta moderatsiyaga yuborildi'
        : 'Mahsulot yangilandi',
      'save'
    );
    return mapped;
  };

  const archiveProduct = async (productId: string) => {
    try {
      const res = await productsApi.deleteProduct(Number(productId));
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      const archived = Boolean(res && typeof res === 'object' && res.archived);
      showToast(
        archived
          ? 'Tarixiy buyurtmalari borligi uchun mahsulot arxivlandi'
          : 'Mahsulot butunlay o‘chirildi',
        archived ? 'archive' : 'delete'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Mahsulotni o‘chirib bo‘lmadi'), 'error');
    }
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const updateOrderStatus = async (
    orderId: string,
    status: OrderStatus,
    cancelReason?: string
  ) => {
    try {
      await ordersApi.updateOrderStatus(
        Number(orderId),
        mapOrderStatusToServer(status),
        cancelReason
      );
      await refreshOrders();
      showToast('Buyurtma holati yangilandi', status === 'cancelled' ? 'cancel' : 'done_all');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Buyurtma holatini yangilab bo‘lmadi'), 'error');
      throw err;
    }
  };

  const createManualDebt: AppContextValue['createManualDebt'] = async (payload) => {
    try {
      let debtorIdNum = payload.debtorId ? Number(payload.debtorId) : 0;
      if (!debtorIdNum) {
        const debtorBody = buildCreateDebtorPayload({
          fullName: payload.customerName,
          phone: payload.customerPhone,
          address: payload.customerAddress,
          note: payload.note,
          creditLimit: payload.creditLimit,
        });
        const createdDebtor = await debtsApi.createDebtor(payload.storeId, debtorBody);
        debtorIdNum = createdDebtor.id;
      }

      const debtBody = buildCreateDebtPayload({
        debtorId: debtorIdNum,
        amount: payload.amount,
        dueDate: payload.dueIsoDate || null,
        note: payload.note?.trim() || payload.reason || null,
        source: 'manual',
        sendSmsNotification: Boolean(payload.sendSms),
      });
      const docDto = await debtsApi.createDebt(payload.storeId, debtBody);

      await refreshDebtors(payload.storeId);
      const debtorRec: NasiyaRecord = {
        id: String(debtorIdNum),
        storeId: payload.storeId,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        totalDebt: payload.amount,
        paidAmount: 0,
        dueDate: payload.dueDateLabel,
        dueIsoDate: payload.dueIsoDate,
        status: 'active',
        itemsNote: payload.note || '',
        createdAtLabel: payload.issueDateLabel,
        payments: [],
      };
      const mappedDoc: DebtDocument = {
        id: String(docDto.id),
        docNumber: docDto.receipt_number || `#QZ-${docDto.id}`,
        storeId: payload.storeId,
        debtorId: String(debtorIdNum),
        title: docDto.note || 'Nasiya',
        reason: 'Qo‘lda kiritilgan qarz',
        totalAmount: Number(docDto.original_amount ?? payload.amount),
        paidAmount: Number(docDto.paid_amount ?? 0),
        issueDateLabel: formatDateShort(docDto.created_at),
        dueDateLabel: docDto.due_date ? formatDateShort(docDto.due_date) : payload.dueDateLabel,
        dueIsoDate: docDto.due_date || undefined,
        status: docDto.status === 'overdue' ? 'overdue' : 'active',
        note: docDto.note || undefined,
        payments: [],
      };

      showToast(`${mappedDoc.docNumber} muvaffaqiyatli yaratildi`, 'credit_score');
      return { debtor: debtorRec, document: mappedDoc };
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Qarz yaratishda xatolik'), 'error');
      return null;
    }
  };

  const recordFifoRepayment: AppContextValue['recordFifoRepayment'] = async (payload) => {
    const debtor = nasiyaRecords.find((r) => r.id === payload.debtorId);
    if (payload.amount <= 0 || !selectedStoreId) return null;

    const methodMap: Record<NasiyaPayment['method'], BackendDebtPaymentMethod> = {
      Naqd: 'cash',
      Karta: 'card',
      'Click/Payme': 'click',
      Payme: 'payme',
      'Bank o‘tkazma': 'bank_transfer',
    };

    try {
      const debtId =
        payload.mode === 'manual' && payload.selectedDocIds?.[0]
          ? Number(payload.selectedDocIds[0])
          : null;
      const body = buildDebtPaymentPayload({
        debtId,
        amount: payload.amount,
        paymentMethod: methodMap[payload.method] || 'cash',
        note: payload.note?.trim() || null,
        sendSmsReceipt: Boolean(payload.sendSms),
      });
      const res = await debtsApi.recordPayment(selectedStoreId, Number(payload.debtorId), body);

      const prevDebt =
        payload.previousDebt ??
        (debtor ? Math.max(0, debtor.totalDebt - debtor.paidAmount) : res.paid_amount + res.remaining_total_debt);
      const receipt: DebtRepaymentReceipt = {
        id: String(res.payment_id),
        receiptNumber: res.receipt_number || `#TR-${res.payment_id}`,
        storeId: selectedStoreId,
        debtorId: payload.debtorId,
        customerName: payload.debtorName || debtor?.customerName || 'Mijoz',
        customerPhone: payload.debtorPhone || debtor?.customerPhone || '—',
        amountPaid: res.paid_amount,
        method: payload.method,
        cashierName: ownerProfile.shortName || 'Kassir',
        dateLabel: formatDateTime(res.paid_at),
        overdueClosedAmount: 0,
        currentClosedAmount: res.paid_amount,
        previousDebt: prevDebt,
        remainingDebt: res.remaining_total_debt,
        allocatedDocs: (res.allocations || []).map((a) => ({
          docNumber: `#${a.debt_id}`,
          appliedAmount: a.amount,
        })),
        smsSent: Boolean(payload.sendSms),
        note: payload.note,
      };
      dispatchNasiyaPos({ type: 'ADD_REPAYMENT_RECEIPT', payload: receipt });
      setSelectedRepaymentReceiptId(receipt.id);
      await refreshDebtors(selectedStoreId);
      showToast(`To‘lov qabul qilindi: ${formatSum(res.paid_amount)} so‘m`, 'payments');
      return receipt;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'To‘lovni qayd etib bo‘lmadi'), 'error');
      return null;
    }
  };

  const openPosShift: AppContextValue['openPosShift'] = async (storeId, openingCash) => {
    try {
      const opened = await posApi.openShift(storeId, Math.max(0, Number(openingCash) || 0));
      setLastClosedShift(null);
      setPosCurrentShift(opened);
      await refreshPosState(storeId);
      showToast(`Smena #${opened.id} ochildi`, 'lock_open');
      return opened;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Smena ochishda xatolik'), 'error');
      return null;
    }
  };

  const togglePosShift = async (storeId: string, openingCash = 0) => {
    try {
      const current = posCurrentShift;
      if (current?.is_open) {
        const closed = await posApi.closeShift(
          storeId,
          current.id,
          buildCloseShiftPayload({
            actualCash: current.expected_cash,
            note: 'Kassa yopildi',
          })
        );
        setLastClosedShift(closed);
        showToast('Kassa smenasi yopildi', 'lock');
        await refreshPosState(storeId);
      } else {
        await openPosShift(storeId, openingCash);
      }
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Smena amalida xatolik'), 'error');
    }
  };

  const addPosCartItem: AppContextValue['addPosCartItem'] = (
    productId,
    qty = 1,
    productOverride
  ) => {
    const catProd = posCatalog.find((p) => String(p.id) === String(productId));
    const storeProd = products.find((p) => p.id === String(productId));
    const name = productOverride?.name || catProd?.name || storeProd?.name.uz;
    const price =
      productOverride?.price ??
      (catProd
        ? Number(catProd.price)
        : storeProd
        ? Math.round(storeProd.price * (1 - storeProd.discountPercent / 100))
        : 0);
    const sku = productOverride?.sku || catProd?.sku || storeProd?.sku || undefined;
    const availStock =
      productOverride?.stock ?? catProd?.stock_qty ?? storeProd?.stock ?? null;

    if (!name) return false;
    if (availStock !== null && availStock <= 0) {
      showToast('Ushbu mahsulot omborda tugagan', 'warning');
      return false;
    }

    const existing = posCart.find((item) => item.productId === String(productId));
    const nextQty = (existing?.qty ?? 0) + qty;
    if (availStock !== null && nextQty > availStock) {
      showToast(`Omborda faqat ${availStock} dona mavjud`, 'inventory_2');
      return false;
    }

    setPosCart((prev) => {
      const found = prev.find((item) => item.productId === String(productId));
      if (found) {
        return prev.map((item) =>
          item.productId === String(productId) ? { ...item, qty: item.qty + qty } : item
        );
      }
      return [...prev, { productId: String(productId), name, qty, unitPrice: price, sku }];
    });
    return true;
  };

  const updatePosCartQty: AppContextValue['updatePosCartQty'] = (productId, delta) => {
    setPosCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const removePosCartItem: AppContextValue['removePosCartItem'] = (productId) => {
    setPosCart((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearPosCart: AppContextValue['clearPosCart'] = () => {
    setPosCart([]);
    setPosDiscount(0);
    setPosOrderNote('');
  };

  const updatePosCheckoutDraft: AppContextValue['updatePosCheckoutDraft'] = (updates) => {
    setPosCheckoutDraft((prev) => ({ ...prev, ...updates }));
  };

  const completePosCheckoutSale: AppContextValue['completePosCheckoutSale'] = async (params) => {
    if (posCart.length === 0 || !selectedStoreId) return null;
    if (!posCurrentShift?.is_open) {
      showToast('Avval kassa smenasini oching', 'warning');
      return null;
    }

    const subtotal = posCart.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
    const effectiveDiscount = Math.min(subtotal, Math.max(0, posDiscount));
    const finalTotal = Math.max(0, subtotal - effectiveDiscount);

    let mode: 'cash' | 'card' | 'mix' | 'debt' = 'cash';
    let cashReceived = params?.cashReceived;
    let cashAmount = params?.cashAmount;
    let cardAmount = params?.cardAmount;
    let debtorIdNum: number | null = null;

    if (posCheckoutDraft.paymentChannel === 'cash') {
      mode = 'cash';
      cashReceived = params?.cashReceived ?? finalTotal;
    } else if (
      posCheckoutDraft.paymentChannel === 'card' ||
      posCheckoutDraft.paymentChannel === 'online'
    ) {
      mode = 'card';
    } else if (posCheckoutDraft.paymentChannel === 'mix') {
      mode = 'mix';
      cashAmount = params?.cashAmount ?? posCheckoutDraft.mixCashAmount;
      cardAmount = params?.cardAmount ?? posCheckoutDraft.mixCardAmount;
      if ((cashAmount || 0) + (cardAmount || 0) < finalTotal) {
        if (posCheckoutDraft.newDebtor) {
          try {
            const createdDebtor = await debtsApi.createDebtor(
              selectedStoreId,
              buildCreateDebtorPayload(posCheckoutDraft.newDebtor)
            );
            debtorIdNum = createdDebtor.id;
          } catch (err) {
            showToast(getReadableErrorMessage(err, 'Qarzdor yaratishda xatolik'), 'error');
            return null;
          }
        } else if (posCheckoutDraft.debtorId) {
          debtorIdNum = Number(posCheckoutDraft.debtorId);
        }
      }
    } else if (posCheckoutDraft.paymentChannel === 'nasiya') {
      if (posCheckoutDraft.newDebtor) {
        try {
          const createdDebtor = await debtsApi.createDebtor(
            selectedStoreId,
            buildCreateDebtorPayload(posCheckoutDraft.newDebtor)
          );
          debtorIdNum = createdDebtor.id;
        } catch (err) {
          showToast(getReadableErrorMessage(err, 'Qarzdor yaratishda xatolik'), 'error');
          return null;
        }
      } else if (posCheckoutDraft.debtorId) {
        debtorIdNum = Number(posCheckoutDraft.debtorId);
      }

      if (!debtorIdNum) {
        showToast('Nasiya uchun qarzdor tanlang', 'warning');
        return null;
      }

      const initialPaid = Math.min(finalTotal, Math.max(0, posCheckoutDraft.initialPaid));
      if (initialPaid > 0) {
        mode = 'mix';
        if (posCheckoutDraft.initialPayMethod === 'Karta') {
          cashAmount = 0;
          cardAmount = initialPaid;
        } else {
          cashAmount = initialPaid;
          cardAmount = 0;
        }
      } else {
        mode = 'debt';
      }
    }

    const offlineId = `pos-${selectedStoreId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const soldAt = new Date().toISOString();
    let salePayload: PosSaleRequestDto;
    try {
      salePayload = buildPosCheckoutPayload({
        offlineId,
        shiftId: posCurrentShift.id,
        items: posCart.map((i) => ({
          productId: i.productId,
          quantity: i.qty,
          unitPrice: i.unitPrice,
          discountAmount: i.discountAmount,
        })),
        discountTotal: effectiveDiscount,
        mode,
        cashReceived,
        cashAmount,
        cardAmount,
        debtorId: debtorIdNum,
        soldAt,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'To‘lov ma’lumotlari noto‘g‘ri', 'warning');
      return null;
    }

    try {
      const created = await posApi.createSale(selectedStoreId, salePayload);
      const pmLabel: PosTransaction['paymentMethod'] =
        posCheckoutDraft.paymentChannel === 'nasiya'
          ? 'Nasiya'
          : posCheckoutDraft.paymentChannel === 'mix'
          ? 'Aralash'
          : posCheckoutDraft.paymentChannel === 'card'
          ? 'Uzcard / Humo'
          : posCheckoutDraft.paymentChannel === 'online'
          ? 'Click / Payme'
          : 'Naqd';

      const debtPortion = Math.max(0, finalTotal - salePayload.paid_amount);
      const tx: PosTransaction = {
        id: String(created.id),
        receiptNumber: created.receipt_number,
        storeId: selectedStoreId,
        cashierName: posCurrentShift.cashier_name || ownerProfile.shortName || 'Kassir',
        customerName:
          debtorIdNum || posCheckoutDraft.newDebtor
            ? posCheckoutDraft.newDebtor?.fullName ||
              nasiyaRecords.find((r) => r.id === String(debtorIdNum))?.customerName ||
              'Mijoz'
            : 'Zal mijozi',
        debtorId: debtorIdNum,
        linkedNasiyaId: debtorIdNum ? String(debtorIdNum) : undefined,
        paymentMethod: pmLabel,
        rawPaymentMethod: salePayload.payment_method,
        subtotalAmount: subtotal,
        discountAmount: effectiveDiscount,
        totalAmount: created.total_amount,
        cashReceived: salePayload.paid_amount,
        changeGiven: created.change_amount,
        cashAmount: salePayload.cash_amount ?? 0,
        cardAmount: salePayload.card_amount ?? 0,
        debtAmount: debtPortion,
        shiftId: posCurrentShift.id,
        offlineId,
        terminalCardMask: params?.terminalCardMask,
        terminalRrn: params?.terminalRrn,
        initialPaidAmount:
          posCheckoutDraft.paymentChannel === 'nasiya' ? salePayload.paid_amount : undefined,
        nasiyaRemainingAmount:
          posCheckoutDraft.paymentChannel === 'nasiya' ? debtPortion : undefined,
        nasiyaDueDateLabel:
          posCheckoutDraft.paymentChannel === 'nasiya' ? posCheckoutDraft.dueDateLabel : undefined,
        timeLabel: formatDateTime(created.sold_at),
        status: 'completed',
        itemsCount: posCart.length,
        items: [...posCart],
      };

      dispatchNasiyaPos({
        type: 'SET_POS_TRANSACTIONS',
        payload: [tx, ...posTransactions],
      });
      setSelectedPosTransactionId(tx.id);
      setPosCart([]);
      setPosDiscount(0);
      setPosOrderNote('');
      setPosCheckoutDraft((prev) => ({
        ...prev,
        mixCashAmount: 0,
        mixCardAmount: 0,
        initialPaid: 0,
        newDebtor: null,
        debtNote: '',
      }));
      void refreshPosState(selectedStoreId);
      if (debtorIdNum) {
        void refreshDebtors(selectedStoreId);
      }
      showToast(`Chek ${tx.receiptNumber} yakunlandi`, 'receipt_long');
      return tx;
    } catch (err: unknown) {
      const status = (err as { status?: number })?.status;
      if (status === 0) {
        const entry: PosOutboxEntry = {
          offline_id: offlineId,
          store_id: Number(selectedStoreId),
          payload: salePayload,
          created_at: soldAt,
          last_error: getReadableErrorMessage(err),
        };
        const nextOutbox = [...loadPosOutbox(selectedStoreId), entry];
        savePosOutbox(selectedStoreId, nextOutbox);
        setPosOutbox(nextOutbox);
        setPosCart([]);
        setPosDiscount(0);
        setPosOrderNote('');
        showToast('Internet uzildi. Savdo sinxronlash navbatiga saqlandi.', 'cloud_queue');
        return null;
      }
      showToast(getReadableErrorMessage(err, 'Sotuvni saqlab bo‘lmadi'), 'error');
      return null;
    }
  };

  const closePosShiftWithZReport: AppContextValue['closePosShiftWithZReport'] = async (payload) => {
    if (!posCurrentShift?.is_open) return null;
    try {
      const body = buildCloseShiftPayload({
        actualCash: payload.actualCash,
        note: payload.note,
      });
      const closed = await posApi.closeShift(payload.storeId, posCurrentShift.id, body);
      setLastClosedShift(closed);
      const report: ZReportRecord = {
        id: String(closed.id),
        reportNumber: `#Z-${closed.id}`,
        storeId: payload.storeId,
        shiftNumber: closed.id,
        closedBy: closed.cashier_name || ownerProfile.shortName || 'Kassir',
        closedAtLabel: formatDateTime(closed.closed_at || new Date().toISOString()),
        expectedCash: closed.expected_cash,
        countedCash: closed.actual_cash ?? payload.actualCash,
        discrepancy: closed.difference ?? payload.actualCash - closed.expected_cash,
        totalRevenue: (closed.cash_revenue ?? 0) + (closed.card_revenue ?? 0),
        cashRevenue: closed.cash_revenue ?? 0,
        cardRevenue: closed.card_revenue ?? 0,
        onlineRevenue: 0,
        nasiyaRevenue: 0,
        refundTotal: (closed.cash_refunds ?? 0) + (closed.card_refunds ?? 0),
        receiptCount: closed.sales_count ?? 0,
      };
      dispatchNasiyaPos({ type: 'ADD_Z_REPORT', payload: report });
      await refreshPosState(payload.storeId);
      showToast(`Z-Hisobot ${report.reportNumber} yopildi`, 'assignment_turned_in');
      return report;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Smenani yopishda xatolik'), 'error');
      return null;
    }
  };

  const refundPosTransaction: AppContextValue['refundPosTransaction'] = async (payload) => {
    if (!selectedStoreId) return null;
    try {
      const res = await posApi.refundSale(selectedStoreId, Number(payload.transactionId), {
        reason: payload.reason,
        refund_method: payload.refundMethod,
        items: payload.items,
      });
      await refreshPosState(selectedStoreId);
      showToast('Qaytarish (Vozvrat) muvaffaqiyatli amalga oshirildi', 'undo');
      return res;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Vozvrat amalida xatolik'), 'error');
      return null;
    }
  };

  const addExpense: AppContextValue['addExpense'] = async (expense) => {
    const sid = expense.storeId || selectedStoreId;
    if (!sid) return null;
    try {
      const catId = Number(expense.categoryId || expenseCategories[0]?.id || 0);
      const paymentMethod = mapExpensePaymentMethodToServer(expense.paymentMethod);
      const expenseDate = expense.expenseDateIso || getTashkentTodayIso();

      let createdExpense: ExpenseItem | null = null;
      let createdRecurring: RecurringExpense | null = null;

      if (!expense.createTemplateOnly) {
        const created = await expensesApi.createExpense(sid, {
          title: expense.title,
          amount: expense.amount,
          category_id: catId,
          payment_method: paymentMethod,
          expense_date: expenseDate,
          note: expense.note ? expense.note.trim() : null,
          receipt_url: expense.receiptUrl ? expense.receiptUrl.trim() : null,
          is_recurring: Boolean(expense.isRecurring),
        });
        createdExpense = mapExpenseDtoToItem(created, sid);
      }

      if (expense.isRecurring || expense.createTemplateOnly) {
        const recDto = await expensesApi.createRecurringExpense(sid, {
          title: expense.title,
          amount: expense.amount,
          category_id: catId,
          payment_method: paymentMethod,
          frequency: expense.recurringCycle || 'monthly',
          next_due_date: expense.recurringNextDueDate || expenseDate,
          end_date: expense.recurringEndDate || null,
          auto_create: expense.recurringAutoCreate ?? true,
          note: expense.note ? expense.note.trim() : null,
        });
        createdRecurring = mapRecurringExpenseDto(recDto, sid, expenseCategories);
      }

      await refreshExpenses(sid);
      showToast(
        expense.createTemplateOnly
          ? 'Doimiy xarajat shabloni yaratildi'
          : expense.isRecurring
          ? 'Xarajat va takroriy shablon saqlandi'
          : 'Xarajat saqlandi',
        'payments'
      );
      return { expense: createdExpense, recurring: createdRecurring };
    } catch (err) {
      await refreshExpenses(sid);
      showToast(getReadableErrorMessage(err, 'Xarajatni saqlab bo‘lmadi'), 'error');
      return null;
    }
  };

  const deleteExpense: AppContextValue['deleteExpense'] = async (expenseId) => {
    if (!selectedStoreId) return false;
    try {
      await expensesApi.deleteExpense(selectedStoreId, Number(expenseId));
      setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
      showToast('Xarajat o‘chirildi', 'delete');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xarajatni o‘chirib bo‘lmadi'), 'error');
      return false;
    }
  };

  const updateExpenseItem: AppContextValue['updateExpenseItem'] = async (expenseId, updates) => {
    if (!selectedStoreId) return null;
    const body: Parameters<typeof expensesApi.updateExpense>[2] = {};
    if (updates.title !== undefined) body.title = updates.title;
    if (updates.amount !== undefined) body.amount = updates.amount;
    if (updates.categoryId !== undefined) body.category_id = Number(updates.categoryId);
    if (updates.paymentMethod !== undefined && updates.paymentMethod !== null) {
      body.payment_method = mapExpensePaymentMethodToServer(updates.paymentMethod);
    }
    if (updates.expenseDateIso !== undefined) body.expense_date = updates.expenseDateIso;
    if (updates.note !== undefined) body.note = updates.note ? updates.note.trim() : null;
    if (updates.receiptUrl !== undefined) {
      body.receipt_url = updates.receiptUrl ? updates.receiptUrl.trim() : null;
    }
    if (Object.keys(body).length === 0) {
      showToast('Kamida bitta maydonni o‘zgartiring', 'info');
      return null;
    }
    try {
      const updated = await expensesApi.updateExpense(selectedStoreId, Number(expenseId), body);
      const mapped = mapExpenseDtoToItem(updated, selectedStoreId);
      setExpenses((prev) => prev.map((e) => (e.id === expenseId ? mapped : e)));
      showToast('Xarajat yangilandi', 'task_alt');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xarajatni yangilab bo‘lmadi'), 'error');
      return null;
    }
  };

  const addExpenseCategory: AppContextValue['addExpenseCategory'] = async (cat) => {
    if (!selectedStoreId) return null;
    try {
      const resolvedColor = isValidHexColor(cat.colorHex || '')
        ? cat.colorHex
        : TONE_STYLES[cat.tone]?.hex || '#64748B';
      const created = await expensesApi.createCategory(selectedStoreId, {
        name: cat.name,
        icon: cat.icon || 'receipt_long',
        color: resolvedColor,
      });
      const mapped = mapExpenseCategoryDto(created);
      setExpenseCategories((prev) => [...prev, mapped]);
      showToast(`"${mapped.name}" kategoriyasi qo‘shildi`, 'category');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Kategoriya yaratib bo‘lmadi'), 'error');
      return null;
    }
  };

  const updateExpenseCategory: AppContextValue['updateExpenseCategory'] = async (categoryId, updates) => {
    if (!selectedStoreId) return;
    try {
      const body: Partial<{ name: string; icon: string; color: string }> = {};
      if (updates.name !== undefined) body.name = updates.name;
      if (updates.icon !== undefined) body.icon = updates.icon;
      if (updates.colorHex && isValidHexColor(updates.colorHex)) {
        body.color = updates.colorHex;
      } else if (updates.tone) {
        body.color = TONE_STYLES[updates.tone].hex;
      }
      const updated = await expensesApi.updateCategory(selectedStoreId, Number(categoryId), body);
      setExpenseCategories((prev) =>
        prev.map((c) => (c.id === categoryId ? mapExpenseCategoryDto(updated) : c))
      );
      showToast('Kategoriya yangilandi', 'task_alt');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Kategoriyani yangilab bo‘lmadi'), 'error');
    }
  };

  const deleteExpenseCategory: AppContextValue['deleteExpenseCategory'] = async (categoryId) => {
    if (!selectedStoreId) return false;
    try {
      await expensesApi.deleteCategory(selectedStoreId, Number(categoryId));
      setExpenseCategories((prev) => prev.filter((c) => c.id !== categoryId));
      showToast('Kategoriya o‘chirildi', 'delete');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Kategoriyani o‘chirib bo‘lmadi'), 'error');
      return false;
    }
  };

  const toggleRecurringExpenseActive: AppContextValue['toggleRecurringExpenseActive'] = async (
    recurringId
  ) => {
    if (!selectedStoreId) return;
    const item = recurringExpenses.find((r) => r.id === recurringId);
    if (!item) return;
    try {
      const updated = await expensesApi.toggleRecurringExpense(
        selectedStoreId,
        Number(recurringId),
        !item.isActive
      );
      setRecurringExpenses((prev) =>
        prev.map((r) =>
          r.id === recurringId ? mapRecurringExpenseDto(updated, selectedStoreId, expenseCategories) : r
        )
      );
      showToast(updated.is_active ? 'Shablon faollashtirildi' : 'Shablon to‘xtatildi', 'event_repeat');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Holatni o‘zgartirib bo‘lmadi'), 'error');
    }
  };

  const updateRecurringExpense: AppContextValue['updateRecurringExpense'] = async (
    recurringId,
    updates
  ) => {
    if (!selectedStoreId) return false;
    const body: Parameters<typeof expensesApi.updateRecurringExpense>[2] = {};
    if (updates.title !== undefined) body.title = updates.title;
    if (updates.amount !== undefined) body.amount = updates.amount;
    if (updates.categoryId !== undefined) body.category_id = Number(updates.categoryId);
    if (updates.paymentMethod !== undefined) {
      body.payment_method = mapExpensePaymentMethodToServer(updates.paymentMethod);
    }
    if (updates.cycle !== undefined) body.frequency = updates.cycle;
    if (updates.nextDueDateIso !== undefined) body.next_due_date = updates.nextDueDateIso;
    if (updates.clearEndDate) {
      body.clear_end_date = true;
    } else if (updates.endDateIso !== undefined) {
      body.end_date = updates.endDateIso;
    }
    if (updates.autoCreate !== undefined) body.auto_create = updates.autoCreate;
    if (updates.note !== undefined) body.note = updates.note;
    if (updates.reason !== undefined) body.reason = updates.reason;

    if (Object.keys(body).length === 0) return false;
    try {
      const updated = await expensesApi.updateRecurringExpense(
        selectedStoreId,
        Number(recurringId),
        body
      );
      setRecurringExpenses((prev) =>
        prev.map((r) =>
          r.id === recurringId ? mapRecurringExpenseDto(updated, selectedStoreId, expenseCategories) : r
        )
      );
      showToast('Takroriy xarajat shabloni yangilandi', 'task_alt');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Shablonni yangilab bo‘lmadi'), 'error');
      return false;
    }
  };

  const deleteRecurringExpense: AppContextValue['deleteRecurringExpense'] = async (recurringId) => {
    if (!selectedStoreId) return null;
    try {
      const res = await expensesApi.deleteRecurringExpense(selectedStoreId, Number(recurringId));
      await refreshExpenses(selectedStoreId);
      if (res.deleted) {
        showToast('Shablon butunlay o‘chirildi', 'delete');
      } else if (res.cancelled) {
        showToast('Avval yaratilgan xarajatlar sababli shablon bekor qilindi (nofaol)', 'event_busy');
      }
      return res;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Shablonni o‘chirib bo‘lmadi'), 'error');
      return null;
    }
  };

  const resetExpenseFilters = () => setExpenseFilters(DEFAULT_EXPENSE_FILTERS);

  const toggleStaffShift = async (staffId: string) => {
    const member = staffMembers.find((s) => s.id === staffId);
    if (!member || !selectedStoreId) return;
    const nextStatus = member.suspended ? 'active' : 'suspended';
    try {
      await staffApi.updateStaffMember(selectedStoreId, Number(staffId), { status: nextStatus });
      await refreshStaff(selectedStoreId);
      showToast(
        nextStatus === 'active' ? `${member.fullName} faollashtirildi` : `${member.fullName} to‘xtatildi`,
        'badge'
      );
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xodim holatini o‘zgartirib bo‘lmadi'), 'error');
    }
  };

  const toggleStaffSuspended = toggleStaffShift;

  const updateStaffMember: AppContextValue['updateStaffMember'] = async (staffId, updates) => {
    if (!selectedStoreId) return false;
    try {
      const payload: {
        role_id?: number;
        status?: 'active' | 'suspended';
        receive_bot_notification?: boolean;
        receive_push_notification?: boolean;
        receive_sms?: boolean;
      } = {};
      if (updates.customRoleId !== undefined && !Number.isNaN(Number(updates.customRoleId))) {
        payload.role_id = Number(updates.customRoleId);
      } else if (updates.roleId != null) {
        payload.role_id = Number(updates.roleId);
      }
      if (updates.suspended !== undefined) {
        payload.status = updates.suspended ? 'suspended' : 'active';
      }
      if (updates.receiveBotNotification !== undefined) {
        payload.receive_bot_notification = updates.receiveBotNotification;
      }
      if (updates.receivePushNotification !== undefined) {
        payload.receive_push_notification = updates.receivePushNotification;
      }
      if (updates.receiveSms !== undefined) {
        payload.receive_sms = updates.receiveSms;
      }
      await staffApi.updateStaffMember(selectedStoreId, Number(staffId), payload);
      await refreshStaff(selectedStoreId);
      showToast('Xodim ma’lumotlari yangilandi', 'task_alt');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xodimni yangilab bo‘lmadi'), 'error');
      return false;
    }
  };

  const inviteStaffMember: AppContextValue['inviteStaffMember'] = async (params) => {
    const normalizedPhone = normalizePhoneUzE164(params.phone);
    if (!normalizedPhone) {
      showToast('Telefon raqam +998901234567 formatida bo‘lishi kerak', 'error');
      return null;
    }
    try {
      const created = await staffApi.createInvitation(params.storeId, {
        phone: normalizedPhone,
        full_name: params.fullName.trim(),
        role_id: params.roleId,
        note: params.note?.trim() || null,
      });
      const mapped = mapInvitationDtoToModel(created, customRoles);
      setSelectedInvitationId(mapped.id);
      await refreshStaff(params.storeId);
      showToast(`${mapped.fullName} ga taklif yuborildi`, 'send');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Taklif yuborib bo‘lmadi'), 'error');
      return null;
    }
  };

  const approveStaffInvitation: AppContextValue['approveStaffInvitation'] = async (invitationId) => {
    if (!selectedStoreId) return;
    try {
      await staffApi.approveInvitation(selectedStoreId, Number(invitationId), true);
      await refreshStaff(selectedStoreId);
      showToast('Xodim taklifi tasdiqlandi ✓', 'verified');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Tasdiqlashda xatolik'), 'error');
    }
  };

  const rejectStaffInvitation: AppContextValue['rejectStaffInvitation'] = async (invitationId) => {
    if (!selectedStoreId) return;
    try {
      await staffApi.approveInvitation(selectedStoreId, Number(invitationId), false);
      await refreshStaff(selectedStoreId);
      showToast('Taklif rad etildi', 'cancel');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Rad etishda xatolik'), 'error');
    }
  };

  const cancelStaffInvitation: AppContextValue['cancelStaffInvitation'] = async (invitationId) => {
    if (!selectedStoreId) return;
    try {
      await staffApi.cancelInvitation(selectedStoreId, Number(invitationId));
      await refreshStaff(selectedStoreId);
      showToast('Taklif bekor qilindi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Bekor qilishda xatolik'), 'error');
    }
  };

  const respondToStaffOffer: AppContextValue['respondToStaffOffer'] = async (
    invitationId,
    accepted
  ) => {
    try {
      await staffApi.respondToInvitation(Number(invitationId), accepted ? 'accept' : 'decline');
      showToast(accepted ? 'Taklif qabul qilindi!' : 'Taklif rad etildi', accepted ? 'task_alt' : 'cancel');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Javob yuborishda xatolik'), 'error');
    }
  };

  const replyToReview = async (reviewId: string, replyText: string) => {
    if (!selectedStoreId) return;
    try {
      const res = await storesApi.replyToReview(selectedStoreId, Number(reviewId), replyText);
      setReviews((prev) =>
        prev.map((r) =>
          r.id === reviewId
            ? { ...r, reply: res.text, replyDateLabel: formatDateTime(res.replied_at) }
            : r
        )
      );
      showToast('Sharhga javob yuborildi', 'reply');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Javob yuborib bo‘lmadi'), 'error');
      throw err;
    }
  };

  const addWarehouseItem: AppContextValue['addWarehouseItem'] = async (item) => {
    const sid = item.storeId || selectedStoreId;
    if (!sid) return null;
    try {
      const unitMap: Record<WarehouseItem['unit'], 'dona' | 'kg' | 'liter'> = {
        Dona: 'dona',
        Blok: 'dona',
        Kg: 'kg',
        Litr: 'liter',
      };
      const created = await warehouseApi.createProduct(sid, {
        name: item.name,
        barcode: item.barcode || null,
        sku: item.sku || null,
        category_id: item.categoryId ?? null,
        cost_price: item.costPrice ?? item.lastUnitPrice ?? 0,
        selling_price: item.sellingPrice ?? item.lastUnitPrice ?? 0,
        stock_qty: item.quantity,
        min_stock_alert: item.minQuantity,
        unit: unitMap[item.unit] || 'dona',
      });
      const mapped = mapWarehouseProductDto(created, sid);
      setWarehouseItems((prev) => [mapped, ...prev]);
      showToast(`${mapped.name} omborga qo‘shildi`, 'inventory_2');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ombor mahsulotini yaratib bo‘lmadi'), 'error');
      return null;
    }
  };

  const resolveDirectProductIdForWarehouseItem = async (
    storeId: string,
    itemId: string
  ): Promise<number | null> => {
    const existing =
      warehouseItems.find((w) => w.id === itemId && w.storeId === storeId) ||
      warehouseItems.find((w) => w.id === itemId);
    if (!existing) {
      const n = Number(itemId);
      return Number.isFinite(n) && n > 0 ? n : null;
    }

    const storeCatalogProducts = products.filter((p) => p.storeId === storeId);
    const localResolved = resolveWarehouseLinkedProductId(existing, storeCatalogProducts, {
      requireSingleDirectLink: true,
    });
    if (localResolved) return localResolved;

    try {
      const rawInsights = await warehouseApi.getItemInsights(storeId, existing.id);
      const rawLinked = Array.isArray((rawInsights as { linked_products?: unknown[] }).linked_products)
        ? ((rawInsights as { linked_products: unknown[] }).linked_products)
        : Array.isArray((rawInsights as { products?: unknown[] }).products)
        ? ((rawInsights as { products: unknown[] }).products)
        : [];
      const linkedIds = rawLinked
        .map((lp) => {
          if (!lp || typeof lp !== 'object') return NaN;
          const rec = lp as Record<string, unknown>;
          return Number(rec.product_id ?? rec.id);
        })
        .filter((n) => Number.isFinite(n) && n > 0);
      if (linkedIds.length === 1) {
        return linkedIds[0];
      }
    } catch {
      // fall through to validation toast below
    }

    return null;
  };

  const updateWarehouseItem: AppContextValue['updateWarehouseItem'] = async (itemId, updates) => {
    if (!selectedStoreId) return false;
    try {
      const targetProductId = await resolveDirectProductIdForWarehouseItem(selectedStoreId, itemId);
      if (!targetProductId) {
        showToast(
          'Bu ombor elementi bitta mahsulot bilan 1:1 bog‘lanmagan. Uni bog‘langan mahsulot sahifasidan tahrirlang.',
          'error'
        );
        return false;
      }
      const unitMap: Record<WarehouseItem['unit'], 'dona' | 'kg' | 'liter'> = {
        Dona: 'dona',
        Blok: 'dona',
        Kg: 'kg',
        Litr: 'liter',
      };
      await warehouseApi.updateProduct(selectedStoreId, targetProductId, {
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.barcode !== undefined ? { barcode: updates.barcode || null } : {}),
        ...(updates.sku !== undefined ? { sku: updates.sku || null } : {}),
        ...(updates.quantity !== undefined ? { stock_qty: updates.quantity } : {}),
        ...(updates.minQuantity !== undefined ? { min_stock_alert: updates.minQuantity } : {}),
        ...(updates.costPrice !== undefined
          ? { cost_price: updates.costPrice }
          : updates.lastUnitPrice !== undefined
          ? { cost_price: updates.lastUnitPrice }
          : {}),
        ...(updates.sellingPrice !== undefined ? { selling_price: updates.sellingPrice } : {}),
        ...(updates.unit !== undefined ? { unit: unitMap[updates.unit] } : {}),
      });
      await refreshWarehouse(selectedStoreId);
      showToast('Ombor mahsuloti yangilandi', 'task_alt');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ombor mahsulotini yangilab bo‘lmadi'), 'error');
      return false;
    }
  };

  const deleteWarehouseItem: AppContextValue['deleteWarehouseItem'] = async (itemId) => {
    if (!selectedStoreId) return;
    try {
      const targetProductId = await resolveDirectProductIdForWarehouseItem(selectedStoreId, itemId);
      if (!targetProductId) {
        showToast(
          'Bu ombor elementi bitta mahsulot bilan 1:1 bog‘lanmagan — faqat 1:1 bog‘langan tezkor mahsulotni o‘chirish mumkin.',
          'error'
        );
        return;
      }
      await warehouseApi.deleteProduct(selectedStoreId, targetProductId);
      setWarehouseItems((prev) => prev.filter((item) => item.id !== itemId));
      showToast('Ombor mahsuloti o‘chirildi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ombor mahsulotini o‘chirib bo‘lmadi'), 'error');
    }
  };

  const addSupplier: AppContextValue['addSupplier'] = async (supplier) => {
    const sid = supplier.storeId || selectedStoreId;
    if (!sid) return null;
    try {
      const created = await warehouseApi.createSupplier(sid, {
        name: supplier.name,
        contact_person: supplier.contactPerson || supplier.company || null,
        phone: supplier.phone,
        address: supplier.address || null,
        note: supplier.note || null,
      });
      const mapped = mapSupplierDto(created, sid);
      setSuppliers((prev) => [mapped, ...prev]);
      showToast(`${mapped.name} ta’minotchilarga qo‘shildi`, 'local_shipping');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ta’minotchini qo‘shib bo‘lmadi'), 'error');
      return null;
    }
  };

  const updateSupplier: AppContextValue['updateSupplier'] = async (supplierId, updates) => {
    if (!selectedStoreId) return;
    try {
      const updated = await warehouseApi.updateSupplier(selectedStoreId, Number(supplierId), {
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.phone !== undefined ? { phone: updates.phone } : {}),
        ...(updates.contactPerson !== undefined || updates.company !== undefined
          ? { contact_person: updates.contactPerson ?? updates.company ?? null }
          : {}),
        ...(updates.address !== undefined ? { address: updates.address || null } : {}),
        ...(updates.note !== undefined ? { note: updates.note || null } : {}),
      });
      setSuppliers((prev) =>
        prev.map((s) => (s.id === supplierId ? mapSupplierDto(updated, selectedStoreId) : s))
      );
      showToast('Ta’minotchi ma’lumotlari saqlandi', 'task_alt');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ta’minotchini yangilab bo‘lmadi'), 'error');
    }
  };

  const deleteSupplier: AppContextValue['deleteSupplier'] = async (supplierId) => {
    if (!selectedStoreId) return false;
    try {
      await warehouseApi.deleteSupplier(selectedStoreId, Number(supplierId));
      setSuppliers((prev) => prev.filter((s) => s.id !== supplierId));
      showToast('Ta’minotchi o‘chirildi', 'delete');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ta’minotchini o‘chirib bo‘lmadi'), 'error');
      return false;
    }
  };

  const paySupplierInvoice: AppContextValue['paySupplierInvoice'] = async (
    invoiceId,
    amount,
    method,
    note
  ) => {
    if (!selectedStoreId) return;
    try {
      await warehouseApi.payInvoice(selectedStoreId, invoiceId, {
        amount,
        payment_method: method,
        note: note || null,
      });
      await refreshWarehouse(selectedStoreId);
      showToast('Nakladnoy to‘lovi qabul qilindi', 'payments');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Nakladnoy to‘lovida xatolik'), 'error');
      throw err;
    }
  };

  const createWarehouseIntake: AppContextValue['createWarehouseIntake'] = async (params) => {
    try {
      const created = await warehouseApi.createInvoice(params.storeId, {
        supplier_id: Number(params.supplierId),
        invoice_number: params.invoiceNumber,
        received_at: params.receivedAtIso,
        paid_amount: params.paidAmount,
        payment_method: params.paymentMethod,
        note: params.note || null,
        items: params.items,
      });
      await refreshWarehouse(params.storeId);
      showToast(`Nakladnoy ${created.invoice_number} saqlandi`, 'receipt_long');
      return mapWarehouseInvoiceDto(created, params.storeId);
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Nakladnoy yaratishda xatolik'), 'error');
      return null;
    }
  };

  const saveCustomRole: AppContextValue['saveCustomRole'] = async (role) => {
    if (!selectedStoreId) return null;
    try {
      const savedDto = role.id
        ? await staffApi.updateRole(selectedStoreId, Number(role.id), {
            name: role.name,
            permissions: role.permissionKeys,
          })
        : await staffApi.createRole(selectedStoreId, {
            name: role.name,
            permissions: role.permissionKeys,
          });
      await refreshStaff(selectedStoreId);
      const mapped = mapRoleDtoToCustomRole(savedDto);
      showToast(`"${mapped.name}" roli saqlandi`, 'admin_panel_settings');
      return mapped;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Rolni saqlab bo‘lmadi'), 'error');
      return null;
    }
  };

  const deleteCustomRole = async (roleId: string) => {
    if (!selectedStoreId) return;
    try {
      await staffApi.deleteRole(selectedStoreId, Number(roleId));
      await refreshStaff(selectedStoreId);
      showToast('Rol o‘chirildi', 'delete');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Rolni o‘chirib bo‘lmadi'), 'error');
    }
  };

  const recordSalaryPayment: AppContextValue['recordSalaryPayment'] = async (params) => {
    if (!selectedStoreId) return false;
    try {
      await staffApi.payPayroll(selectedStoreId, {
        staff_id: params.staffId,
        amount: params.amount,
        payment_method: params.method,
        period: params.period,
        note: params.note || null,
      });
      await Promise.allSettled([
        refreshPayroll(params.period, selectedStoreId),
        refreshStaff(selectedStoreId),
      ]);
      showToast(`Maosh to‘landi: ${formatSum(params.amount)} so‘m`, 'verified');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Maosh to‘lashda xatolik'), 'error');
      return false;
    }
  };

  const markNotificationRead = async (notificationId: string) => {
    try {
      const res = await profileNotificationsApi.markNotificationRead(Number(notificationId));
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, unread: false } : n))
      );
      setUnreadNotificationsCount(res.unread_count);
    } catch {
      // ignore
    }
  };

  const markNotificationsRead = async () => {
    try {
      const sid = selectedStoreId && !Number.isNaN(Number(selectedStoreId)) ? Number(selectedStoreId) : undefined;
      const res = await profileNotificationsApi.markAllNotificationsRead(sid);
      setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
      setUnreadNotificationsCount(res.unread_count);
    } catch {
      // ignore
    }
  };

  const sendDebtReminder: AppContextValue['sendDebtReminder'] = (payload) => {
    const debtor = nasiyaRecords.find((r) => r.id === payload.debtorId);
    const channelLabel = payload.channel === 'telegram' ? 'Telegram' : 'SMS';
    if (debtor) {
      dispatchNasiyaPos({
        type: 'SET_NASIYA_RECORDS',
        payload: nasiyaRecords.map((rec) =>
          rec.id === payload.debtorId
            ? {
                ...rec,
                lastReminderLabel: 'Hozirgina',
                documents: rec.documents?.map((doc) =>
                  !payload.docId || doc.id === payload.docId
                    ? { ...doc, smsSent: true, smsSentAtLabel: 'Hozirgina' }
                    : doc
                ),
              }
            : rec
        ),
      });
    }
    showToast(
      `${debtor?.customerName || 'Mijoz'}ga ${channelLabel} eslatma yuborildi`,
      payload.channel === 'telegram' ? 'send' : 'sms'
    );
  };

  const recordRecurringExpensePayment: AppContextValue['recordRecurringExpensePayment'] = async (
    payload
  ) => {
    const rec = recurringExpenses.find((r) => r.id === payload.recurringId);
    const sid = rec?.storeId || selectedStoreId;
    const numericId = Number(payload.recurringId);
    if (!sid || !Number.isFinite(numericId) || numericId <= 0) return null;

    try {
      const result = await expensesApi.payRecurring(sid, numericId);
      await refreshExpenses(sid);
      showToast(
        `${rec?.title || 'Takroriy xarajat'} to‘landi. Keyingi sana: ${result.next_due_date}`,
        'task_alt'
      );
      return result;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Doimiy xarajat to‘lovini qayd etib bo‘lmadi'), 'error');
      return null;
    }
  };

  const addPosCashMovement: AppContextValue['addPosCashMovement'] = (payload) => {
    const existing = posShifts[payload.storeId] || {
      storeId: payload.storeId,
      shiftNumber: posCurrentShift?.id || 1,
      registerName: 'Kassa #01',
      openedAtLabel: formatDateTime(posCurrentShift?.opened_at || new Date().toISOString()),
      openedBy: posCurrentShift?.cashier_name || ownerProfile.shortName || 'Kassir',
      openingFloat: posCurrentShift?.opening_cash ?? 0,
      movements: [],
    };
    const movement: PosDrawerMovement = {
      id: `mov-${Date.now()}`,
      storeId: payload.storeId,
      type: payload.type,
      amount: payload.amount,
      reason:
        payload.reason.trim() ||
        (payload.type === 'cash_in' ? 'Kassaga kirim' : 'Inkassatsiya (chiqim)'),
      actorName: ownerProfile.shortName || 'Kassir',
      timeLabel: formatDateTime(new Date().toISOString()),
    };
    dispatchNasiyaPos({
      type: 'SET_POS_SHIFTS',
      payload: {
        ...posShifts,
        [payload.storeId]: {
          ...existing,
          movements: [movement, ...existing.movements],
        },
      },
    });
    showToast(
      payload.type === 'cash_in'
        ? `Kassaga ${formatSum(payload.amount)} so‘m kiritildi`
        : `Inkassatsiya: ${formatSum(payload.amount)} so‘m olindi`,
      payload.type === 'cash_in' ? 'add_circle' : 'remove_circle'
    );
  };

  const topUpSmsBalance: AppContextValue['topUpSmsBalance'] = (amount, method, description) => {
    if (amount <= 0) return;
    setSmsBillingSettings((prev) => ({
      ...prev,
      balance: prev.balance + amount,
    }));
    setSmsTransactions((prev) => [
      {
        id: `sms-tx-${Date.now()}`,
        type: 'topup',
        title: description || `Balans to‘ldirish (${method})`,
        subtitle: `${method} · ${formatSum(amount)} so‘m kirim`,
        amount,
        dateLabel: formatDateTime(new Date().toISOString()),
      },
      ...prev,
    ]);
    showToast(`SMS balansi ${formatSum(amount)} so‘mga to‘ldirildi`, 'account_balance_wallet');
  };

  const updateSmsBillingSettings: AppContextValue['updateSmsBillingSettings'] = (updates) => {
    setSmsBillingSettings((prev) => ({ ...prev, ...updates }));
    showToast('SMS balans sozlamalari saqlandi', 'check_circle');
  };

  const sendSmsMessage: AppContextValue['sendSmsMessage'] = (payload) => {
    const isUnicode = /[^\u0000-\u007F]/.test(payload.body.replace(/[‘’`]/g, "'"));
    const perSeg = isUnicode ? 70 : 160;
    const segments = Math.max(1, Math.ceil(Math.max(1, payload.body.length) / perSeg));
    const cost = payload.channel === 'sms' ? segments * smsBillingSettings.ratePerSegment : 0;
    const now = formatDateTime(new Date().toISOString());
    const newMsg: SmsMessage = {
      id: `sms-${Date.now()}`,
      storeId: payload.storeId,
      externalId: `MSG-${String(Date.now()).slice(-6)}`,
      channel: payload.channel,
      provider: payload.channel === 'sms' ? 'Eskiz.uz' : payload.channel === 'telegram' ? 'Telegram Bot' : 'Push',
      recipientName: payload.recipientName,
      recipientRole: payload.recipientRole,
      recipientPhone: payload.recipientPhone,
      maskedPhone: payload.recipientPhone,
      purposeTitle: payload.purposeTitle,
      category: payload.category,
      body: payload.body,
      templateName: payload.templateName || 'Tezkor xabar',
      encoding: isUnicode ? 'Unicode (Kirill/UTF-16)' : 'GSM 7-bit (Lotin)',
      charCount: payload.body.length,
      segments,
      cost,
      status: 'delivered',
      dlrCode: 'DELIVRD',
      dateLabel: now,
      deliveredAtLabel: now,
      cashierName: ownerProfile.shortName || 'Egasi',
      createdAt: Date.now(),
    };
    setSmsMessages((prev) => [newMsg, ...prev]);
    if (cost > 0) {
      setSmsBillingSettings((prev) => ({
        ...prev,
        balance: Math.max(0, prev.balance - cost),
      }));
    }
    showToast(`${payload.recipientName}ga xabar yuborildi`, 'send');
  };

  const retrySmsMessage: AppContextValue['retrySmsMessage'] = (smsId) => {
    setSmsMessages((prev) =>
      prev.map((m) =>
        m.id === smsId
          ? {
              ...m,
              status: 'delivered',
              dlrCode: 'DELIVRD',
              errorReason: undefined,
              deliveredAtLabel: formatDateTime(new Date().toISOString()),
            }
          : m
      )
    );
    showToast('Xabar qayta yuborildi', 'refresh');
  };

  const updateSmsTemplate: AppContextValue['updateSmsTemplate'] = (templateId, updates) => {
    setSmsTemplates((prev) =>
      prev.map((t) => (t.id === templateId ? { ...t, ...updates } : t))
    );
    showToast('SMS shabloni yangilandi', 'check_circle');
  };

  const addSmsTemplate: AppContextValue['addSmsTemplate'] = (template) => {
    const created: SmsTemplate = {
      ...template,
      id: `tmpl-${Date.now()}`,
      code: `TMPL_${String(Date.now()).slice(-4)}`,
    };
    setSmsTemplates((prev) => [created, ...prev]);
    showToast('Yangi SMS shabloni qo‘shildi', 'add_circle');
    return created;
  };

  const resetDemoData: AppContextValue['resetDemoData'] = () => {
    void refreshAllBootstrap();
    showToast('Ma’lumotlar serverdan yangilanmoqda', 'refresh');
  };

  const updateStaffSalary: AppContextValue['updateStaffSalary'] = async (params) => {
    const sid = params.storeId || selectedStoreId || storesRef.current[0]?.id;
    if (!sid) {
      const msg = 'Filial tanlanmagan';
      params.onError?.(msg);
      showToast(msg, 'error');
      return false;
    }
    const staffIdNum = Number(params.staffId);
    if (!Number.isFinite(staffIdNum) || staffIdNum <= 0) {
      const msg = 'Xodim identifikatori noto‘g‘ri (taklif hali tasdiqlanmagan bo‘lishi mumkin)';
      params.onError?.(msg);
      showToast(msg, 'error');
      return false;
    }
    const member = staffMembers.find((s) => s.id === params.staffId);
    try {
      await staffApi.updateSalaryConfig(sid, staffIdNum, {
        salary_type: params.salaryType || 'fixed',
        fixed_amount: params.newSalary,
        sales_percent: params.salesPercent ?? 0,
        payment_day: params.paymentDay,
        include_online_orders: Boolean(params.includeOnlineOrders),
        ...(params.effectiveFromIso ? { effective_from: params.effectiveFromIso } : {}),
      });
      await Promise.allSettled([refreshStaff(sid), refreshPayroll(payrollMonth, sid)]);
      setSalaryAuditLogs((prev) => [
        {
          id: `sal-${Date.now()}`,
          staffId: params.staffId,
          previousSalary: member?.monthlySalary ?? 0,
          newSalary: params.newSalary,
          effectiveDateLabel: params.effectiveDateLabel,
          paymentDay: params.paymentDay,
          reason: params.reason,
          changedBy: ownerProfile.shortName || 'Egasi',
          changedAtLabel: formatDateTime(new Date().toISOString()),
        },
        ...prev,
      ]);
      showToast('Xodim oylik maosh sozlamalari saqlandi', 'payments');
      return true;
    } catch (err) {
      const msg = getReadableErrorMessage(err, 'Maosh sozlamalarini saqlab bo‘lmadi');
      params.onError?.(msg);
      showToast(msg, 'error');
      return false;
    }
  };

  const requestSettlementPayout: AppContextValue['requestSettlementPayout'] = (
    storeId,
    amount,
    bankAccount
  ) => {
    const newRecord: SettlementRecord = {
      id: `stl-${Date.now()}`,
      storeId,
      referenceCode: `#STL-${String(Date.now()).slice(-5)}`,
      periodLabel: formatDateShort(new Date().toISOString()),
      grossAmount: amount,
      commissionAmount: 0,
      netAmount: amount,
      status: 'pending',
      bankAccount,
      dateLabel: formatDateShort(new Date().toISOString()),
    };
    setSettlements((prev) => [newRecord, ...prev]);
    showToast(`To‘lov so‘rovi yuborildi: ${formatSum(amount)} so‘m`, 'account_balance');
  };

  const resendStaffInvitation: AppContextValue['resendStaffInvitation'] = async (invitationId) => {
    const inv = staffInvitations.find((i) => i.id === invitationId);
    showToast(
      `${inv?.fullName || 'Xodim'}ga taklifnoma qayta yuborildi`,
      'send'
    );
  };

  const removeStaffMember: AppContextValue['removeStaffMember'] = async (staffId) => {
    if (!selectedStoreId) return;
    try {
      await staffApi.updateStaffMember(selectedStoreId, Number(staffId), {
        status: 'suspended',
      });
      await refreshStaff(selectedStoreId);
      showToast('Xodim faoliyati to‘xtatildi', 'person_remove');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xodimni to‘xtatib bo‘lmadi'), 'error');
    }
  };

  const saveStaffPermissions: AppContextValue['saveStaffPermissions'] = async (
    staffId,
    _permissionKeys,
    _template,
    customRoleId
  ) => {
    if (!selectedStoreId || !customRoleId || Number.isNaN(Number(customRoleId))) {
      showToast('Iltimos, rolni tanlang', 'error');
      return;
    }
    try {
      await staffApi.updateStaffMember(selectedStoreId, Number(staffId), {
        role_id: Number(customRoleId),
      });
      await refreshStaff(selectedStoreId);
      showToast('Xodim roli va vakolatlari yangilandi', 'admin_panel_settings');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Xodim rolini yangilab bo‘lmadi'), 'error');
    }
  };

  const updateStoreNotifications: AppContextValue['updateStoreNotifications'] = async (next) => {
    setStoreNotifications(next);
    const sid = selectedStoreId && !Number.isNaN(Number(selectedStoreId)) ? Number(selectedStoreId) : undefined;
    try {
      await profileNotificationsApi.updateNotificationPreferences(
        {
          push_enabled: true,
          sound_enabled: !next.quietHoursEnabled,
          telegram_enabled: telegramBot.linked,
          category_channels: {},
          muted_types: [],
        },
        sid
      );
    } catch {
      // keep local state
    }
    showToast('Bildirishnoma qoidalari saqlandi', 'notifications_active');
  };

  const refreshTelegramStatus: AppContextValue['refreshTelegramStatus'] = useCallback(async () => {
    if (!apiConfig.getAccessToken()) return;
    try {
      const status = await profileNotificationsApi.getTelegramStatus();
      const isLinked = isTelegramLinked(status);
      if (!isLinked) {
        try {
          const linkCode = await profileNotificationsApi.createTelegramLinkCode();
          setTelegramBot((prev) => mergeTelegramBotState(prev, status, linkCode));
          return;
        } catch {
          // fall through and still update status
        }
      }
      setTelegramBot((prev) => mergeTelegramBotState(prev, status, null));
    } catch {
      // keep existing state on transient error
    }
  }, []);

  const verifyTelegramBot: AppContextValue['verifyTelegramBot'] = async () => {
    try {
      const status = await profileNotificationsApi.getTelegramStatus();
      setTelegramBot((prev) => mergeTelegramBotState(prev, status, null));
      const isLinked = isTelegramLinked(status);
      if (isLinked) {
        showToast('Telegram bot muvaffaqiyatli ulandi', 'verified');
      } else {
        showToast('Bot hali ulanmagan. Kodni Telegram botga yuborib qayta tekshiring.', 'info');
      }
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Telegram bot holatini tekshirib bo‘lmadi'), 'error');
    }
  };

  const disconnectTelegramBot: AppContextValue['disconnectTelegramBot'] = async () => {
    try {
      await profileNotificationsApi.disconnectTelegram();
      setTelegramBot((prev) => ({
        ...prev,
        linked: false,
        connectedUsername: '',
        connectedAtLabel: undefined,
      }));
      showToast('Telegram bot uzildi', 'link_off');
      try {
        const linkCode = await profileNotificationsApi.createTelegramLinkCode();
        setTelegramBot((prev) => mergeTelegramBotState(prev, { is_linked: false }, linkCode));
      } catch {
        // optional
      }
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Telegram botni uzib bo‘lmadi'), 'error');
    }
  };

  const regenerateTelegramCode: AppContextValue['regenerateTelegramCode'] = async () => {
    try {
      const linkCode = await profileNotificationsApi.createTelegramLinkCode();
      setTelegramBot((prev) => mergeTelegramBotState(prev, null, linkCode));
      const code = linkCode?.code ?? linkCode?.link_code ?? linkCode?.verification_code;
      showToast(code ? `Yangi kod yaratildi: ${code}` : 'Yangi ulanish kodi yaratildi', 'refresh');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Yangi ulanish kodini olib bo‘lmadi'), 'error');
    }
  };

  const sendTelegramTestMessage: AppContextValue['sendTelegramTestMessage'] = () => {
    showToast('Sinov xabari uchun backendda alohida endpoint mavjud emas', 'info');
  };

  const paySupplierDebt: AppContextValue['paySupplierDebt'] = async (
    supplierId,
    amount,
    method = 'cash',
    note,
    invoiceId
  ) => {
    if (amount <= 0 || !selectedStoreId) return false;
    const targetInvoice = invoiceId
      ? warehouseIntakes.find((inv) => Number(inv.id) === invoiceId)
      : warehouseIntakes.find(
          (inv) => inv.supplierId === supplierId && inv.debtAmount > 0 && !Number.isNaN(Number(inv.id))
        );

    const targetId = invoiceId || (targetInvoice ? Number(targetInvoice.id) : 0);
    if (!targetId) {
      showToast('Qarzdor nakladnoy topilmadi. Avval nakladnoylar ro‘yxatini yangilang.', 'error');
      return false;
    }
    try {
      await paySupplierInvoice(targetId, amount, method, note);
      return true;
    } catch {
      return false;
    }
  };

  const isSmsScreen =
    screen === 'sms-dashboard' || screen === 'sms-history' || screen === 'sms-recipients';
  const isSettlementsScreen =
    screen === 'settlements' || screen === 'settlement-detail' || screen === 'unsettled-orders';
  const needsTelegramStatus = screen === 'telegram-bot' || screen === 'store-notifications';
  const needsStoreDetail =
    screen === 'store-detail' ||
    screen === 'working-hours' ||
    screen === 'gallery';
  const isStaffScreen =
    screen === 'staff' ||
    screen === 'staff-profile' ||
    screen === 'staff-invite' ||
    screen === 'staff-invitation' ||
    screen === 'staff-roles' ||
    screen === 'custom-role-editor' ||
    screen === 'payroll' ||
    screen === 'salary-settings' ||
    screen === 'salary-payment' ||
    screen === 'staff-audit';
  const isPayrollScreen =
    screen === 'payroll' ||
    screen === 'salary-payment' ||
    screen === 'salary-settings' ||
    screen === 'staff' ||
    screen === 'staff-profile';
  const isPosScreen =
    screen === 'pos' ||
    screen === 'pos-search' ||
    screen === 'pos-scanner' ||
    screen === 'pos-cart' ||
    screen === 'pos-checkout' ||
    screen === 'pos-cash' ||
    screen === 'pos-card-payment' ||
    screen === 'pos-nasiya-setup' ||
    screen === 'pos-nasiya-confirm' ||
    screen === 'pos-debtor-search' ||
    screen === 'pos-new-debtor' ||
    screen === 'pos-receipt' ||
    screen === 'pos-shift' ||
    screen === 'pos-history' ||
    screen === 'pos-transaction-detail' ||
    screen === 'pos-analytics';
  const isNasiyaScreen =
    screen === 'nasiya' ||
    screen === 'debtor-profile' ||
    screen === 'debt-detail' ||
    screen === 'add-debt' ||
    screen === 'repay-debt' ||
    screen === 'debt-repayment-receipt' ||
    screen === 'debt-calendar' ||
    screen === 'pos-debtor-search' ||
    screen === 'pos-nasiya-setup' ||
    screen === 'pos-nasiya-confirm';
  const isWarehouseScreen =
    screen === 'warehouse' ||
    screen === 'warehouse-intake' ||
    screen === 'warehouse-product' ||
    screen === 'warehouse-insights' ||
    screen === 'suppliers';

  // Expose helper to hydrate SMS logs on demand
  useEffect(() => {
    if (!isSmsScreen || !isAuthenticated || !apiConfig.getAccessToken()) return;
    const sid =
      selectedStoreId && !Number.isNaN(Number(selectedStoreId))
        ? Number(selectedStoreId)
        : undefined;
    profileNotificationsApi
      .getSmsLogs({ store_id: sid, skip: 0, limit: 50 })
      .then((res) => {
        setSmsMessages((res.items || []).map(mapSmsLogToSmsMessage));
      })
      .catch(() => {
        // handled inside screens
      });
  }, [isSmsScreen, selectedStoreId, isAuthenticated]);

  // Also load settlements dashboard when settlements screens open
  useEffect(() => {
    if (!isSettlementsScreen || !selectedStoreId || !isAuthenticated || !apiConfig.getAccessToken()) {
      return;
    }
    const year = Number(getTashkentTodayIso().slice(0, 4));
    financeAnalyticsApi
      .getSettlementsHistory(selectedStoreId, { year, month: 'all', page: 1, limit: 30 })
      .then((hist) => {
        setSettlements(
          (hist.items || []).map((it) => ({
            id: String(it.id),
            storeId: selectedStoreId,
            referenceCode: it.payout_number || `#STL-${it.id}`,
            periodLabel: it.period_label,
            grossAmount: it.gross_amount,
            commissionAmount: it.platform_fee,
            netAmount: it.net_paid_amount,
            status:
              it.status === 'paid' ? 'paid' : it.status === 'pending' ? 'pending' : 'processing',
            bankAccount: it.bank_card_masked || 'Belgilanmagan',
            dateLabel: formatDateShort(it.paid_at),
          }))
        );
      })
      .catch(() => {});
  }, [isSettlementsScreen, selectedStoreId, isAuthenticated]);

  // Hydrate Telegram bot status when opening Telegram or Store Notifications screen
  useEffect(() => {
    if (needsTelegramStatus && isAuthenticated && apiConfig.getAccessToken()) {
      void refreshTelegramStatus();
    }
  }, [needsTelegramStatus, isAuthenticated, refreshTelegramStatus]);

  // Hydrate real store detail & working hours when opening Store Detail / Working Hours / Gallery screens
  useEffect(() => {
    if (!needsStoreDetail || !selectedStoreId || !isAuthenticated || !apiConfig.getAccessToken()) {
      return;
    }

    let cancelled = false;

    storesApi
      .getStoreDetail(selectedStoreId)
      .then((detail) => {
        if (cancelled || !detail?.store) return;
        const st = detail.store;
        const sum = detail.summary;
        const badges = detail.badges;
        setStores((prev) =>
          prev.map((s) =>
            s.id === selectedStoreId
              ? {
                  ...s,
                  slug: st.slug || s.slug,
                  name: st.name || s.name,
                  address: st.address || s.address,
                  phone: st.phone ?? '',
                  description: st.description ?? '',
                  coverImage: st.gallery?.[0]?.url ? resolveMediaUrl(st.gallery[0].url) : s.coverImage,
                  logoImage: st.logo_url ? resolveMediaUrl(st.logo_url) : s.logoImage,
                  isOpen: typeof st.is_open === 'boolean' ? st.is_open : s.isOpen,
                  isPaused: typeof st.is_open === 'boolean' ? !st.is_open : s.isPaused,
                  manualIsOpen: st.manual_is_open ?? s.manualIsOpen,
                  hoursLabel: st.working_hours_today || s.hoursLabel,
                  rating: typeof st.rating === 'number' ? st.rating : s.rating,
                  reviewCount:
                    typeof st.reviews_count === 'number' ? st.reviews_count : s.reviewCount,
                  todayRevenue: sum?.today_revenue ?? s.todayRevenue,
                  nasiyaTotal: sum?.active_debt_total ?? s.nasiyaTotal,
                  monthlyExpenses: sum?.today_expenses_total ?? s.monthlyExpenses,
                  staffCount: badges?.staff_count ?? s.staffCount,
                  gallery: Array.isArray(st.gallery)
                    ? st.gallery.map((g, idx) => ({
                        id: String(g.id ?? idx),
                        url: resolveMediaUrl(g.url),
                        label: g.is_main ? 'Asosiy rasm' : `Rasm #${idx + 1}`,
                        isCover: Boolean(g.is_main),
                      }))
                    : s.gallery,
                }
              : s
          )
        );
      })
      .catch(() => {});

    storesApi
      .getWorkingHours(selectedStoreId)
      .then((rows) => {
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const mapped = mapWorkingHoursFromServer(rows);
        const summary = formatWorkingHoursSummary(mapped);
        setStores((prev) =>
          prev.map((s) =>
            s.id === selectedStoreId
              ? {
                  ...s,
                  workingHours: mapped,
                  hoursLabel: summary,
                  is247: summary === '24/7',
                }
              : s
          )
        );
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [needsStoreDetail, selectedStoreId, isAuthenticated]);

  // Load staff, invitations, and roles when entering Staff workspace or switching store (independent of payrollMonth)
  useEffect(() => {
    if (!isStaffScreen || !isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshStaff(selectedStoreId);
  }, [isStaffScreen, selectedStoreId, isAuthenticated, refreshStaff]);

  // Load payroll dashboard when entering Payroll/Staff screen or changing month/store
  useEffect(() => {
    if (!isPayrollScreen || !isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshPayroll(payrollMonth, selectedStoreId);
  }, [isPayrollScreen, selectedStoreId, payrollMonth, isAuthenticated, refreshPayroll]);

  // Hydrate POS shift, sales history, and catalog when entering POS screens
  useEffect(() => {
    if (!isPosScreen || !isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshPosState(selectedStoreId);
    void syncPosCatalog(selectedStoreId);
  }, [isPosScreen, selectedStoreId, isAuthenticated, refreshPosState, syncPosCatalog]);

  // Hydrate Debtors portfolio when entering Nasiya / Debtors / POS Nasiya screens
  useEffect(() => {
    if (!isNasiyaScreen || !isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshDebtors(selectedStoreId);
  }, [isNasiyaScreen, selectedStoreId, isAuthenticated, refreshDebtors]);

  // Hydrate Warehouse overview, suppliers, and items when entering Warehouse / Suppliers screens
  useEffect(() => {
    if (!isWarehouseScreen || !isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) {
      return;
    }
    void refreshWarehouse(selectedStoreId);
  }, [isWarehouseScreen, selectedStoreId, isAuthenticated, refreshWarehouse]);

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        userRole,
        authUser,
        bootstrapLoading,
        bootstrapError,
        storesLoading,
        storesError,
        storesNoticeBanner,
        sellerProfile,
        dashboardSummary,
        sellerStatistics,
        productAnalytics,
        ordersSummaryBadges,
        ordersLoading,
        productsLoading,
        productsError,
        unreadNotificationsCount,
        language,
        darkMode,
        screen,
        history,
        selectedStoreId,
        selectedProductId,
        selectedOrderId,
        selectedWarehouseItemId,
        selectedSettlementId,
        selectedSmsId,
        selectedStaffId,
        selectedPayrollId,
        selectedCustomRoleId,
        selectedInvitationId,
        selectedExpenseId,
        selectedDebtorId,
        selectedDebtDocId,
        selectedRepaymentReceiptId,
        selectedPosTransactionId,
        smsRecipientFilter,
        ownerProfile,
        stores,
        products,
        posCatalog,
        posCurrentShift,
        lastClosedShift,
        posSalesSummary,
        debtorsSummary,
        posOutbox,
        orders,
        notifications,
        nasiyaRecords,
        repaymentReceipts,
        expenses,
        expenseCategories,
        recurringExpenses,
        expenseFilters,
        expenseFilterOpen,
        posTransactions,
        posShiftOpen,
        posShifts,
        zReports,
        posCart,
        posDiscount,
        posOrderNote,
        posCheckoutDraft,
        apiSync,
        settlements,
        unsettledOrders,
        staffMembers,
        staffInvitations,
        customRoles,
        backendPermissionGroups,
        staffLoading,
        staffError,
        staffSummary,
        payrollMonth,
        payrollDashboard,
        payrollLoading,
        payrollError,
        payrollRecords,
        salaryAuditLogs,
        staffAuditEvents,
        storeNotifications,
        telegramBot,
        reviews,
        warehouseItems,
        suppliers,
        warehouseIntakes,
        warehouseSummary,
        warehouseLoading,
        warehouseError,
        smsMessages,
        smsBillingSettings,
        smsTransactions,
        smsTemplates,
        filters,
        quickStockProductId,
        filterSheetOpen,
        toast,
        login,
        completeOtpLogin,
        logout,
        logoutConfirmOpen,
        requestLogout,
        cancelLogout,
        refreshAllBootstrap,
        refreshStores,
        refreshOrders,
        refreshProducts,
        refreshNotifications,
        refreshPosState,
        syncPosCatalog,
        flushPosOutbox,
        refreshDebtors,
        refreshWarehouse,
        refreshExpenses,
        refreshStaff,
        refreshPayroll,
        setPayrollMonth,
        setLanguage,
        toggleDarkMode: () => setDarkMode((d) => !d),
        navigate,
        goBack,
        selectStore,
        updateOwnerProfile,
        addOwnerDocument,
        toggleStorePause,
        updateStoreLocation,
        updateStoreInfo,
        saveStoreWorkingHours,
        applyStoreGallery,
        applyStoreLogo,
        openQuickStock,
        closeQuickStock,
        updateProductStock,
        toggleProductInStock,
        toggleProductActive,
        addProduct,
        updateProduct,
        archiveProduct,
        setFilters,
        resetFilters,
        setFilterSheetOpen,
        updateOrderStatus,
        createManualDebt,
        recordFifoRepayment,
        openPosShift,
        togglePosShift,
        addPosCartItem,
        updatePosCartQty,
        removePosCartItem,
        clearPosCart,
        setPosDiscount,
        setPosOrderNote,
        updatePosCheckoutDraft,
        completePosCheckoutSale,
        closePosShiftWithZReport,
        refundPosTransaction,
        addExpense,
        deleteExpense,
        updateExpenseItem,
        addExpenseCategory,
        updateExpenseCategory,
        deleteExpenseCategory,
        toggleRecurringExpenseActive,
        updateRecurringExpense,
        deleteRecurringExpense,
        setExpenseFilters,
        resetExpenseFilters,
        setExpenseFilterOpen,
        toggleStaffShift,
        toggleStaffSuspended,
        updateStaffMember,
        inviteStaffMember,
        approveStaffInvitation,
        rejectStaffInvitation,
        cancelStaffInvitation,
        respondToStaffOffer,
        replyToReview,
        addWarehouseItem,
        updateWarehouseItem,
        deleteWarehouseItem,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        paySupplierInvoice,
        createWarehouseIntake,
        setSmsRecipientFilter,
        saveCustomRole,
        deleteCustomRole,
        recordSalaryPayment,
        markNotificationRead,
        markNotificationsRead,
        sendDebtReminder,
        recordRecurringExpensePayment,
        addPosCashMovement,
        topUpSmsBalance,
        updateSmsBillingSettings,
        sendSmsMessage,
        retrySmsMessage,
        updateSmsTemplate,
        addSmsTemplate,
        resetDemoData,
        updateStaffSalary,
        requestSettlementPayout,
        resendStaffInvitation,
        removeStaffMember,
        saveStaffPermissions,
        updateStoreNotifications,
        refreshTelegramStatus,
        verifyTelegramBot,
        disconnectTelegramBot,
        regenerateTelegramCode,
        sendTelegramTestMessage,
        paySupplierDebt,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
