export type ScreenId =
  | 'login'
  | 'dashboard'
  | 'stores'
  | 'store-detail'
  | 'working-hours'
  | 'gallery'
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
  | 'profile';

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
  todayRevenue: number;
  todayOrdersCount: number;
  avgPrepTime: string;
  nasiyaTotal: number;
  monthlyExpenses: number;
  pendingSettlement: number;
  staffCount: number;
  workingHours: DaySchedule[];
  gallery: GalleryPhoto[];
}

export interface Product {
  id: string;
  storeId: string;
  sku: string;
  barcode: string;
  category: string;
  categoryKey: string;
  subcategory: string;
  unit: 'dona' | 'kg' | 'porsiya' | 'litr';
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
  stock: number;
  threshold: number;
  prepTimeMinutes: number;
  isActive: boolean;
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
  timeAgoLabel: string;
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
  amount: number;
  method: 'Naqd' | 'Karta' | 'Click/Payme';
  dateLabel: string;
  note?: string;
}

export interface NasiyaRecord {
  id: string;
  storeId: string;
  customerName: string;
  customerPhone: string;
  totalDebt: number;
  paidAmount: number;
  dueDate: string;
  status: 'active' | 'overdue' | 'closed';
  itemsNote: string;
  createdAtLabel: string;
  payments: NasiyaPayment[];
}

export interface PosReceiptItem {
  productId: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface PosTransaction {
  id: string;
  receiptNumber: string;
  storeId: string;
  cashierName: string;
  customerName: string;
  paymentMethod: 'Naqd' | 'Uzcard / Humo' | 'Click / Payme' | 'Nasiya';
  totalAmount: number;
  timeLabel: string;
  items: PosReceiptItem[];
}

export type ExpenseCategory = 'rent' | 'salary' | 'utilities' | 'inventory' | 'other';

export interface ExpenseItem {
  id: string;
  storeId: string;
  title: string;
  category: ExpenseCategory;
  amount: number;
  dateLabel: string;
  paymentMethod: 'Naqd' | 'Hisob raqam' | 'Karta';
  note?: string;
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

export interface StaffMember {
  id: string;
  storeId: string;
  fullName: string;
  phone: string;
  role: StaffRole;
  onShift: boolean;
  pinCode: string;
  monthlySalary: number;
  joinedLabel: string;
  permissions: string[];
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
