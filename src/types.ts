export type ScreenId =
  | 'login'
  | 'dashboard'
  | 'stores'
  | 'store-detail'
  | 'working-hours'
  | 'gallery'
  | 'store-logo'
  | 'qr-code'
  | 'products'
  | 'add-product'
  | 'edit-product'
  | 'orders'
  | 'order-detail'
  | 'global-analytics'
  | 'store-analytics'
  | 'nasiya'
  | 'pos'
  | 'expenses'
  | 'settlements'
  | 'staff'
  | 'reviews'
  | 'edit-store'
  | 'profile'
  | 'warehouse'
  | 'warehouse-product'
  | 'suppliers'
  | 'warehouse-intake'
  | 'owner-profile'
  | 'settlement-detail'
  | 'unsettled-orders'
  | 'store-financials'
  | 'sms-dashboard'
  | 'sms-recipients'
  | 'sms-history'
  | 'sms-detail'
  | 'sms-templates'
  | 'sms-billing'
  | 'staff-roles'
  | 'custom-role-editor'
  | 'salary-settings'
  | 'payroll'
  | 'salary-payment'
  | 'salary-payment-history'
  | 'staff-audit'
  | 'store-notifications'
  | 'telegram-bot'
  | 'staff-profile'
  | 'staff-invite'
  | 'staff-invitation'
  | 'staff-offer-preview'
  | 'add-expense'
  | 'expense-categories'
  | 'expense-detail'
  | 'recurring-expenses'
  | 'expense-analytics'
  | 'debtor-profile'
  | 'debt-detail'
  | 'add-debt'
  | 'repay-debt'
  | 'debt-repayment-receipt'
  | 'debt-calendar'
  | 'debt-disputes'
  | 'pos-history'
  | 'pos-shift'
  | 'pos-analytics'
  | 'pos-transaction-detail'
  | 'pos-scanner'
  | 'pos-search'
  | 'pos-cart'
  | 'pos-checkout'
  | 'pos-cash'
  | 'pos-card-payment'
  | 'pos-payment-qr'
  | 'pos-receipt'
  | 'pos-nasiya-setup'
  | 'pos-debtor-search'
  | 'pos-new-debtor'
  | 'pos-nasiya-confirm'
  | 'profit-loss'
  | 'change-password'
  | 'master-catalog'
  | 'expense-obligations'
  | 'warehouse-insights';

export type Language = 'uz' | 'ru' | 'en';

export type OrderStatus =
  | 'pending'
  | 'preparing'
  | 'ready'
  | 'delivering'
  | 'delivered'
  | 'cancelled';

export interface DaySchedule {
  key: string;
  short: string;
  label: string;
  isOpen: boolean;
  openTime: string;
  closeTime: string;
  breakTime?: string | null;
}

export interface GalleryPhoto {
  id: string;
  url: string;
  label: string;
  isCover?: boolean;
  /** Set for a picture chosen here that is not on the server yet. */
  file?: File;
  status?: 'pending' | 'approved' | 'rejected';
  rejectionReason?: string | null;
}

export interface Store {
  id: string;
  code: string;
  branchId: string;
  slug: string;
  name: string;
  category: string;
  categoryIcon: string;
  isOpen: boolean;
  isPaused: boolean;
  is247: boolean;
  hoursLabel: string;
  rating: number;
  reviewCount: number;
  address: string;
  landmark: string;
  phone: string;
  description: string;
  coverImage: string;
  logoImage: string;
  mapPreviewImage: string;
  latitude?: number | null;
  longitude?: number | null;
  todayRevenue: number;
  todayOrdersCount: number;
  activeProductsCount?: number;
  lowStockCount?: number;
  avgPrepTime: string;
  nasiyaTotal: number;
  monthlyExpenses: number;
  pendingSettlement: number;
  staffCount: number;
  manualIsOpen?: boolean | null;
  isRestaurant?: boolean;
  workingHours: DaySchedule[];
  gallery: GalleryPhoto[];
}

export interface Product {
  id: string;
  storeId: string;
  sku: string;
  barcode: string;
  mxikCode?: string;
  category: string;
  categoryKey: string;
  categoryId?: number | null;
  menuCategoryId?: number | null;
  subcategory: string;
  unit: 'dona' | 'kg' | 'porsiya' | 'litr';
  saleUnit?: 'piece' | 'kg' | 'liter';
  quantityStep?: number;
  minQuantity?: number;
  name: {
    uz: string;
    ru: string;
    en: string;
  };
  description: {
    uz: string;
    ru: string;
    en: string;
  };
  price: number;
  discountPercent: number;
  finalPrice?: number;
  stock: number;
  inStock?: boolean;
  isAvailable?: boolean;
  isStockTracked?: boolean;
  hasIngredients?: boolean;
  ingredientWarehouseItemIds?: number[];
  threshold: number;
  prepTimeMinutes: number;
  isActive: boolean;
  productType?: 'normal' | 'set';
  availabilityMode?: 'ready' | 'preorder' | 'unavailable' | 'scheduled';
  hasVariations?: boolean;
  variationsCount?: number;
  masterProductId?: number | null;
  moderationStatus?: string;
  rejectionReason?: string | null;
  moderatedAt?: string | null;
  soldCount: number;
  images: string[];
  createdAt: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  storeId: string;
  storeName: string;
  status: OrderStatus;
  statusLabel?: string;
  timeAgoLabel: string;
  createdAt?: string;
  customerName: string;
  customerPhone: string;
  deliveryType: 'delivery' | 'pickup';
  address: string;
  courierName?: string;
  courierEta?: string;
  itemsSummary: string;
  itemCount: number;
  note?: string;
  totalAmount: number;
  paymentMethod: string;
  isPaid: boolean;
  timerLabel?: string;
  cancelReason?: string;
  refundNote?: string;
}

export interface ProductFilterState {
  categories: string[];
  status: 'all' | 'active' | 'inactive';
  stockLevel: 'all' | 'in_stock' | 'low_stock' | 'out_of_stock';
  minPrice: number;
  maxPrice: number;
  discountOnly: boolean;
  sortBy: 'popular' | 'newest' | 'price_asc' | 'price_desc' | 'stock_low' | 'alphabetical';
}

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  time: string;
  unread: boolean;
  targetScreen?: ScreenId;
}

export interface NasiyaPayment {
  id: string;
  receiptNumber?: string;
  amount: number;
  method: 'Naqd' | 'Karta' | 'Click/Payme' | 'Payme' | 'Bank o‘tkazma';
  dateLabel: string;
  cashierName?: string;
  note?: string;
}

export type DebtReason =
  | 'Kassa orqali Nasiya savdosi'
  | 'Qo‘lda kiritilgan qarz'
  | 'Avvalgi davr qoldig‘i'
  | 'Boshqa sabab';

export interface DebtDocument {
  id: string;
  docNumber: string;
  storeId: string;
  debtorId: string;
  title: string;
  reason: DebtReason;
  originPosId?: string;
  originReceiptNumber?: string;
  initialPosTotal?: number;
  initialPosPaid?: number;
  totalAmount: number;
  paidAmount: number;
  issueDateLabel: string;
  dueDateLabel: string;
  dueIsoDate?: string;
  daysOverdue?: number;
  status: 'overdue' | 'due_today' | 'active' | 'closed';
  note?: string;
  smsSent?: boolean;
  smsSentAtLabel?: string;
  payments: NasiyaPayment[];
}

export interface DebtRepaymentReceipt {
  id: string;
  receiptNumber: string;
  storeId: string;
  debtorId: string;
  customerName: string;
  customerPhone: string;
  amountPaid: number;
  method: NasiyaPayment['method'];
  cashierName: string;
  dateLabel: string;
  overdueClosedAmount: number;
  currentClosedAmount: number;
  previousDebt: number;
  remainingDebt: number;
  allocatedDocs: { docNumber: string; appliedAmount: number }[];
  smsSent: boolean;
  note?: string;
}

export interface NasiyaRecord {
  id: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  customerAddress?: string;
  telegramHandle?: string;
  disciplineScore?: number;
  creditLimit?: number | null;
  totalDebt: number;
  paidAmount: number;
  overdueAmount?: number;
  lastTransactionAt?: string | null;
  dueDate: string;
  dueIsoDate?: string;
  dueBucket?: 'overdue' | 'today' | 'upcoming_7d' | 'later' | 'closed';
  status: 'active' | 'overdue' | 'closed';
  itemsNote: string;
  createdAtLabel: string;
  lastReminderLabel?: string;
  payments: NasiyaPayment[];
  documents?: DebtDocument[];
}

export interface PosReceiptItem {
  productId: string;
  saleItemId?: number;
  name: string;
  qty: number;
  refundedQty?: number;
  unitPrice: number;
  discountAmount?: number;
  totalPrice?: number;
  finalPrice?: number;
  sku?: string;
}

export interface PosTransaction {
  id: string;
  receiptNumber: string;
  storeId: string;
  cashierName: string;
  cashierCode?: string;
  customerName: string;
  customerPhone?: string;
  debtorId?: number | null;
  paymentMethod: 'Naqd' | 'Uzcard / Humo' | 'Click / Payme' | 'Aralash' | 'Nasiya';
  rawPaymentMethod?: string;
  subtotalAmount?: number;
  totalAmount: number;
  timeLabel: string;
  dateBucket?: 'today' | 'yesterday' | 'week' | 'month';
  hourBucket?: number;
  status?: 'completed' | 'refunded' | 'partial_refund';
  itemsCount?: number;
  shiftId?: number | null;
  offlineId?: string | null;
  cashReceived?: number;
  changeGiven?: number;
  cashAmount?: number;
  cardAmount?: number;
  debtAmount?: number;
  netAmount?: number;
  unallocatedAmount?: number;
  paymentDataComplete?: boolean;
  totalsReconciliationRequired?: boolean;
  initialPaidAmount?: number;
  nasiyaRemainingAmount?: number;
  nasiyaDueDateLabel?: string;
  refundedAmount?: number;
  refundReason?: string;
  refundedAtLabel?: string;
  refundedProductIds?: string[];
  terminalRrn?: string;
  terminalCardMask?: string;
  fiscalSign?: string;
  fiscalModule?: string;
  linkedNasiyaId?: string;
  discountAmount?: number;
  note?: string;
  items: PosReceiptItem[];
}

export interface PosNewDebtorDraft {
  fullName: string;
  phone: string;
  secondaryPhone?: string;
  address?: string;
  creditLimit?: number | null;
  note?: string;
}

export interface PosCheckoutDraft {
  paymentChannel: 'cash' | 'card' | 'online' | 'mix' | 'nasiya';
  cardSubTab: 'pos' | 'qr';
  mixCashAmount: number;
  mixCardAmount: number;
  initialPaid: number;
  initialPayMethod: 'Naqd' | 'Karta';
  dueDateLabel: string;
  dueIsoDate: string;
  debtorId: string | null;
  newDebtor: PosNewDebtorDraft | null;
  debtNote: string;
  sendSms: boolean;
}

export interface PosDrawerMovement {
  id: string;
  storeId: string;
  type: 'cash_in' | 'encashment' | 'refund_out' | 'nasiya_cash_in';
  amount: number;
  reason: string;
  actorName: string;
  timeLabel: string;
}

export interface PosShiftSession {
  storeId: string;
  shiftNumber: number;
  registerName: string;
  openedAtLabel: string;
  openedBy: string;
  openingFloat: number;
  movements: PosDrawerMovement[];
  lastZReportNumber?: string;
  lastZReportAt?: string;
}

export interface ZReportRecord {
  id: string;
  reportNumber: string;
  storeId: string;
  shiftNumber: number;
  closedBy: string;
  closedAtLabel: string;
  expectedCash: number;
  countedCash: number;
  discrepancy: number;
  totalRevenue: number;
  cashRevenue: number;
  cardRevenue: number;
  onlineRevenue: number;
  nasiyaRevenue: number;
  refundTotal: number;
  receiptCount: number;
}

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'utilities'
  | 'inventory'
  | 'marketing'
  | 'packaging'
  | 'sms'
  | 'logistics'
  | 'equipment'
  | 'other';

export type ExpensePaymentMethod =
  | 'cash'
  | 'card'
  | 'bank_transfer'
  | 'click'
  | 'payme'
  | 'other';

export type ExpensePaymentStatus = 'paid' | 'unpaid' | 'partial';

export interface ExpensePaymentRecord {
  id: string;
  voucherNumber: string;
  amount: number;
  method: ExpensePaymentMethod;
  dateLabel: string;
  paidByName: string;
  note?: string;
}

export interface ExpenseAuditEntry {
  id: string;
  title: string;
  subtitle: string;
  actorName: string;
  dateLabel: string;
  tone?: 'emerald' | 'amber' | 'slate';
}

export interface ExpenseItem {
  id: string;
  storeId: string;
  title: string;
  category: ExpenseCategory;
  categoryId?: string;
  categoryLabel?: string;
  colorHex?: string;
  amount: number;
  dateLabel: string;
  expenseDateIso: string;
  monthKey?: string;
  paymentMethod: ExpensePaymentMethod | null;
  note?: string;
  voucherNumber?: string;
  status?: ExpensePaymentStatus;
  paidAmount?: number;
  isRecurring?: boolean;
  recurringId?: number | null;
  createdByName?: string;
  createdById?: number | null;
  createdByRole?: string;
  receiptUrl?: string | null;
  createdAtIso?: string;
  updatedAtIso?: string | null;
}

export interface ExpenseCategoryItem {
  id: string;
  key: ExpenseCategory;
  name: string;
  description: string;
  icon: string;
  colorHex: string;
  tone: 'blue' | 'purple' | 'amber' | 'emerald' | 'rose' | 'teal' | 'indigo' | 'slate';
  isSystem: boolean;
  isArchived: boolean;
}

export interface RecurringExpense {
  id: string;
  storeId: string;
  title: string;
  category: ExpenseCategory;
  categoryId: string;
  categoryLabel: string;
  amount: number;
  monthlyEquivalent: number;
  cycle: 'daily' | 'weekly' | 'monthly' | 'yearly';
  cycleLabel: string;
  nextDueDateIso: string;
  nextDueDateLabel: string;
  endDateIso: string | null;
  daysRemaining: number;
  autoCreate: boolean;
  isActive: boolean;
  paymentMethod: ExpensePaymentMethod;
  note?: string | null;
  createdAtIso?: string;
}

export interface ExpenseFilterState {
  categoryIds: string[];
  datePreset: 'all' | 'today' | 'week' | 'month' | 'prev_month' | 'custom';
  startDate: string;
  endDate: string;
  minAmount: string;
  maxAmount: string;
  paymentMethods: ExpensePaymentMethod[];
  recurringFilter: 'all' | 'one_time' | 'recurring';
  createdBy: string;
  sortBy: 'newest' | 'oldest' | 'amount_desc' | 'amount_asc';
}

export type SettlementStatus = 'paid' | 'processing' | 'pending';

export interface SettlementRecord {
  id: string;
  storeId: string;
  referenceCode: string;
  periodLabel: string;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
  status: SettlementStatus;
  bankAccount: string;
  dateLabel: string;
}

export type StaffRole = 'manager' | 'cashier' | 'chef' | 'packer';

export type StaffInvitationStatus =
  | 'pending_acceptance'
  | 'accepted_awaiting_owner'
  | 'approved'
  | 'rejected'
  | 'cancelled';

export interface StaffInvitation {
  id: string;
  storeId: string;
  code: string;
  fullName: string;
  phone: string;
  avatarUrl?: string;
  role: StaffRole;
  roleId?: number;
  customTitle: string;
  monthlySalary: number;
  paymentDay: number;
  startDateLabel: string;
  invitedAtLabel: string;
  expiresAtLabel?: string;
  acceptedAtLabel?: string;
  status: StaffInvitationStatus;
  rawStatus?: string;
  permissionKeys: string[];
  note?: string;
  pinCode?: string;
  rejectionReason?: string;
}

export interface StaffMember {
  id: string;
  userId?: number | null;
  storeId: string;
  fullName: string;
  phone: string;
  role: StaffRole;
  roleId?: number | null;
  customTitle?: string;
  onShift: boolean;
  suspended?: boolean;
  pinCode: string;
  salaryType?: 'fixed' | 'percent' | 'fixed_plus_percent' | null;
  monthlySalary: number;
  joinedLabel: string;
  startDateLabel?: string;
  tenureLabel?: string;
  permissions: string[];
  employeeCode?: string;
  avatarUrl?: string;
  paymentDay?: number | null;
  salaryEffectiveDate?: string;
  cardMasked?: string;
  permissionKeys?: string[];
  customRoleId?: string;
  notifications?: {
    push: boolean;
    sms: boolean;
    telegram: boolean;
  };
  telegramLinked?: boolean;
  totalReceiptsCount?: number;
  lastActiveLabel?: string;
  activeShiftPos?: string;
  shiftElapsedLabel?: string;
}

export interface ReviewItem {
  id: string;
  storeId: string;
  orderNumber: string;
  author: string;
  rating: number;
  dateLabel: string;
  comment: string;
  itemsPurchased: string;
  reply?: string;
  replyDateLabel?: string;
}

export type WarehouseUnit = 'Dona' | 'Kg' | 'Litr' | 'Blok';

export interface WarehouseItem {
  id: string;
  storeId: string;
  name: string;
  unit: WarehouseUnit;
  quantity: number;
  minQuantity: number;
  barcode?: string;
  sku?: string;
  sellingPrice?: number;
  warehouseItemId?: number;
  linkedProductId?: number;
  linkedProductIds?: number[];
  costIsKnown?: boolean;
  isActive?: boolean;
  imageUrl: string;
  lastInvoiceNumber?: string;
  lastSupplierId?: string;
  lastSupplierName?: string;
  lastUnitPrice?: number;
  lastIntakeDateLabel?: string;
  updatedAt: number;
}

export interface Supplier {
  id: string;
  storeId: string;
  name: string;
  phone: string;
  company?: string;
  contactPerson?: string;
  address?: string;
  note?: string;
  isActive?: boolean;
  totalSuppliedAmount?: number;
  totalPaidAmount?: number | null;
  recordedInvoicePaidAmount?: number;
  invoiceDebtAmount?: number;
  debtReconciliationDifference?: number;
  reconciliationRequired?: boolean;
  debtAmount: number;
  lastDeliveryLabel?: string;
}

export interface WarehouseIntake {
  id: string;
  storeId: string;
  invoiceNumber: string;
  supplierId: string;
  supplierName: string;
  supplierPhone?: string | null;
  warehouseItemId: string;
  itemName: string;
  unit: WarehouseUnit;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  paidAmount: number;
  debtAmount: number;
  paymentStatus: 'paid' | 'partially_paid' | 'unpaid' | string;
  paymentMethod?: string | null;
  receivedBy?: string | null;
  note?: string | null;
  reconciliationRequired?: boolean;
  recordedInvoicePaidAmount?: number;
  receivedAtIso?: string;
  dateLabel: string;
  createdAt: number;
}

export interface WarehouseOverviewSummary {
  totalStockValue: number;
  totalInvoicesAmount: number;
  totalPaidToSuppliers: number | null;
  recordedInvoicePaidAmount?: number;
  totalSupplierDebt: number;
  lowStockItemsCount: number;
  reconciliationRequired?: boolean;
  currency: string;
}

export interface OwnerDocument {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  verified: boolean;
  uploadedAt?: string;
}

export interface OwnerProfile {
  fullName: string;
  shortName: string;
  roleTitle: string;
  partnerSince: string;
  avatarUrl: string;
  primaryPhone: string;
  secondaryPhone: string;
  pinfl: string;
  passportNumber: string;
  birthDate: string;
  ageLabel: string;
  email: string;
  legalEntityName: string;
  brandName: string;
  inn: string;
  certificateNumber: string;
  ownershipTitle: string;
  ownershipShare: string;
  legalAddress: string;
  bankName: string;
  bankAccount: string;
  bankMfo: string;
  currency: string;
  contractNumber: string;
  contractExpiry: string;
  documents: OwnerDocument[];
}

export interface SettlementOrderItem {
  id: string;
  orderNumber: string;
  dateLabel: string;
  customerName: string;
  itemsSummary: string;
  grossAmount: number;
  commissionAmount: number;
  netAmount: number;
}

export interface UnsettledOrder {
  id: string;
  storeId: string;
  orderNumber: string;
  dateLabel: string;
  customerName: string;
  status: 'delivering' | 'delivered' | 'accepted';
  auditStatus: 'scheduled' | 'audit';
  grossAmount: number;
  commissionAmount: number;
  logisticsFee: number;
  netAmount: number;
  scheduledPayoutLabel: string;
}

export type SmsChannel = 'sms' | 'telegram' | 'push';
export type SmsDeliveryStatus = 'delivered' | 'failed' | 'pending';
export type SmsRecipientRole = 'debtor' | 'customer' | 'staff' | 'owner';
export type SmsCategory = 'debt' | 'order' | 'staff' | 'cashier';

export interface SmsMessage {
  id: string;
  storeId: string;
  externalId: string;
  channel: SmsChannel;
  provider: string;
  recipientName: string;
  recipientRole: SmsRecipientRole;
  recipientPhone: string;
  maskedPhone: string;
  purposeTitle: string;
  category: SmsCategory;
  referenceCode?: string;
  referenceLabel?: string;
  body: string;
  templateName: string;
  encoding: 'GSM 7-bit (Lotin)' | 'Unicode (Kirill/UTF-16)' | 'UTF-8';
  charCount: number;
  segments: number;
  cost: number;
  status: SmsDeliveryStatus;
  dlrCode: string;
  errorReason?: string;
  dateLabel: string;
  deliveredAtLabel: string;
  cashierName: string;
  createdAt: number;
}

export interface SmsTemplate {
  id: string;
  code: string;
  title: string;
  category: SmsCategory;
  triggerLabel: string;
  recipientLabel: string;
  language: Language;
  isActive: boolean;
  body: string;
}

export interface SmsTransaction {
  id: string;
  type: 'topup' | 'usage';
  title: string;
  subtitle: string;
  amount: number;
  dateLabel: string;
}

export interface SmsBillingSettings {
  balance: number;
  monthlyLimit: number;
  ratePerSegment: number;
  autoTopUpEnabled: boolean;
  autoTopUpThreshold: number;
  autoTopUpAmount: number;
  lowBalanceAlertThreshold: number;
}

export interface PermissionItemDef {
  key: string;
  title: string;
  description: string;
  badge?: string;
  badgeTone?: 'neutral' | 'warning' | 'danger' | 'primary';
  ownerLocked?: boolean;
}

export interface PermissionGroupDef {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  tone?: 'default' | 'primary' | 'danger';
  primaryBadge?: string;
  sensitiveNotice?: string;
  items: PermissionItemDef[];
}

export type RoleTemplateKey = 'manager' | 'cashier' | 'order_operator' | 'stockkeeper' | 'custom';

export interface CustomRole {
  id: string;
  name: string;
  description: string;
  color: 'emerald' | 'blue' | 'purple' | 'amber';
  icon: string;
  baseTemplate: RoleTemplateKey;
  permissionKeys: string[];
  updatedAtLabel: string;
  isSystem?: boolean;
  staffCount?: number;
}

export type PayrollStatus = 'paid' | 'partial' | 'pending';

export interface PayrollRecord {
  id: string;
  storeId: string;
  staffId: string;
  staffName: string;
  staffRoleLabel: string;
  employeeCode: string;
  avatarUrl?: string;
  periodKey: string; // e.g. '2026-12'
  periodLabel: string; // e.g. 'Dekabr 2026'
  baseSalary: number;
  fixedPart?: number;
  bonusPart?: number;
  paidAmount: number;
  remainingAmount?: number;
  salaryConfigured?: boolean;
  isLocked?: boolean;
  status: PayrollStatus;
  scheduledDateLabel: string;
  daysLeftLabel?: string;
  lastPaymentMethod?: 'Naqd' | 'Karta' | 'Hisob raqam';
  lastPaymentDateLabel?: string;
  voucherNumber?: string;
  receiptFileName?: string;
  isNewHire?: boolean;
  startPeriodNote?: string;
}

export interface SalaryChangeAudit {
  id: string;
  staffId: string;
  previousSalary: number;
  newSalary: number;
  effectiveDateLabel: string;
  paymentDay: number;
  reason: string;
  changedBy: string;
  changedAtLabel: string;
}

export type StaffAuditCategory = 'pos' | 'nasiya' | 'debt_payment' | 'expense' | 'inventory' | 'shift';

export interface StaffAuditEvent {
  id: string;
  storeId: string;
  staffId: string;
  category: StaffAuditCategory;
  badgeLabel: string;
  referenceCode: string;
  title: string;
  description: string;
  timeLabel: string;
  dayGroupLabel: string;
  datePeriod: 'today' | 'yesterday' | '7d';
  amountLabel?: string;
  paymentMethodLabel?: string;
  deviceLabel?: string;
  beforeValue?: string;
  afterValue?: string;
  diffLabel?: string;
  metaPrimaryLabel?: string;
  metaPrimaryValue?: string;
}

export type NotificationAudience = 'owner' | 'staff' | 'debtors' | 'customers';

export interface StoreNotificationEvent {
  id: string;
  audience: NotificationAudience;
  title: string;
  targetRoleBadge: string;
  icon: string;
  iconTone: 'primary' | 'tertiary' | 'secondary' | 'danger';
  enabled: boolean;
  channels: {
    push: boolean;
    telegram: boolean;
    sms: boolean;
  };
  previewText: string;
}

export interface StoreNotificationConfig {
  quietHoursEnabled: boolean;
  quietHoursLabel: string;
  frequencyLabel: string;
  dailyLimit: number;
  smsBudgetThresholdPct: number;
  smsBudgetAmount: number;
  events: StoreNotificationEvent[];
}

export interface TelegramBotState {
  botUsername: string;
  botTitle: string;
  linked: boolean;
  verificationCode: string;
  connectedUsername: string;
  connectedAtLabel?: string;
  deepLink?: string;
  expiresInSeconds: number;
}



