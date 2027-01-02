import React, { createContext, useCallback, useContext, useEffect, useReducer, useRef, useState } from 'react';
import { formatDateShort, formatDateTime, formatSum } from '../data/seedData';
import { type DateRange, forgetRange, rememberRange } from '../utils/screenRange';
import { formatTime } from '../utils/dateFormat';
import { ConfirmDialog, type ConfirmRequest } from '../components/ConfirmDialog';
import {
  ApiClientError,
  apiConfig,
  connectSellerNotificationsSse,
  generateIdempotencyKey,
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
  RecurringSummaryDto,
  ServerPaymentMethod,
} from '../services/expensesApi';
import { financeAnalyticsApi } from '../services/financeAnalyticsApi';
import { CommerceOrderDetailDto, OrderListStatus, ordersApi, SellerOrderListItemDto } from '../services/ordersApi';
import {
  loadPosCatalogCache,
  posApi,
  PosRefundResponseDto,
  PosSaleRequestDto,
  PosSalesHistoryItemDto,
  PosSalesHistoryResponseDto,
  PosShiftDto,
  PosSyncProductDto,
  type PosRefundMethod,
} from '../services/posApi';
import {
  addToPosOutbox,
  flushPosOutbox as sendPosOutbox,
  isUnconfirmedSaleError,
  loadPosOutbox,
  PosOutboxEntry,
  queuedQuantity,
  removeFromPosOutbox,
} from '../services/posOutbox';
import { ProductAnalyticsResponseDto, productsApi, SellerProductDto } from '../services/productsApi';
import {
  DashboardSummaryDto,
  profileNotificationsApi,
  SellerNotificationItemDto,
  SellerProfileDataDto,
  SellerStatisticsDto,
} from '../services/profileNotificationsApi';
import { PayrollDashboardDto, staffApi, StaffListResponseDto } from '../services/staffApi';
import { loadAllByOffset, loadAllPages } from '../utils/safeSelection';
import { StoreListItemDto, StoreUpdateFields, storesApi } from '../services/storesApi';
import { SupplierDto, warehouseApi, WarehouseInvoiceDto, WarehouseProductDto } from '../services/warehouseApi';
import { loadAllSuppliers } from '../services/supplierInvoices';
import { ApiSyncState, nasiyaPosReducer } from '../store/nasiyaPosStore';
import { debtReminder } from '../utils/debtReminder';
import {
  formatWorkingHoursSummary,
  tashkentWeekdayIndex,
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
  cartTotals,
  nextQuantity,
  previousQuantity,
  quantityError,
  SellableProduct,
  setCartQuantity,
} from '../utils/posCart';
import { customerPayment } from '../utils/orderPayment';
import type { SettlementPeriod } from '../utils/settlementPeriod';
import {
  BackendDebtPaymentMethod,
  buildCloseShiftPayload,
  buildCreateDebtorPayload,
  buildCreateDebtPayload,
  buildDebtPaymentPayload,
  buildPosCheckoutPayload,
  debtorBalance,
  mapPosPaymentMethodLabelUz,
} from '../utils/posDebtsHelpers';
import { shiftNetTurnover } from '../utils/shiftReport';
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
import { readNavSession, screenWithoutSelection, writeNavSession } from '../utils/navSession';
import {
  mapLegacyWarehouseItemDto,
  singleLinkedProductId,
  directLinkFromInsights,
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
  PosReceiptItem,
  PosShiftSession,
  PosTransaction,
  Product,
  ProductFilterState,
  RecurringExpense,
  RoleTemplateKey,
  SalaryChangeAudit,
  ScreenId,
  StaffInvitation,
  StaffMember,
  StaffRole,
  Store,
  Supplier,
  TelegramBotState,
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
    courierNotFound: Boolean(dto.courier_not_found),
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

/** Ro‘yxatda yo‘q (eski yoki boshqa sahifadagi) buyurtma o‘z yozuvidan ochiladi. */
export function orderFromDetail(dto: CommerceOrderDetailDto): Order {
  const lines = dto.items ?? [];
  return {
    id: String(dto.id),
    orderNumber: dto.order_number || `#${dto.id}`,
    storeId: String(dto.store?.id ?? ''),
    storeName: dto.store?.name || '',
    status: mapOrderStatusFromServer(dto.status),
    timeAgoLabel: formatDateTime(dto.created_at),
    createdAt: dto.created_at,
    customerName: dto.recipient_name || 'Mijoz',
    customerPhone: dto.recipient_phone || '—',
    deliveryType: dto.order_type?.toLowerCase() === 'pickup' ? 'pickup' : 'delivery',
    address: dto.shipping_address || '',
    courierName: dto.delivery?.driver?.name || undefined,
    itemsSummary: lines.map((line) => line.item_name || line.product_name || '').join(', '),
    itemCount: lines.length,
    note: dto.order_note || undefined,
    totalAmount: Number(dto.total_amount ?? 0),
    paymentMethod: customerPayment(dto.payment?.method, dto.payment?.status).method,
    isPaid: customerPayment(dto.payment?.method, dto.payment?.status).isPaid,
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
  const { remaining, status } = debtorBalance(dto);

  return {
    id: String(dto.id),
    storeId,
    customerName: dto.full_name,
    customerPhone: dto.phone || '—',
    creditLimit: dto.credit_limit ?? null,
    totalDebt: remaining,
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
    paymentMethod: mapPosPaymentMethodLabelUz(dto.payment_method, dto.card_channel),
    nasiyaDueDateLabel: dto.debt_due_date ? formatDateShort(dto.debt_due_date) : undefined,
    debtNote: dto.debt_note ?? undefined,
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
    isSystem: Boolean(dto.is_system),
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
    paidDateIso: dto.paid_date,
    monthKey: dto.expense_date ? dto.expense_date.slice(0, 7) : undefined,
    paymentMethod: mapExpensePaymentMethodFromServer(dto.payment_method),
    note: dto.note || undefined,
    isRecurring: dto.is_recurring,
    recurringId: dto.recurring_id ?? null,
    createdByName: dto.created_by || undefined,
    staffName: dto.staff_name || undefined,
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
    status: dto.status ?? (dto.is_active ? 'active' : 'paused'),
    overdueDates: dto.overdue_dates ?? [],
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

/** Server bir sahifada ko‘pi bilan 100 ta xodim beradi. */
async function loadAllStaff(storeId: string): Promise<StaffListResponseDto> {
  let first: StaffListResponseDto | null = null;
  const items = await loadAllPages(async (page) => {
    const res = await staffApi.getStaffList(storeId, { status: 'all', page, limit: 100 });
    first ??= res;
    const { limit, total } = res.pagination ?? { limit: 100, total: 0 };
    return { items: res.items || [], hasNext: page * limit < total };
  });
  return { ...first!, items };
}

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
    imageUrl: resolveMediaUrl(dto.image_url) || '',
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
  /** Hisob-kitoblar va kutilayotgan buyurtmalar bir xil davrni ko‘rsatadi. */
  settlementPeriod: SettlementPeriod;
  setSettlementPeriod: (period: SettlementPeriod) => void;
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
  selectedPosShiftId: number | null;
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
  recurringSummary: RecurringSummaryDto | null;
  askConfirm: (request: ConfirmRequest) => Promise<boolean>;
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
  telegramBot: TelegramBotState;
  warehouseItems: WarehouseItem[];
  suppliers: Supplier[];
  warehouseIntakes: WarehouseIntake[];
  warehouseSummary: WarehouseOverviewSummary | null;
  warehouseLoading: boolean;
  warehouseError: string | null;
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
  /** Removes a sale the server refused; the cashier confirms it on the screen. */
  discardPosOutboxEntry: (offlineId: string) => void;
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
      posShiftId?: number | null;
      smsRecipientFilter?: string;
      /** Ochilayotgan sahifa shu davrni ko‘rsatadi. */
      range?: DateRange;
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
    amount: number;
    method: NasiyaPayment['method'];
    mode: 'fifo' | 'manual';
    selectedDocIds?: string[];
    note?: string;
    sendSms?: boolean;
  }) => Promise<DebtRepaymentReceipt | null>;
  /** cashierId — smena yoziladigan xodim; berilmasa, ochayotgan odamning o‘zi. */
  openPosShift: (
    storeId: string,
    openingCash: number,
    cashierId?: number | null
  ) => Promise<PosShiftDto | null>;
  /** Adds the smallest sellable amount or one more step. `seen` is a fresher answer than the catalog. */
  addPosCartItem: (productId: string, seen?: Partial<Omit<SellableProduct, 'id'>>) => boolean;
  updatePosCartQty: (productId: string, direction: 1 | -1) => void;
  setPosCartQty: (productId: string, qty: number) => boolean;
  removePosCartItem: (productId: string) => void;
  clearPosCart: () => void;
  setPosDiscount: (amount: number) => void;
  setPosOrderNote: (note: string) => void;
  updatePosCheckoutDraft: (updates: Partial<PosCheckoutDraft>) => void;
  completePosCheckoutSale: (params?: {
    cashReceived?: number;
    cashAmount?: number;
    cardAmount?: number;
    /** Name shown on the first receipt; the debt itself goes by the id in the draft. */
    debtorName?: string;
  }) => Promise<PosTransaction | null>;
  closePosShiftWithZReport: (payload: {
    storeId: string;
    actualCash: number;
    /** Kassirga ko‘rsatilgan kutilayotgan naqd. */
    expectedCash: number;
    note?: string;
    /** Berilmasa — shu qurilmadagi joriy smena. */
    shiftId?: number;
  }) => Promise<ZReportRecord | null>;
  refundPosTransaction: (payload: {
    transactionId: string;
    reason: string;
    refundMethod: PosRefundMethod;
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
  addWarehouseItem: (
    item: Omit<WarehouseItem, 'id' | 'updatedAt'> & {
      costPrice?: number;
      sellingPrice?: number;
      categoryId?: number | null;
      imageFile?: File | null;
    }
  ) => Promise<WarehouseItem | null>;
  updateWarehouseItem: (
    itemId: string,
    updates: Partial<WarehouseItem> & {
      costPrice?: number;
      sellingPrice?: number;
      expectedQuantity?: number;
      imageFile?: File;
    }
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
    /** Tasdiqlash oynasida ko‘rinadi; berilmasa xodimlar ro‘yxatidan olinadi. */
    staffName?: string;
    amount: number;
    method: 'cash' | 'card' | 'bank_transfer';
    period: string;
    note?: string;
    voucherNumber?: string;
    receiptUrl?: string;
    /** Javob kelmay qayta bosilganda shu kalit ikkinchi to‘lovning oldini oladi. */
    idempotencyKey?: string;
  }) => Promise<boolean>;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markNotificationsRead: () => Promise<void>;
  sendDebtReminder: (payload: {
    storeId: string;
    debtorId: string;
    /** Bitta hujjat bo‘yicha eslatma; berilmasa mijozning butun qarzi. */
    remaining?: number;
    dueDate?: string | null;
    channel: 'sms' | 'telegram';
  }) => Promise<void>;
  recordRecurringExpensePayment: (payload: {
    recurringId: string;
    /** Tasdiqlangan davr muddati: ro‘yxat eskirgan bo‘lsa keyingi davr to‘lanib ketmaydi. */
    dueDateIso?: string;
  }) => Promise<{ expense_id: number; next_due_date: string } | null>;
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
  removeStaffMember: (staffId: string) => Promise<void>;
  saveStaffPermissions: (
    staffId: string,
    permissionKeys: string[],
    template: RoleTemplateKey,
    customRoleId?: string
  ) => Promise<void>;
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

const emptyCheckoutDraft = (): PosCheckoutDraft => ({
  paymentChannel: 'cash',
  cardSubTab: 'pos',
  mixCashAmount: 0,
  mixCardAmount: 0,
  initialPaid: 0,
  initialPayMethod: 'Naqd',
  cardChannel: 'terminal',
  dueDateLabel: '7 kun ichida',
  dueIsoDate: getTashkentTodayIso(new Date(Date.now() + 7 * 86400000)),
  debtorId: null,
  debtorStoreId: null,
  newDebtor: null,
  debtNote: '',
  sendSms: true,
});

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
  // Faqat birinchi renderda: keyin bu kalitni shu komponentning o‘zi yozadi.
  const [restored] = useState(() => (initialAuth ? readNavSession(() => sessionStorage) : null));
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
    !initialAuth
      ? 'login'
      : restored
      ? restored.screen
      : prefs?.screen && prefs.screen !== 'login'
      ? screenWithoutSelection(prefs.screen)
      : 'dashboard'
  );
  const [history, setHistory] = useState<ScreenId[]>(
    restored?.history ?? [initialAuth ? 'dashboard' : 'login']
  );
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    restored?.storeId || prefs?.selectedStoreId || ''
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    restored?.selection.productId ?? null
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    restored?.selection.orderId ?? null
  );
  const [selectedWarehouseItemId, setSelectedWarehouseItemId] = useState<string | null>(
    restored?.selection.warehouseItemId ?? null
  );
  const [selectedSettlementId, setSelectedSettlementId] = useState<string | null>(
    restored?.selection.settlementId ?? null
  );
  const [settlementPeriod, setSettlementPeriod] = useState<SettlementPeriod>(() => {
    const [year, month] = getTashkentTodayIso().split('-').map(Number);
    return { year, month };
  });
  const [selectedSmsId, setSelectedSmsId] = useState<string | null>(
    restored?.selection.smsId ?? null
  );
  const [selectedStaffId, setSelectedStaffId] = useState<string | null>(
    restored?.selection.staffId ?? null
  );
  const [selectedPayrollId, setSelectedPayrollId] = useState<string | null>(
    restored?.selection.payrollId ?? null
  );
  const [selectedCustomRoleId, setSelectedCustomRoleId] = useState<string | null>(
    restored?.selection.customRoleId ?? null
  );
  const [selectedInvitationId, setSelectedInvitationId] = useState<string | null>(
    restored?.selection.invitationId ?? null
  );
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(
    restored?.selection.expenseId ?? null
  );
  const [selectedDebtorId, setSelectedDebtorId] = useState<string | null>(
    restored?.selection.debtorId ?? null
  );
  const [selectedDebtDocId, setSelectedDebtDocId] = useState<string | null>(
    restored?.selection.debtDocId ?? null
  );
  const [selectedRepaymentReceiptId, setSelectedRepaymentReceiptId] = useState<string | null>(
    restored?.selection.repaymentReceiptId ?? null
  );
  const [selectedPosTransactionId, setSelectedPosTransactionId] = useState<string | null>(
    restored?.selection.posTransactionId ?? null
  );
  const [selectedPosShiftId, setSelectedPosShiftId] = useState<number | null>(
    restored?.selection.posShiftId ?? null
  );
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
  const [recurringSummary, setRecurringSummary] = useState<RecurringSummaryDto | null>(null);
  const [confirmState, setConfirmState] = useState<
    { request: ConfirmRequest; answer: (yes: boolean) => void } | null
  >(null);
  const askConfirm = useCallback(
    (request: ConfirmRequest) =>
      new Promise<boolean>((resolve) => {
        setConfirmState({
          request,
          answer: (yes) => {
            setConfirmState(null);
            resolve(yes);
          },
        });
      }),
    []
  );
  // Kategoriya va xodim ID lari do‘konga tegishli: boshqa do‘konda filtr bo‘sh boshlanadi.
  const [storeExpenseFilters, setStoreExpenseFilters] = useState({
    storeId: '',
    filters: DEFAULT_EXPENSE_FILTERS,
  });
  const expenseFilters =
    storeExpenseFilters.storeId === selectedStoreId ? storeExpenseFilters.filters : DEFAULT_EXPENSE_FILTERS;
  const setExpenseFilters = (filters: ExpenseFilterState) =>
    setStoreExpenseFilters({ storeId: selectedStoreId, filters });
  const [expenseFilterOpen, setExpenseFilterOpen] = useState(false);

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
  const [telegramBot, setTelegramBot] = useState<TelegramBotState>(DEFAULT_TELEGRAM_BOT_STATE);
  const [warehouseItems, setWarehouseItems] = useState<WarehouseItem[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [warehouseIntakes, setWarehouseIntakes] = useState<WarehouseIntake[]>([]);
  const [warehouseSummary, setWarehouseSummary] = useState<WarehouseOverviewSummary | null>(null);
  const [warehouseLoading, setWarehouseLoading] = useState<boolean>(false);
  const [warehouseError, setWarehouseError] = useState<string | null>(null);

  const [filters, setFilters] = useState<ProductFilterState>(DEFAULT_FILTERS);
  const [quickStockProductId, setQuickStockProductId] = useState<string | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [posCart, setPosCart] = useState<PosReceiptItem[]>(prefs?.posCart ?? []);
  const [posDiscount, setPosDiscount] = useState<number>(prefs?.posDiscount ?? 0);
  const [posOrderNote, setPosOrderNote] = useState<string>(prefs?.posOrderNote ?? '');
  const [posCheckoutDraft, setPosCheckoutDraft] = useState<PosCheckoutDraft>(emptyCheckoutDraft);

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

  useEffect(() => {
    writeNavSession(() => sessionStorage, {
      screen,
      history,
      storeId: selectedStoreId,
      selection: {
        productId: selectedProductId,
        orderId: selectedOrderId,
        warehouseItemId: selectedWarehouseItemId,
        settlementId: selectedSettlementId,
        smsId: selectedSmsId,
        staffId: selectedStaffId,
        payrollId: selectedPayrollId,
        customRoleId: selectedCustomRoleId,
        invitationId: selectedInvitationId,
        expenseId: selectedExpenseId,
        debtorId: selectedDebtorId,
        debtDocId: selectedDebtDocId,
        repaymentReceiptId: selectedRepaymentReceiptId,
        posTransactionId: selectedPosTransactionId,
        posShiftId: selectedPosShiftId,
      },
    });
  }, [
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
    selectedPosShiftId,
  ]);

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
    setRecurringSummary(null);
    setStaffMembers([]);
    setStaffInvitations([]);
    setCustomRoles([]);
    setBackendPermissionGroups([]);
    setStaffSummary(null);
    setStaffError(null);
    setPayrollDashboard(null);
    setPayrollError(null);
    setPayrollRecords([]);
    setWarehouseItems([]);
    setSuppliers([]);
    setWarehouseIntakes([]);
    setWarehouseSummary(null);
    setWarehouseLoading(false);
    setWarehouseError(null);
    setPosCart([]);
    setPosDiscount(0);
    setPosOrderNote('');
  }, []);

  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);
  const requestLogout = useCallback(() => setLogoutConfirmOpen(true), []);
  const cancelLogout = useCallback(() => setLogoutConfirmOpen(false), []);

  // Chiqib ketgan sotuvchining kech javobi keyingi kirgan sotuvchi ekraniga tushmasin.
  const dropPendingRequests = useCallback(() => {
    for (const name of Object.keys(requestVersions.current)) requestVersions.current[name] += 1;
    ordersRequestRef.current += 1;
    setOrdersLoading(false);
  }, []);

  const logout = useCallback(() => {
    dropPendingRequests();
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
  }, [clearDomainState, dropPendingRequests]);

  useEffect(() => {
    apiConfig.setOnAuthExpired(() => {
      dropPendingRequests();
      sseAbortRef.current?.abort();
      lastBootstrappedTokenRef.current = null;
      bootstrapInFlightRef.current = null;
      setIsAuthenticated(false);
      setUserRole(null);
      setScreen('login');
      showToast('Sessiya muddati tugadi. Qayta kiring.', 'lock_clock');
    });
    return () => apiConfig.setOnAuthExpired(null);
  }, [showToast, dropPendingRequests]);

  const selectedStoreIdRef = useRef(selectedStoreId);
  selectedStoreIdRef.current = selectedStoreId;

  // Umumiy ro‘yxatlar bitta do‘konniki: kech kelgan eski javob yoki almashtirilgan do‘kon javobi yozilmaydi.
  const requestVersions = useRef<Record<string, number>>({});
  const beginRequest = useCallback((name: string, storeId?: string) => {
    const version = (requestVersions.current[name] ?? 0) + 1;
    requestVersions.current[name] = version;
    const isLatest = () => requestVersions.current[name] === version;
    return {
      isLatest,
      isCurrent: () =>
        isLatest() && (storeId === undefined || storeId === selectedStoreIdRef.current),
    };
  }, []);

  const cartStoreRef = useRef(selectedStoreId);
  useEffect(() => {
    // Savat narxi va mahsuloti bitta do‘konniki: boshqa do‘kon kassasiga o‘tib ketmaydi.
    if (cartStoreRef.current && cartStoreRef.current !== selectedStoreId) {
      setPosCart([]);
      setPosDiscount(0);
      setPosOrderNote('');
      setPosCheckoutDraft(emptyCheckoutDraft());
    }
    cartStoreRef.current = selectedStoreId;
    setDashboardSummary(null);
    setPosCurrentShift(null);
    setPosSalesSummary(null);
    setDebtorsSummary(null);
    setWarehouseSummary(null);
    setWarehouseIntakes([]);
    setSuppliers([]);
    setExpenseCategories([]);
    setExpenses([]);
    setRecurringExpenses([]);
    setRecurringSummary(null);
    setStaffMembers([]);
    setStaffSummary(null);
    setStaffInvitations([]);
    setCustomRoles([]);
    setPayrollDashboard(null);
    setPayrollRecords([]);
  }, [selectedStoreId]);

  const refreshNotifications = useCallback(async () => {
    if (!apiConfig.getAccessToken()) return;
    const request = beginRequest('notifications');
    try {
      const res = await profileNotificationsApi.getNotifications({ page: 1, limit: 20 });
      if (!request.isCurrent()) return;
      const flat = res.notifications_grouped.flatMap((g) => g.items.map(mapNotificationDto));
      setNotifications(flat);
      setUnreadNotificationsCount(res.summary?.unread_count ?? 0);
    } catch {
      // keep existing notifications on transient error
    }
  }, []);

  const refreshStores = useCallback(async () => {
    if (!apiConfig.getAccessToken()) return;
    const request = beginRequest('stores');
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
      if (!request.isCurrent()) return;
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
        if (!request.isCurrent()) return;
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
      if (!request.isCurrent()) return;
      setStoresError(getReadableErrorMessage(err, 'Do‘konlar ro‘yxatini yuklab bo‘lmadi'));
    } finally {
      if (request.isLatest()) setStoresLoading(false);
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
      const request = beginRequest('products');
      setProductsLoading(true);
      setProductsError(null);

      const fetchAllForSlug = async (
        targetSlug: string
      ): Promise<{ items: SellerProductDto[]; categoryById: Map<number, NormalizedProductCategoryRef> }> => {
        const categoryById = new Map<number, NormalizedProductCategoryRef>();
        // Qidiruv, sonlar va filtrlar shu ro‘yxatdan hisoblanadi, shuning uchun hammasi olinadi.
        const items = await loadAllByOffset<SellerProductDto>(async (skip, limit) => {
          const rawRes = await productsApi.getStoreProducts(targetSlug, { skip, limit });
          const page = extractProductListResponse(rawRes);
          for (const cat of page.categories) {
            categoryById.set(cat.id, cat);
          }
          return page;
        });
        return { items, categoryById };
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
        if (!request.isLatest()) return;
        const mapped = result.items.map((item) => mapProductDto(item, sid, result.categoryById));
        setProducts((prev) => [...prev.filter((p) => p.storeId !== sid), ...mapped]);
      } catch (err) {
        if (request.isLatest()) setProductsError(getReadableErrorMessage(err, 'Mahsulotlarni yuklab bo‘lmadi'));
      } finally {
        if (request.isLatest()) setProductsLoading(false);
      }
    },
    [selectedStoreId, resolveStoreSlug]
  );

  const syncPosCatalog = useCallback(
    async (storeIdOverride?: string, forceFull = false): Promise<PosSyncProductDto[]> => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!sid) return [];
      const cached = loadPosCatalogCache(sid);
      const request = beginRequest('catalog', sid);
      // Kesh bo‘sh bo‘lsa ham yoziladi: boshqa do‘kon katalogi ekranda qolmasin.
      setPosCatalog(cached.items);
      dispatchNasiyaPos({ type: 'SYNC_START' });
      try {
        const status = await posApi.checkSyncStatus(sid, {
          local_products_count: cached.items.length,
          last_synced_at: cached.syncedAt,
          local_checksum: cached.checksum,
        });
        if (!status.is_synced || status.full_sync_required || cached.items.length === 0 || forceFull) {
          const synced = await posApi.syncAllProducts(sid, forceFull || status.full_sync_required);
          if (!request.isCurrent()) return synced.items;
          setPosCatalog(synced.items);
          dispatchNasiyaPos({
            type: 'SYNC_SUCCESS',
            timestamp: formatTime(new Date()),
          });
          return synced.items;
        }
        if (!request.isCurrent()) return cached.items;
        dispatchNasiyaPos({
          type: 'SYNC_SUCCESS',
          timestamp: formatTime(new Date()),
        });
        return cached.items;
      } catch (err) {
        if (!request.isCurrent()) return cached.items;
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
      if (!sid || !apiConfig.getAccessToken()) return;
      const show = () => {
        if (sid === selectedStoreIdRef.current) setPosOutbox(loadPosOutbox(sid));
      };
      show();
      if (loadPosOutbox(sid).length === 0) return;
      const result = await sendPosOutbox(sid, (sales) => posApi.batchSyncSales(sid, sales));
      show();
      if (result.sent > 0) {
        showToast(`${result.sent} ta navbatdagi chek sinxronlandi`, 'cloud_done');
        if (sid === selectedStoreIdRef.current) {
          void refreshPosState(sid);
          void syncPosCatalog(sid);
        }
      }
      if (result.rejected > 0) {
        showToast(`${result.rejected} ta chekni server qabul qilmadi. Navbatni tekshiring`, 'warning');
      }
    },
    [selectedStoreId, showToast]
  );

  const discardPosOutboxEntry: AppContextValue['discardPosOutboxEntry'] = (offlineId) => {
    removeFromPosOutbox(selectedStoreId, offlineId);
    setPosOutbox(loadPosOutbox(selectedStoreId));
  };

  const refreshPosState = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      setPosOutbox(loadPosOutbox(sid));
      const request = beginRequest('pos', sid);
      try {
        const [shift, historyRes] = await Promise.all([
          posApi.getCurrentShift(sid),
          posApi.getSalesHistory(sid, { page: 1, limit: 40 }),
        ]);
        if (!request.isCurrent()) return;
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
      const request = beginRequest('debtors', sid);
      try {
        let summary: DebtorsListResponseDto['summary'] | null = null;
        const debtors = await loadAllPages(async (page) => {
          const res = await debtsApi.getDebtors(sid, { page, limit: 100 });
          if (page === 1) summary = res.summary ?? null;
          return { items: res.items || [], hasNext: Boolean(res.pagination?.has_next) };
        });
        if (!request.isCurrent()) return;
        setDebtorsSummary(summary);
        dispatchNasiyaPos({
          type: 'SET_NASIYA_RECORDS',
          payload: debtors.map((d) => mapDebtorDto(d, sid)),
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
      const request = beginRequest('warehouse', sid);
      setWarehouseLoading(true);
      setWarehouseError(null);
      try {
        const [overviewRes, supRes, warehouseItemsRes] = await Promise.all([
          warehouseApi.getOverview(sid, { page: 1, limit: 50 }),
          loadAllSuppliers(warehouseApi, sid),
          warehouseApi.getLegacyWarehouseItems(sid, { is_active: true }),
        ]);
        if (!request.isCurrent()) return;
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
        setSuppliers(supRes.map((s) => mapSupplierDto(s, sid)));
        const mappedWarehouseItems = (warehouseItemsRes || []).map((item) =>
          mapLegacyWarehouseItemDto(item, sid, resolveMediaUrl)
        );
        setWarehouseItems((prev) => [
          ...prev.filter((w) => w.storeId !== sid),
          ...mappedWarehouseItems,
        ]);
      } catch (err) {
        if (request.isCurrent()) setWarehouseError(getReadableErrorMessage(err, 'Ombor ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        if (request.isLatest()) setWarehouseLoading(false);
      }
    },
    [selectedStoreId]
  );

  const refreshExpenses = useCallback(
    async (storeIdOverride?: string) => {
      const sid = storeIdOverride ?? selectedStoreId;
      if (!apiConfig.getAccessToken() || !sid) return;
      const request = beginRequest('expenses', sid);
      try {
        const [catsRes, expRes, recRes] = await Promise.all([
          expensesApi.getCategories(sid),
          expensesApi.getExpenses(sid, { page: 1, limit: 100 }),
          expensesApi.getRecurringExpenses(sid),
        ]);
        if (!request.isCurrent()) return;
        const mappedCats = (catsRes.items || [])
          .map(mapExpenseCategoryDto)
          .sort((a, b) => Number(a.id) - Number(b.id));
        setExpenseCategories(mappedCats);
        setExpenses((expRes.items || []).map((e) => mapExpenseDtoToItem(e, sid)));
        setRecurringExpenses((recRes.items || []).map((r) => mapRecurringExpenseDto(r, sid, mappedCats)));
        setRecurringSummary(recRes.summary ?? null);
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
      const request = beginRequest('staff', sid);
      setStaffLoading(true);
      setStaffError(null);
      try {
        const [staffResult, invResult, rolesResult] = await Promise.allSettled([
          loadAllStaff(sid),
          staffApi.getStoreInvitations(sid),
          staffApi.getRoles(sid),
        ]);

        if (!request.isCurrent()) return;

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
        if (request.isCurrent()) setStaffError(getReadableErrorMessage(err, 'Xodimlar ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        if (request.isLatest()) setStaffLoading(false);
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
      const request = beginRequest('payroll', sid);
      setPayrollLoading(true);
      setPayrollError(null);
      try {
        const dto = await staffApi.getPayroll(sid, month);
        if (!request.isCurrent()) return;
        setPayrollDashboard(dto);
        setPayrollRecords(mapPayrollDashboardToRecords(dto, sid, staffMembersRef.current));
      } catch (err) {
        if (request.isCurrent()) setPayrollError(getReadableErrorMessage(err, 'Maosh ma’lumotlarini yuklab bo‘lmadi'));
      } finally {
        if (request.isLatest()) setPayrollLoading(false);
      }
    },
    [selectedStoreId, payrollMonth]
  );

  const activeStoreSlug = stores.find((s) => s.id === selectedStoreId)?.slug || '';

  // Sync core active store summary and orders when selectedStoreId changes
  useEffect(() => {
    if (!isAuthenticated || !selectedStoreId || !apiConfig.getAccessToken()) return;
    const sidNum = Number(selectedStoreId);
    if (!Number.isFinite(sidNum) || sidNum <= 0) return;
    const request = beginRequest('dashboard', selectedStoreId);
    profileNotificationsApi
      .getDashboardSummary(sidNum)
      .then((sum) => {
        if (request.isCurrent()) setDashboardSummary(sum);
      })
      .catch(() => {
        if (request.isCurrent()) setDashboardSummary(null);
      });
  }, [isAuthenticated, selectedStoreId, beginRequest]);

  useEffect(() => {
    // Holat, to‘lov va yetkazish matnlari serverda tarjima qilinadi: til almashsa qayta yuklanadi.
    if (isAuthenticated) void refreshOrders();
  }, [isAuthenticated, refreshOrders, language]);

  // Buyurtmalarni jonli kuzatish: har o‘zgarishda ro‘yxat va ko‘rsatkichlar o‘zi yangilanadi
  const liveStoreIds = stores.map((s) => s.id).sort().join(',');

  useEffect(() => {
    if (!isAuthenticated || !liveStoreIds) return;
    let connected = false;
    let debounce: number | undefined;

    const reload = () => {
      void refreshOrders({ silent: true });
      const storeId = Number(selectedStoreIdRef.current);
      if (!(storeId > 0)) return;
      const request = beginRequest('dashboard', selectedStoreIdRef.current);
      profileNotificationsApi
        .getDashboardSummary(storeId)
        .then((summary) => {
          if (request.isCurrent() && apiConfig.getAccessToken()) {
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
    if (options?.range) rememberRange(next, options.range);
    else forgetRange(next);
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
    if (options?.posShiftId !== undefined) setSelectedPosShiftId(options.posShiftId);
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
      const summaryLabel = is247 ? '24/7' : formatWorkingHoursSummary(mapped, tashkentWeekdayIndex());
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
        previousDebt: res.paid_amount + res.remaining_total_debt,
        remainingDebt: res.remaining_total_debt,
        allocatedDocs: (res.allocations || []).map((a) => ({
          docNumber: `#${a.debt_id}`,
          appliedAmount: a.amount,
        })),
        smsRequested: Boolean(payload.sendSms),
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

  const openPosShift: AppContextValue['openPosShift'] = async (storeId, openingCash, cashierId) => {
    try {
      const opened = await posApi.openShift(
        storeId,
        Math.max(0, Number(openingCash) || 0),
        cashierId
      );
      setLastClosedShift(null);
      // Another cashier's shift must not replace the one this person is selling in.
      setPosCurrentShift((prev) => (prev?.is_open ? prev : opened));
      await refreshPosState(storeId);
      showToast(`Smena #${opened.id} ochildi · ${opened.cashier_name || 'Kassir'}`, 'lock_open');
      return opened;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Smena ochishda xatolik'), 'error');
      return null;
    }
  };

  // Always the newest cart and draft: two quick scans, or a choice made right before confirming,
  // must not work with the values of the previous render.
  const posCartRef = useRef(posCart);
  posCartRef.current = posCart;
  const commitCart = (next: PosReceiptItem[]) => {
    posCartRef.current = next;
    setPosCart(next);
  };

  const sellable = (
    productId: string,
    seen?: Partial<Omit<SellableProduct, 'id'>>
  ): SellableProduct | null => {
    const inCatalog = posCatalog.find((p) => String(p.id) === productId);
    const inStore = products.find((p) => p.id === productId);
    const inCart = posCartRef.current.find((item) => item.productId === productId);
    const name = seen?.name || inCatalog?.name || inStore?.name.uz || inCart?.name;
    const price =
      seen?.price ??
      inCatalog?.price ??
      (inStore ? inStore.price * (1 - inStore.discountPercent / 100) : inCart?.unitPrice);
    if (!name || price === undefined) return null;
    // null means "not tracked" and is an answer of its own, not a missing one.
    const known =
      seen?.stock !== undefined
        ? seen.stock
        : inCatalog
        ? inCatalog.stock_qty
        : inStore
        ? inStore.isStockTracked === false
          ? null
          : inStore.stock
        : inCart?.stock ?? null;
    return {
      id: productId,
      name,
      price: Math.round(Number(price) * 100) / 100,
      sku: seen?.sku || inCatalog?.sku || inStore?.sku || inCart?.sku || undefined,
      unit: seen?.unit || inCatalog?.unit || inStore?.unit || inCart?.unit || 'dona',
      step: Number(seen?.step ?? inCatalog?.quantity_step ?? inCart?.step ?? 1),
      min: Number(seen?.min ?? inCatalog?.min_quantity ?? inCart?.min ?? 1),
      stock: known === null ? null : Math.max(0, known - queuedQuantity(posOutbox, productId)),
      inStock: seen?.inStock ?? inCatalog?.in_stock ?? true,
    };
  };

  const putInCart = (product: SellableProduct, qty: number): boolean => {
    const { cart, error } = setCartQuantity(posCartRef.current, product, qty);
    if (error) {
      showToast(error, 'inventory_2');
      return false;
    }
    commitCart(cart);
    return true;
  };

  const addPosCartItem: AppContextValue['addPosCartItem'] = (productId, seen) => {
    const id = String(productId);
    const product = sellable(id, seen);
    if (!product) return false;
    if (seen) {
      // The server has just answered about this product: later "+" presses use the same numbers.
      setPosCatalog((prev) =>
        prev.map((p) =>
          String(p.id) === id
            ? {
                ...p,
                price: seen.price ?? p.price,
                stock_qty: seen.stock !== undefined ? seen.stock : p.stock_qty,
                in_stock: seen.inStock ?? p.in_stock,
              }
            : p
        )
      );
    }
    const current = posCartRef.current.find((item) => item.productId === id)?.qty;
    return putInCart(product, nextQuantity(current, product));
  };

  const setPosCartQty: AppContextValue['setPosCartQty'] = (productId, qty) => {
    const product = sellable(productId);
    return product ? putInCart(product, qty) : false;
  };

  const updatePosCartQty: AppContextValue['updatePosCartQty'] = (productId, direction) => {
    if (direction > 0) {
      addPosCartItem(productId);
      return;
    }
    const item = posCartRef.current.find((line) => line.productId === productId);
    const product = sellable(productId);
    if (!item || !product) return;
    const qty = previousQuantity(item.qty, product);
    // Taking away is always allowed, also when the stock has shrunk below the cart meanwhile.
    commitCart(
      qty > 0
        ? posCartRef.current.map((line) => (line.productId === productId ? { ...line, qty } : line))
        : posCartRef.current.filter((line) => line.productId !== productId)
    );
  };

  const removePosCartItem: AppContextValue['removePosCartItem'] = (productId) => {
    commitCart(posCartRef.current.filter((item) => item.productId !== productId));
  };

  const clearPosCart: AppContextValue['clearPosCart'] = () => {
    setPosCart([]);
    setPosDiscount(0);
    setPosOrderNote('');
  };

  const posCheckoutDraftRef = useRef(posCheckoutDraft);
  posCheckoutDraftRef.current = posCheckoutDraft;
  const updatePosCheckoutDraft: AppContextValue['updatePosCheckoutDraft'] = (updates) => {
    posCheckoutDraftRef.current = { ...posCheckoutDraftRef.current, ...updates };
    setPosCheckoutDraft(posCheckoutDraftRef.current);
  };

  const finishPosCheckout = () => {
    saleAttemptRef.current = null;
    commitCart([]);
    setPosDiscount(0);
    setPosOrderNote('');
    // The next sale starts without a customer: a forgotten debtor must not receive it.
    posCheckoutDraftRef.current = emptyCheckoutDraft();
    setPosCheckoutDraft(posCheckoutDraftRef.current);
  };

  // A repeated attempt of the same sale keeps its offline_id, so the server never writes it twice.
  const saleAttemptRef = useRef<{ content: string; payload: PosSaleRequestDto } | null>(null);
  const saleInFlightRef = useRef(false);

  const completePosCheckoutSale: AppContextValue['completePosCheckoutSale'] = async (params) => {
    if (saleInFlightRef.current) return null;
    saleInFlightRef.current = true;
    try {
      return await submitPosSale(params);
    } finally {
      saleInFlightRef.current = false;
    }
  };

  const submitPosSale: AppContextValue['completePosCheckoutSale'] = async (params) => {
    const cart = posCartRef.current;
    const storeId = selectedStoreId;
    if (cart.length === 0 || !storeId) return null;
    if (!posCurrentShift?.is_open) {
      showToast('Avval kassa smenasini oching', 'warning');
      return null;
    }
    for (const item of cart) {
      const product = sellable(item.productId);
      const problem = product ? quantityError(product, item.qty) : `${item.name}: mahsulot topilmadi`;
      if (problem) {
        showToast(problem, 'inventory_2');
        return null;
      }
    }

    const draft = posCheckoutDraftRef.current;
    const { subtotal, discount: effectiveDiscount, total: finalTotal } = cartTotals(cart, posDiscount);

    let mode: 'cash' | 'card' | 'mix' | 'debt' = 'cash';
    let cashReceived = params?.cashReceived;
    let cashAmount = params?.cashAmount;
    let cardAmount = params?.cardAmount;

    if (draft.paymentChannel === 'cash') {
      cashReceived = params?.cashReceived ?? finalTotal;
    } else if (draft.paymentChannel === 'card' || draft.paymentChannel === 'online') {
      mode = 'card';
    } else if (draft.paymentChannel === 'mix') {
      mode = 'mix';
      cashAmount = params?.cashAmount ?? draft.mixCashAmount;
      cardAmount = params?.cardAmount ?? draft.mixCardAmount;
    } else {
      const initialPaid = Math.min(finalTotal, Math.max(0, draft.initialPaid));
      mode = initialPaid > 0 ? 'mix' : 'debt';
      cashAmount = draft.initialPayMethod === 'Karta' ? 0 : initialPaid;
      cardAmount = draft.initialPayMethod === 'Karta' ? initialPaid : 0;
    }

    const needsDebtor =
      mode === 'debt' || (mode === 'mix' && (cashAmount || 0) + (cardAmount || 0) < finalTotal);
    let debtorIdNum: number | null = null;
    const customerName = draft.newDebtor?.fullName ?? params?.debtorName;
    if (needsDebtor) {
      if (draft.newDebtor) {
        try {
          const created = await debtsApi.createDebtor(storeId, buildCreateDebtorPayload(draft.newDebtor));
          debtorIdNum = created.id;
          // From now on this is an existing customer: a second attempt must not create another one.
          updatePosCheckoutDraft({
            newDebtor: null,
            debtorId: String(created.id),
            debtorStoreId: storeId,
          });
        } catch (err) {
          showToast(getReadableErrorMessage(err, 'Qarzdor yaratishda xatolik'), 'error');
          return null;
        }
      } else if (draft.debtorId && draft.debtorStoreId === storeId) {
        debtorIdNum = Number(draft.debtorId);
      }
      if (!debtorIdNum) {
        showToast('Nasiya uchun qarzdor tanlang', 'warning');
        return null;
      }
    }

    let salePayload: PosSaleRequestDto;
    try {
      const built = buildPosCheckoutPayload({
        offlineId: `pos-${storeId}-${Date.now()}-${generateIdempotencyKey().slice(0, 12)}`,
        shiftId: posCurrentShift.id,
        items: cart.map((i) => ({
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
        soldAt: new Date().toISOString(),
        dueDate: draft.dueIsoDate || null,
        debtNote: draft.debtNote,
        sendSms: draft.sendSms,
        cardChannel: draft.paymentChannel === 'card' ? 'terminal' : draft.cardChannel,
      });
      const content = JSON.stringify({ ...built, offline_id: '', sold_at: '' });
      if (saleAttemptRef.current?.content !== content) {
        saleAttemptRef.current = { content, payload: built };
      }
      salePayload = saleAttemptRef.current.payload;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'To‘lov ma’lumotlari noto‘g‘ri', 'warning');
      return null;
    }

    try {
      const created = await posApi.createSale(storeId, salePayload);
      const debtPortion = Math.max(0, Math.round((finalTotal - salePayload.paid_amount) * 100) / 100);
      const tx: PosTransaction = {
        id: String(created.id),
        receiptNumber: created.receipt_number,
        storeId,
        cashierName: posCurrentShift.cashier_name || ownerProfile.shortName || 'Kassir',
        customerName: debtorIdNum ? customerName || 'Mijoz' : 'Zal mijozi',
        debtorId: debtorIdNum,
        linkedNasiyaId: debtorIdNum ? String(debtorIdNum) : undefined,
        paymentMethod: mapPosPaymentMethodLabelUz(salePayload.payment_method, salePayload.card_channel),
        rawPaymentMethod: salePayload.payment_method,
        subtotalAmount: subtotal,
        discountAmount: effectiveDiscount,
        totalAmount: created.total_amount,
        cashReceived: salePayload.paid_amount,
        changeGiven: created.change_amount,
        cashAmount: salePayload.cash_amount ?? 0,
        cardAmount: salePayload.card_amount ?? 0,
        debtAmount: debtorIdNum ? debtPortion : 0,
        shiftId: posCurrentShift.id,
        offlineId: salePayload.offline_id,
        initialPaidAmount: draft.paymentChannel === 'nasiya' ? salePayload.paid_amount : undefined,
        nasiyaRemainingAmount: draft.paymentChannel === 'nasiya' ? debtPortion : undefined,
        nasiyaDueDateLabel: salePayload.debt_due_date
          ? formatDateShort(salePayload.debt_due_date)
          : undefined,
        debtNote: salePayload.debt_note,
        timeLabel: formatDateTime(created.sold_at),
        status: 'completed',
        itemsCount: cart.length,
        items: [...cart],
      };

      dispatchNasiyaPos({
        type: 'SET_POS_TRANSACTIONS',
        payload: [tx, ...posTransactions],
      });
      setSelectedPosTransactionId(tx.id);
      finishPosCheckout();
      void refreshPosState(storeId);
      void syncPosCatalog(storeId);
      if (debtorIdNum) {
        void refreshDebtors(storeId);
      }
      showToast(`Chek ${tx.receiptNumber} yakunlandi`, 'receipt_long');
      return tx;
    } catch (err: unknown) {
      if (!isUnconfirmedSaleError(err)) {
        showToast(getReadableErrorMessage(err, 'Sotuvni saqlab bo‘lmadi'), 'error');
        return null;
      }
      const saved = addToPosOutbox(storeId, {
        offline_id: salePayload.offline_id,
        store_id: Number(storeId),
        payload: salePayload,
        created_at: salePayload.sold_at,
        last_error: null,
      });
      if (!saved) {
        showToast(
          'Savdo SAQLANMADI: internet yo‘q va brauzer xotirasiga yozib bo‘lmadi. Savatcha joyida qoldi.',
          'error'
        );
        return null;
      }
      setPosOutbox(loadPosOutbox(storeId));
      finishPosCheckout();
      showToast('Serverdan javob kelmadi. Savdo shu qurilmada navbatga saqlandi.', 'cloud_queue');
      navigate('pos');
      return null;
    }
  };

  const closePosShiftWithZReport: AppContextValue['closePosShiftWithZReport'] = async (payload) => {
    const shiftId = payload.shiftId ?? (posCurrentShift?.is_open ? posCurrentShift.id : undefined);
    if (!shiftId) return null;
    try {
      // A sale still waiting on this device belongs to this shift and could not be sent after closing.
      await flushPosOutbox(payload.storeId);
      const waiting = loadPosOutbox(payload.storeId).filter(
        (entry) => entry.payload.shift_id === shiftId
      ).length;
      if (waiting > 0) {
        showToast(`Avval navbatdagi ${waiting} ta chekni yuboring, keyin smenani yoping`, 'warning');
        return null;
      }
      const body = buildCloseShiftPayload({
        actualCash: payload.actualCash,
        expectedCash: payload.expectedCash,
        note: payload.note,
      });
      const closed = await posApi.closeShift(payload.storeId, shiftId, body);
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
        totalRevenue: shiftNetTurnover(closed),
        cashRevenue: closed.cash_revenue ?? 0,
        cardRevenue: (closed.card_revenue ?? 0) - (closed.card_qr_amount ?? 0),
        onlineRevenue: closed.card_qr_amount ?? 0,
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
      // Sales may have come in meanwhile: show the amount the server has now.
      void refreshPosState(payload.storeId);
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

  /** O‘tgan sanali reja nechta qarz yaratishini ko‘rsatib so‘raydi; qarz bo‘lmasa so‘ramaydi. */
  const confirmOverduePlan = async (
    sid: string,
    query: Parameters<typeof expensesApi.previewRecurringExpense>[1],
    autoCreate: boolean
  ): Promise<{ proceed: boolean; overdue: boolean }> => {
    const preview = await expensesApi.previewRecurringExpense(sid, query);
    if (!preview.overdue_count) return { proceed: true, overdue: false };
    const proceed = await askConfirm({
      title: 'Bu sana muddati o‘tgan qarz yaratadi',
      rows: [
        { label: 'Qarzlar soni', value: `${preview.overdue_count} ta` },
        { label: 'Jami summa', value: `${formatSum(preview.overdue_total)} so‘m` },
        { label: 'Davr', value: `${preview.first_due_date} dan ${preview.last_due_date} gacha` },
      ],
      text: autoCreate
        ? 'Avtomatik yaratish yoqilgan: bu qarzlar xarajat sifatida o‘zi yoziladi.'
        : 'Bu davrlar to‘lanmagan qarz bo‘lib ko‘rinadi.',
      confirmLabel: 'Ha, yaratilsin',
      cancelLabel: 'Sanani o‘zgartirish',
    });
    return { proceed, overdue: true };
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
      const withPlan = Boolean(expense.isRecurring || expense.createTemplateOnly);
      const planStart = expense.recurringNextDueDate || expenseDate;
      let confirmOverdue = false;
      if (withPlan) {
        // Xarajat yozilishidan oldin: reja rad etilsa yarim saqlangan yozuv qolmasin.
        const { proceed, overdue } = await confirmOverduePlan(
          sid,
          {
            title: expense.title,
            ...(catId ? { category_id: catId } : {}),
            amount: expense.amount,
            frequency: expense.recurringCycle || 'monthly',
            next_due_date: planStart,
            ...(expense.recurringEndDate ? { end_date: expense.recurringEndDate } : {}),
          },
          expense.recurringAutoCreate ?? true
        );
        if (!proceed) return null;
        confirmOverdue = overdue;
      }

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

      if (withPlan) {
        const recDto = await expensesApi.createRecurringExpense(sid, {
          title: expense.title,
          amount: expense.amount,
          category_id: catId,
          payment_method: paymentMethod,
          frequency: expense.recurringCycle || 'monthly',
          next_due_date: planStart,
          end_date: expense.recurringEndDate || null,
          auto_create: expense.recurringAutoCreate ?? true,
          note: expense.note ? expense.note.trim() : null,
          ...(confirmOverdue ? { confirm_overdue: true } : {}),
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

  /** Server qarz paydo bo‘lishini aytsa, ko‘rsatib so‘raydi va tasdiq bilan qayta yuboradi. */
  const patchRecurring = async (
    sid: string,
    item: RecurringExpense,
    body: Parameters<typeof expensesApi.updateRecurringExpense>[2]
  ): Promise<RecurringExpenseDto | null> => {
    const ident = Number(item.id);
    try {
      return await expensesApi.updateRecurringExpense(sid, ident, body);
    } catch (err) {
      if (!(err instanceof ApiClientError) || err.code !== 'RECURRING_OVERDUE_NOT_CONFIRMED') throw err;
      const endDate = body.clear_end_date ? null : body.end_date ?? item.endDateIso;
      const { proceed } = await confirmOverduePlan(
        sid,
        {
          recurring_id: ident,
          amount: Number(body.amount ?? item.amount),
          frequency: body.frequency ?? item.cycle,
          next_due_date: body.next_due_date ?? item.nextDueDateIso,
          ...(endDate ? { end_date: endDate } : {}),
        },
        body.auto_create ?? item.autoCreate
      );
      if (!proceed) return null;
      return expensesApi.updateRecurringExpense(sid, ident, { ...body, confirm_overdue: true });
    }
  };

  const toggleRecurringExpenseActive: AppContextValue['toggleRecurringExpenseActive'] = async (
    recurringId
  ) => {
    if (!selectedStoreId) return;
    const item = recurringExpenses.find((r) => r.id === recurringId);
    if (!item) return;
    try {
      const updated = await patchRecurring(selectedStoreId, item, { is_active: !item.isActive });
      if (!updated) return;
      await refreshExpenses(selectedStoreId);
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
      const item = recurringExpenses.find((r) => r.id === recurringId);
      if (!item || !(await patchRecurring(selectedStoreId, item, body))) return false;
      await refreshExpenses(selectedStoreId);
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
      let saved = created;
      let imageError: unknown = null;
      if (item.imageFile) {
        try {
          saved = await warehouseApi.uploadProductImage(sid, created.id, item.imageFile);
        } catch (err) {
          imageError = err;
        }
      }
      const mapped = mapWarehouseProductDto(saved, sid);
      setWarehouseItems((prev) => [mapped, ...prev]);
      if (imageError) {
        showToast(
          `${mapped.name} qo‘shildi, lekin rasm saqlanmadi: ${getReadableErrorMessage(imageError, 'qayta yuklang')}`,
          'error'
        );
      } else {
        showToast(`${mapped.name} omborga qo‘shildi`, 'inventory_2');
      }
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
      warehouseItems.find((w) => w.id === itemId && w.storeId === storeId);
    // Ombor elementi ID si mahsulot ID si emas: topilmasa boshqa mahsulotga yozilmaydi.
    if (!existing) return null;

    const storeCatalogProducts = products.filter((p) => p.storeId === storeId);
    const localResolved = singleLinkedProductId(existing, storeCatalogProducts);
    if (localResolved) return localResolved;

    try {
      const link = directLinkFromInsights(await warehouseApi.getItemInsights(storeId, existing.id));
      if (link) return link.productId;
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
      const fields = {
        ...(updates.name !== undefined ? { name: updates.name } : {}),
        ...(updates.barcode !== undefined ? { barcode: updates.barcode || null } : {}),
        ...(updates.sku !== undefined ? { sku: updates.sku || null } : {}),
        ...(updates.quantity !== undefined
          ? { stock_qty: updates.quantity, expected_stock_qty: updates.expectedQuantity }
          : {}),
        ...(updates.minQuantity !== undefined ? { min_stock_alert: updates.minQuantity } : {}),
        ...(updates.costPrice !== undefined
          ? { cost_price: updates.costPrice }
          : updates.lastUnitPrice !== undefined
          ? { cost_price: updates.lastUnitPrice }
          : {}),
        ...(updates.sellingPrice !== undefined ? { selling_price: updates.sellingPrice } : {}),
        ...(updates.unit !== undefined ? { unit: unitMap[updates.unit] } : {}),
      };
      if (Object.keys(fields).length > 0) {
        await warehouseApi.updateProduct(selectedStoreId, targetProductId, fields);
      }
      if (updates.imageFile) {
        try {
          await warehouseApi.uploadProductImage(selectedStoreId, targetProductId, updates.imageFile);
        } catch (err) {
          showToast(
            `${Object.keys(fields).length > 0 ? 'Ma’lumotlar saqlandi, lekin rasm saqlanmadi' : 'Rasm saqlanmadi'}: ${getReadableErrorMessage(err, 'qayta yuklang')}`,
            'error'
          );
          await refreshWarehouse(selectedStoreId);
          return false;
        }
      }
      await refreshWarehouse(selectedStoreId);
      showToast('Ombor mahsuloti yangilandi', 'task_alt');
      return true;
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Ombor mahsulotini yangilab bo‘lmadi'), 'error');
      // Qoldiq shu orada o‘zgargan bo‘lsa, ekran yangisini ko‘rsatsin.
      if (updates.quantity !== undefined) await refreshWarehouse(selectedStoreId);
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
    const name =
      params.staffName || staffMembers.find((s) => s.id === String(params.staffId))?.fullName || '—';
    const confirmed = await askConfirm({
      title: 'Oylik to‘lovini tasdiqlang',
      rows: [
        { label: 'Xodim', value: name },
        { label: 'Davr', value: params.period },
        { label: 'Summa', value: `${formatSum(params.amount)} so‘m` },
        {
          label: 'To‘lov usuli',
          value: { cash: 'Naqd pul', card: 'Karta', bank_transfer: 'Hisob raqam' }[params.method],
        },
      ],
      confirmLabel: 'To‘lash',
    });
    if (!confirmed) return false;
    try {
      await staffApi.payPayroll(selectedStoreId, {
        staff_id: params.staffId,
        amount: params.amount,
        payment_method: params.method,
        period: params.period,
        note: params.note || null,
        ...(params.voucherNumber ? { voucher_number: params.voucherNumber } : {}),
        ...(params.receiptUrl ? { receipt_url: params.receiptUrl } : {}),
      }, params.idempotencyKey);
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

  const sendDebtReminder: AppContextValue['sendDebtReminder'] = async (payload) => {
    try {
      const { debtor } = await debtsApi.getDebtorDetail(payload.storeId, Number(payload.debtorId), { limit: 1 });
      const reminder = debtReminder(payload.channel, {
        name: debtor.full_name || 'mijoz',
        phone: debtor.phone || '',
        storeName: stores.find((s) => s.id === payload.storeId)?.name || '',
        remaining: payload.remaining ?? debtor.total_debt,
        dueDate: payload.dueDate ?? debtor.nearest_due_date,
      });
      if (!reminder) {
        showToast('Mijozning telefon raqami yo‘q', 'warning');
        return;
      }
      if (payload.channel === 'sms') {
        window.location.href = reminder.url;
        showToast('SMS matni tayyor. Uni telefoningizdagi SMS ilovasidan yuboring', 'sms');
        return;
      }
      await navigator.clipboard?.writeText(reminder.text).catch(() => undefined);
      window.location.href = reminder.url;
      showToast('Eslatma matni nusxalandi. Uni Telegram suhbatiga qo‘yib yuboring', 'send');
    } catch (err) {
      showToast(getReadableErrorMessage(err, 'Eslatmani tayyorlab bo‘lmadi'), 'error');
    }
  };

  const recordRecurringExpensePayment: AppContextValue['recordRecurringExpensePayment'] = async (
    payload
  ) => {
    const rec = recurringExpenses.find((r) => r.id === payload.recurringId);
    const sid = rec?.storeId || selectedStoreId;
    const numericId = Number(payload.recurringId);
    if (!sid || !Number.isFinite(numericId) || numericId <= 0) return null;

    try {
      const result = await expensesApi.payRecurring(
        sid,
        numericId,
        payload.dueDateIso?.slice(0, 10)
      );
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
      const config = {
        salary_type: params.salaryType || 'fixed',
        fixed_amount: params.newSalary,
        sales_percent: params.salesPercent ?? 0,
        payment_day: params.paymentDay,
        include_online_orders: Boolean(params.includeOnlineOrders),
        ...(params.effectiveFromIso ? { effective_from: params.effectiveFromIso } : {}),
      };
      const { later_configs: later = [] } = await staffApi.updateSalaryConfig(sid, staffIdNum, config);
      // Keyingi oyga avval kiritilgan maosh o‘sha oydan yana kuchga kiradi: sotuvchi buni bilsin.
      if (
        later.length > 0 &&
        (await askConfirm({
          title: 'Keyingi oylar uchun boshqa maosh kiritilgan',
          rows: later.map((c) => ({
            label: `${c.effective_from} dan`,
            value:
              [
                c.salary_type !== 'percent' && `${formatSum(c.fixed_amount)} so‘m`,
                c.salary_type !== 'fixed' && `${c.sales_percent}%`,
              ]
                .filter(Boolean)
                .join(' + '),
          })),
          text: 'Yangi maosh saqlandi, lekin yuqoridagi sanadan eski qiymat qaytadan amal qiladi. Ularni ham yangi maoshga almashtiraymi?',
          confirmLabel: 'Almashtirish',
          cancelLabel: 'Qoldirish',
        }))
      ) {
        await staffApi.updateSalaryConfig(sid, staffIdNum, { ...config, replace_later: true });
      }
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
    if (!invoiceId) {
      showToast('Qaysi nakladnoy uchun to‘lanayotganini tanlang.', 'error');
      return false;
    }
    try {
      await paySupplierInvoice(invoiceId, amount, method, note);
      return true;
    } catch {
      return false;
    }
  };

  const needsTelegramStatus = screen === 'telegram-bot' || screen === 'store-notifications';
  const needsStoreDetail =
    screen === 'store-detail' ||
    screen === 'working-hours' ||
    screen === 'gallery';
  // Do‘konlar ro‘yxati kelmaguncha tafsilotni yozadigan joy yo‘q.
  const selectedStoreLoaded = stores.some((s) => s.id === selectedStoreId);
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
    screen === 'pos-shifts' ||
    screen === 'pos-shift-detail' ||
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

  // Hydrate Telegram bot status when opening Telegram or Store Notifications screen
  useEffect(() => {
    if (needsTelegramStatus && isAuthenticated && apiConfig.getAccessToken()) {
      void refreshTelegramStatus();
    }
  }, [needsTelegramStatus, isAuthenticated, refreshTelegramStatus]);

  // Hydrate real store detail & working hours when opening Store Detail / Working Hours / Gallery screens
  useEffect(() => {
    if (!needsStoreDetail || !selectedStoreLoaded || !isAuthenticated || !apiConfig.getAccessToken()) {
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

    if (screen === 'store-detail') {
      // Yorliqdagi sonlar shu sahifaning o‘zida yuklanadi: yangilangandan keyin 0 bo‘lib qolmasin.
      const patchStore = (patch: Partial<Store>) => {
        if (cancelled) return;
        setStores((prev) => prev.map((s) => (s.id === selectedStoreId ? { ...s, ...patch } : s)));
      };
      const year = Number(getTashkentTodayIso().slice(0, 4));
      void refreshWarehouse(selectedStoreId);
      void refreshPosState(selectedStoreId);
      storesApi
        .getStoreDetail(selectedStoreId, 'month')
        .then((detail) => patchStore({ monthlyExpenses: detail.summary?.today_expenses_total ?? 0 }))
        .catch(() => {});
      financeAnalyticsApi
        .getSettlements(selectedStoreId, year, 'all')
        .then((dash) =>
          patchStore({
            pendingSettlement:
              dash.all_periods_pending?.total_pending_amount ?? dash.summary?.total_pending_amount ?? 0,
          })
        )
        .catch(() => {});
    }

    storesApi
      .getWorkingHours(selectedStoreId)
      .then((rows) => {
        if (cancelled || !Array.isArray(rows) || rows.length === 0) return;
        const mapped = mapWorkingHoursFromServer(rows);
        const summary = formatWorkingHoursSummary(mapped, tashkentWeekdayIndex());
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
  }, [needsStoreDetail, screen, selectedStoreId, selectedStoreLoaded, isAuthenticated, refreshWarehouse, refreshPosState]);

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
    void flushPosOutbox(selectedStoreId);
  }, [isPosScreen, selectedStoreId, isAuthenticated, refreshPosState, syncPosCatalog, flushPosOutbox]);

  // Sales made without a connection go out by themselves as soon as it is back.
  useEffect(() => {
    if (!isAuthenticated || !selectedStoreId) return;
    const send = () => void flushPosOutbox(selectedStoreId);
    window.addEventListener('online', send);
    return () => window.removeEventListener('online', send);
  }, [isAuthenticated, selectedStoreId, flushPosOutbox]);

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
        storesLoading: storesLoading || (bootstrapLoading && stores.length === 0),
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
        settlementPeriod,
        setSettlementPeriod,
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
        selectedPosShiftId,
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
        recurringSummary,
        askConfirm,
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
        telegramBot,
        warehouseItems,
        suppliers,
        warehouseIntakes,
        warehouseSummary,
        warehouseLoading,
        warehouseError,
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
        discardPosOutboxEntry,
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
        addPosCartItem,
        updatePosCartQty,
        setPosCartQty,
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
        updateStaffSalary,
        removeStaffMember,
        saveStaffPermissions,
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
      {confirmState && (
        <ConfirmDialog request={confirmState.request} onAnswer={confirmState.answer} />
      )}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
