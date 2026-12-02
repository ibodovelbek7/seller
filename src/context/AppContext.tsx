import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  INITIAL_EXPENSES,
  INITIAL_NASIYA,
  INITIAL_NOTIFICATIONS,
  INITIAL_ORDERS,
  INITIAL_POS_TRANSACTIONS,
  INITIAL_PRODUCTS,
  INITIAL_REVIEWS,
  INITIAL_SETTLEMENTS,
  INITIAL_STAFF,
  INITIAL_STORES,
} from '../data/seedData';
import {
  DaySchedule,
  ExpenseItem,
  GalleryPhoto,
  Language,
  NasiyaPayment,
  NasiyaRecord,
  NotificationItem,
  Order,
  OrderStatus,
  PosReceiptItem,
  PosTransaction,
  Product,
  ProductFilterState,
  ReviewItem,
  ScreenId,
  SettlementRecord,
  StaffMember,
  Store,
} from '../types';

export const DEFAULT_FILTERS: ProductFilterState = {
  categories: ['all'],
  status: 'all',
  stockLevel: 'all',
  minPrice: 0,
  maxPrice: 150000,
  discountOnly: false,
  sortBy: 'popular',
};

interface ToastState {
  id: number;
  message: string;
  icon: string;
}

interface AppContextValue {
  isAuthenticated: boolean;
  language: Language;
  darkMode: boolean;
  screen: ScreenId;
  history: ScreenId[];
  selectedStoreId: string;
  selectedProductId: string | null;
  selectedOrderId: string | null;
  stores: Store[];
  products: Product[];
  orders: Order[];
  notifications: NotificationItem[];
  nasiyaRecords: NasiyaRecord[];
  expenses: ExpenseItem[];
  posTransactions: PosTransaction[];
  posShiftOpen: Record<string, boolean>;
  settlements: SettlementRecord[];
  staffMembers: StaffMember[];
  reviews: ReviewItem[];
  filters: ProductFilterState;
  quickStockProductId: string | null;
  filterSheetOpen: boolean;
  toast: ToastState | null;
  login: (phone: string, password: string) => boolean;
  logout: () => void;
  setLanguage: (lang: Language) => void;
  toggleDarkMode: () => void;
  navigate: (
    next: ScreenId,
    options?: { storeId?: string; productId?: string; orderId?: string }
  ) => void;
  goBack: () => void;
  selectStore: (storeId: string) => void;
  toggleStorePause: (storeId: string) => void;
  updateStoreInfo: (
    storeId: string,
    updates: Partial<
      Pick<
        Store,
        'name' | 'category' | 'phone' | 'address' | 'landmark' | 'description' | 'coverImage' | 'logoImage'
      >
    >
  ) => void;
  saveStoreWorkingHours: (storeId: string, is247: boolean, workingHours: DaySchedule[]) => void;
  saveStoreGallery: (storeId: string, gallery: GalleryPhoto[]) => void;
  openQuickStock: (productId: string) => void;
  closeQuickStock: () => void;
  updateProductStock: (productId: string, newStock: number, newThreshold?: number) => void;
  toggleProductActive: (productId: string) => void;
  addProduct: (product: Omit<Product, 'id' | 'soldCount' | 'createdAt'>) => void;
  updateProduct: (productId: string, updates: Partial<Product>) => void;
  archiveProduct: (productId: string) => void;
  setFilters: (next: ProductFilterState) => void;
  resetFilters: () => void;
  setFilterSheetOpen: (open: boolean) => void;
  updateOrderStatus: (orderId: string, status: OrderStatus, cancelReason?: string) => void;
  addNasiyaRecord: (
    record: Omit<NasiyaRecord, 'id' | 'paidAmount' | 'status' | 'createdAtLabel' | 'payments'>
  ) => void;
  recordNasiyaPayment: (
    nasiyaId: string,
    amount: number,
    method: NasiyaPayment['method'],
    note?: string
  ) => void;
  togglePosShift: (storeId: string) => void;
  createPosSale: (params: {
    storeId: string;
    customerName: string;
    paymentMethod: PosTransaction['paymentMethod'];
    items: PosReceiptItem[];
  }) => PosTransaction;
  addExpense: (expense: Omit<ExpenseItem, 'id' | 'dateLabel'>) => void;
  deleteExpense: (expenseId: string) => void;
  requestSettlementPayout: (storeId: string, amount: number, bankAccount: string) => void;
  addStaffMember: (member: Omit<StaffMember, 'id' | 'joinedLabel'>) => void;
  toggleStaffShift: (staffId: string) => void;
  updateStaffMember: (staffId: string, updates: Partial<StaffMember>) => void;
  removeStaffMember: (staffId: string) => void;
  replyToReview: (reviewId: string, replyText: string) => void;
  markNotificationsRead: () => void;
  showToast: (message: string, icon?: string) => void;
  resetDemoData: () => void;
}

const STORAGE_KEY = 'olibkel_seller_state_v1';

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const loadSaved = () => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch {
      return null;
    }
  };

  const saved = loadSaved();

  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    saved?.isAuthenticated ?? true
  );
  const [language, setLanguage] = useState<Language>(saved?.language ?? 'uz');
  const [darkMode, setDarkMode] = useState<boolean>(saved?.darkMode ?? false);
  const [screen, setScreen] = useState<ScreenId>(
    saved?.isAuthenticated === false ? 'login' : saved?.screen ?? 'dashboard'
  );
  const [history, setHistory] = useState<ScreenId[]>(['dashboard']);
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    saved?.selectedStoreId ?? 'store-1'
  );
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    saved?.selectedProductId ?? null
  );
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    saved?.selectedOrderId ?? 'ord-1'
  );
  const [stores, setStores] = useState<Store[]>(saved?.stores ?? INITIAL_STORES);
  const [products, setProducts] = useState<Product[]>(saved?.products ?? INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(saved?.orders ?? INITIAL_ORDERS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(
    saved?.notifications ?? INITIAL_NOTIFICATIONS
  );
  const [nasiyaRecords, setNasiyaRecords] = useState<NasiyaRecord[]>(
    saved?.nasiyaRecords ?? INITIAL_NASIYA
  );
  const [expenses, setExpenses] = useState<ExpenseItem[]>(
    saved?.expenses ?? INITIAL_EXPENSES
  );
  const [posTransactions, setPosTransactions] = useState<PosTransaction[]>(
    saved?.posTransactions ?? INITIAL_POS_TRANSACTIONS
  );
  const [posShiftOpen, setPosShiftOpen] = useState<Record<string, boolean>>(
    saved?.posShiftOpen ?? { 'store-1': true, 'store-2': true, 'store-3': true }
  );
  const [settlements, setSettlements] = useState<SettlementRecord[]>(
    saved?.settlements ?? INITIAL_SETTLEMENTS
  );
  const [staffMembers, setStaffMembers] = useState<StaffMember[]>(
    saved?.staffMembers ?? INITIAL_STAFF
  );
  const [reviews, setReviews] = useState<ReviewItem[]>(
    saved?.reviews ?? INITIAL_REVIEWS
  );
  const [filters, setFilters] = useState<ProductFilterState>(DEFAULT_FILTERS);
  const [quickStockProductId, setQuickStockProductId] = useState<string | null>(null);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          isAuthenticated,
          language,
          darkMode,
          screen: screen === 'login' ? 'dashboard' : screen,
          selectedStoreId,
          selectedProductId,
          selectedOrderId,
          stores,
          products,
          orders,
          notifications,
          nasiyaRecords,
          expenses,
          posTransactions,
          posShiftOpen,
          settlements,
          staffMembers,
          reviews,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    isAuthenticated,
    language,
    darkMode,
    screen,
    selectedStoreId,
    selectedProductId,
    selectedOrderId,
    stores,
    products,
    orders,
    notifications,
    nasiyaRecords,
    expenses,
    posTransactions,
    posShiftOpen,
    settlements,
    staffMembers,
    reviews,
  ]);

  const showToast = (message: string, icon = 'check_circle') => {
    const id = Date.now();
    setToast({ id, message, icon });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 2600);
  };

  const login = (phone: string, password: string) => {
    const clean = phone.replace(/\D/g, '');
    if (clean.length < 9 || password.trim().length < 4) {
      return false;
    }
    setIsAuthenticated(true);
    setScreen('dashboard');
    setHistory(['dashboard']);
    showToast('Xush kelibsiz, Ruslan aka!', 'verified_user');
    return true;
  };

  const logout = () => {
    setIsAuthenticated(false);
    setScreen('login');
    setHistory(['login']);
  };

  const navigate = (
    next: ScreenId,
    options?: { storeId?: string; productId?: string; orderId?: string }
  ) => {
    if (options?.storeId) {
      setSelectedStoreId(options.storeId);
    }
    if (options?.productId !== undefined) {
      setSelectedProductId(options.productId);
    }
    if (options?.orderId !== undefined) {
      setSelectedOrderId(options.orderId);
    }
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

  const toggleStorePause = (storeId: string) => {
    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        const nextPaused = !s.isPaused;
        showToast(
          nextPaused
            ? `${s.name} vaqtinchalik yopildi`
            : `${s.name} qayta faollashtirildi`,
          nextPaused ? 'pause_circle' : 'play_circle'
        );
        return { ...s, isPaused: nextPaused, isOpen: !nextPaused };
      })
    );
  };

  const updateStoreInfo = (
    storeId: string,
    updates: Partial<
      Pick<
        Store,
        'name' | 'category' | 'phone' | 'address' | 'landmark' | 'description' | 'coverImage' | 'logoImage'
      >
    >
  ) => {
    setStores((prev) => prev.map((s) => (s.id === storeId ? { ...s, ...updates } : s)));
    showToast('Do‘kon ma’lumotlari saqlandi', 'task_alt');
  };

  const saveStoreWorkingHours = (
    storeId: string,
    is247: boolean,
    workingHours: DaySchedule[]
  ) => {
    setStores((prev) =>
      prev.map((s) => {
        if (s.id !== storeId) return s;
        const firstOpen = workingHours.find((d) => d.isOpen);
        const hoursLabel = is247
          ? '24/7 (Kechayu-kunduz)'
          : firstOpen
          ? `${firstOpen.openTime} - ${firstOpen.closeTime}`
          : 'Yopiq';
        return { ...s, is247, workingHours, hoursLabel };
      })
    );
    showToast('Ish vaqtlari muvaffaqiyatli saqlandi', 'task_alt');
  };

  const saveStoreGallery = (storeId: string, gallery: GalleryPhoto[]) => {
    const cover = gallery.find((g) => g.isCover) || gallery[0];
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? { ...s, gallery, coverImage: cover ? cover.url : s.coverImage }
          : s
      )
    );
    showToast('Galereya muvaffaqiyatli saqlandi!', 'task_alt');
  };

  const openQuickStock = (productId: string) => setQuickStockProductId(productId);
  const closeQuickStock = () => setQuickStockProductId(null);

  const updateProductStock = (productId: string, newStock: number, newThreshold?: number) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const threshold = newThreshold !== undefined ? newThreshold : p.threshold;
        const isActive = newStock === 0 ? false : p.isActive || newStock > 0;
        return { ...p, stock: newStock, threshold, isActive };
      })
    );
    setQuickStockProductId(null);
    showToast(`Yangi qoldiq saqlandi: ${newStock} dona`, 'check');
  };

  const toggleProductActive = (productId: string) => {
    setProducts((prev) =>
      prev.map((p) => {
        if (p.id !== productId) return p;
        const nextActive = !p.isActive;
        showToast(
          nextActive ? 'Mahsulot faollashtirildi' : 'Mahsulot savdodan olindi (Nofaol)',
          nextActive ? 'check_circle' : 'pause_circle'
        );
        return { ...p, isActive: nextActive };
      })
    );
  };

  const addProduct = (product: Omit<Product, 'id' | 'soldCount' | 'createdAt'>) => {
    const created: Product = {
      ...product,
      id: `prod-${Date.now()}`,
      soldCount: 0,
      createdAt: Date.now(),
    };
    setProducts((prev) => [created, ...prev]);
    showToast(`${created.name.uz} menyuga qo‘shildi!`, 'add_shopping_cart');
  };

  const updateProduct = (productId: string, updates: Partial<Product>) => {
    setProducts((prev) => prev.map((p) => (p.id === productId ? { ...p, ...updates } : p)));
    showToast('Mahsulot ma’lumotlari saqlandi!', 'task_alt');
  };

  const archiveProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    showToast('Mahsulot arxivlandi va katalogdan olindi', 'archive');
  };

  const resetFilters = () => setFilters(DEFAULT_FILTERS);

  const updateOrderStatus = (
    orderId: string,
    status: OrderStatus,
    cancelReason?: string
  ) => {
    setOrders((prev) =>
      prev.map((o) => {
        if (o.id !== orderId) return o;
        if (status === 'cancelled') {
          return {
            ...o,
            status,
            cancelReason: cancelReason || 'Sabab: Do‘kon tomonidan rad etildi',
            refundNote: o.isPaid
              ? `${o.paymentMethod.split(' ')[0]}: ${o.totalAmount.toLocaleString()} so‘m qaytarildi ✓`
              : undefined,
          };
        }
        return {
          ...o,
          status,
          timerLabel: status === 'preparing' ? '15:00' : o.timerLabel,
          courierName:
            status === 'ready' || status === 'delivering'
              ? o.courierName || 'OlibKel Kuryer'
              : o.courierName,
          courierEta:
            status === 'ready'
              ? 'Kuryer tayinlandi (3 daqiqada keladi)'
              : status === 'delivering'
              ? 'Buyurtma kuryerda — mijozga yo‘lda'
              : o.courierEta,
        };
      })
    );
    const messages: Record<OrderStatus, string> = {
      pending: 'Buyurtma kutilmoqda holatiga o‘tdi',
      preparing: 'Buyurtma qabul qilindi va tayyorlanmoqda',
      ready: 'Buyurtma tayyor deb belgilandi',
      delivering: 'Buyurtma kuryerga topshirildi',
      delivered: 'Buyurtma muvaffaqiyatli yetkazildi',
      cancelled: 'Buyurtma bekor qilindi',
    };
    showToast(messages[status], status === 'cancelled' ? 'cancel' : 'done_all');
  };

  const addNasiyaRecord: AppContextValue['addNasiyaRecord'] = (record) => {
    const newItem: NasiyaRecord = {
      ...record,
      id: `nas-${Date.now()}`,
      paidAmount: 0,
      status: 'active',
      createdAtLabel: 'Bugun',
      payments: [],
    };
    setNasiyaRecords((prev) => [newItem, ...prev]);
    setStores((prev) =>
      prev.map((s) =>
        s.id === record.storeId ? { ...s, nasiyaTotal: s.nasiyaTotal + record.totalDebt } : s
      )
    );
    showToast(`${record.customerName} uchun nasiya yozildi`, 'credit_score');
  };

  const recordNasiyaPayment: AppContextValue['recordNasiyaPayment'] = (
    nasiyaId,
    amount,
    method,
    note
  ) => {
    if (amount <= 0) return;
    let targetStoreId = '';
    let appliedAmount = 0;

    setNasiyaRecords((prev) =>
      prev.map((rec) => {
        if (rec.id !== nasiyaId) return rec;
        targetStoreId = rec.storeId;
        const remaining = Math.max(0, rec.totalDebt - rec.paidAmount);
        appliedAmount = Math.min(remaining, amount);
        const nextPaid = rec.paidAmount + appliedAmount;
        const isClosed = nextPaid >= rec.totalDebt;
        const payment: NasiyaPayment = {
          id: `pay-${Date.now()}`,
          amount: appliedAmount,
          method,
          dateLabel: 'Bugun',
          note,
        };
        return {
          ...rec,
          paidAmount: nextPaid,
          status: isClosed ? 'closed' : rec.status,
          payments: [payment, ...rec.payments],
        };
      })
    );

    if (targetStoreId && appliedAmount > 0) {
      setStores((prev) =>
        prev.map((s) =>
          s.id === targetStoreId
            ? { ...s, nasiyaTotal: Math.max(0, s.nasiyaTotal - appliedAmount) }
            : s
        )
      );
    }
    showToast('Nasiya to‘lovi muvaffaqiyatli qabul qilindi', 'payments');
  };

  const togglePosShift = (storeId: string) => {
    setPosShiftOpen((prev) => {
      const next = !(prev[storeId] ?? true);
      showToast(
        next ? 'Kassa navbatchiligi ochildi' : 'Smena yopildi va Z-hisobot saqlandi',
        next ? 'point_of_sale' : 'lock'
      );
      return { ...prev, [storeId]: next };
    });
  };

  const createPosSale: AppContextValue['createPosSale'] = ({
    storeId,
    customerName,
    paymentMethod,
    items,
  }) => {
    const totalAmount = items.reduce((acc, item) => acc + item.qty * item.unitPrice, 0);
    const activeCashier =
      staffMembers.find((st) => st.storeId === storeId && st.onShift)?.fullName || 'Kassir';
    const receipt: PosTransaction = {
      id: `pos-${Date.now()}`,
      receiptNumber: `#POS-${Math.floor(4100 + Math.random() * 899)}`,
      storeId,
      cashierName: activeCashier,
      customerName: customerName.trim() || 'Zal mijozi',
      paymentMethod,
      totalAmount,
      timeLabel: 'Hozirgina',
      items,
    };

    setPosTransactions((prev) => [receipt, ...prev]);

    setProducts((prev) =>
      prev.map((p) => {
        const sold = items.find((i) => i.productId === p.id);
        if (!sold) return p;
        const nextStock = Math.max(0, p.stock - sold.qty);
        return { ...p, stock: nextStock, soldCount: p.soldCount + sold.qty };
      })
    );

    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? {
              ...s,
              todayRevenue: s.todayRevenue + totalAmount,
              todayOrdersCount: s.todayOrdersCount + 1,
              nasiyaTotal: paymentMethod === 'Nasiya' ? s.nasiyaTotal + totalAmount : s.nasiyaTotal,
            }
          : s
      )
    );

    if (paymentMethod === 'Nasiya') {
      setNasiyaRecords((prev) => [
        {
          id: `nas-${Date.now()}`,
          storeId,
          customerName: customerName.trim() || 'POS Mijoz',
          customerPhone: '+998 90 000 00 00',
          totalDebt: totalAmount,
          paidAmount: 0,
          dueDate: '7 kun ichida',
          status: 'active',
          itemsNote: items.map((i) => `${i.qty}× ${i.name}`).join(', '),
          createdAtLabel: 'Bugun (POS)',
          payments: [],
        },
        ...prev,
      ]);
    }

    showToast(`Chek ${receipt.receiptNumber} yakunlandi`, 'receipt_long');
    return receipt;
  };

  const addExpense: AppContextValue['addExpense'] = (expense) => {
    const newExp: ExpenseItem = {
      ...expense,
      id: `exp-${Date.now()}`,
      dateLabel: 'Bugun',
    };
    setExpenses((prev) => [newExp, ...prev]);
    setStores((prev) =>
      prev.map((s) =>
        s.id === expense.storeId
          ? { ...s, monthlyExpenses: s.monthlyExpenses + expense.amount }
          : s
      )
    );
    showToast('Yangi xarajat ro‘yxatga olindi', 'payments');
  };

  const deleteExpense = (expenseId: string) => {
    const target = expenses.find((e) => e.id === expenseId);
    setExpenses((prev) => prev.filter((e) => e.id !== expenseId));
    if (target) {
      setStores((prev) =>
        prev.map((s) =>
          s.id === target.storeId
            ? { ...s, monthlyExpenses: Math.max(0, s.monthlyExpenses - target.amount) }
            : s
        )
      );
    }
    showToast('Xarajat o‘chirildi', 'delete');
  };

  const requestSettlementPayout = (storeId: string, amount: number, bankAccount: string) => {
    if (amount <= 0) return;
    const gross = Math.round(amount / 0.92);
    const commission = gross - amount;
    const newSettlement: SettlementRecord = {
      id: `set-${Date.now()}`,
      storeId,
      referenceCode: `STL-2026-${Math.floor(4000 + Math.random() * 999)}`,
      periodLabel: 'Tezkor yechib olish',
      grossAmount: gross,
      commissionAmount: commission,
      netAmount: amount,
      status: 'processing',
      bankAccount,
      dateLabel: 'Hozir yuborildi',
    };
    setSettlements((prev) => [newSettlement, ...prev]);
    setStores((prev) =>
      prev.map((s) =>
        s.id === storeId
          ? { ...s, pendingSettlement: Math.max(0, s.pendingSettlement - amount) }
          : s
      )
    );
    showToast('Pul yechib olish so‘rovi yuborildi!', 'account_balance');
  };

  const addStaffMember: AppContextValue['addStaffMember'] = (member) => {
    const created: StaffMember = {
      ...member,
      id: `stf-${Date.now()}`,
      joinedLabel: 'Bugun',
    };
    setStaffMembers((prev) => [created, ...prev]);
    setStores((prev) =>
      prev.map((s) =>
        s.id === member.storeId ? { ...s, staffCount: s.staffCount + 1 } : s
      )
    );
    showToast(`${created.fullName} jamoaga qo‘shildi`, 'person_add');
  };

  const toggleStaffShift = (staffId: string) => {
    setStaffMembers((prev) =>
      prev.map((st) => {
        if (st.id !== staffId) return st;
        const next = !st.onShift;
        showToast(
          next ? `${st.fullName} smenaga chiqdi` : `${st.fullName} smenani yakunladi`,
          'badge'
        );
        return { ...st, onShift: next };
      })
    );
  };

  const updateStaffMember = (staffId: string, updates: Partial<StaffMember>) => {
    setStaffMembers((prev) =>
      prev.map((st) => (st.id === staffId ? { ...st, ...updates } : st))
    );
    showToast('Xodim ma’lumotlari yangilandi', 'task_alt');
  };

  const removeStaffMember = (staffId: string) => {
    const target = staffMembers.find((s) => s.id === staffId);
    setStaffMembers((prev) => prev.filter((s) => s.id !== staffId));
    if (target) {
      setStores((prev) =>
        prev.map((st) =>
          st.id === target.storeId ? { ...st, staffCount: Math.max(0, st.staffCount - 1) } : st
        )
      );
    }
    showToast('Xodim filial ro‘yxatidan olib tashlandi', 'person_remove');
  };

  const replyToReview = (reviewId: string, replyText: string) => {
    setReviews((prev) =>
      prev.map((r) =>
        r.id === reviewId
          ? { ...r, reply: replyText.trim(), replyDateLabel: 'Hozirgina' }
          : r
      )
    );
    showToast('Sharhga javob yuborildi', 'reply');
  };

  const markNotificationsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const resetDemoData = () => {
    localStorage.removeItem(STORAGE_KEY);
    setStores(INITIAL_STORES);
    setProducts(INITIAL_PRODUCTS);
    setOrders(INITIAL_ORDERS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setNasiyaRecords(INITIAL_NASIYA);
    setExpenses(INITIAL_EXPENSES);
    setPosTransactions(INITIAL_POS_TRANSACTIONS);
    setPosShiftOpen({ 'store-1': true, 'store-2': true, 'store-3': true });
    setSettlements(INITIAL_SETTLEMENTS);
    setStaffMembers(INITIAL_STAFF);
    setReviews(INITIAL_REVIEWS);
    setFilters(DEFAULT_FILTERS);
    showToast('Barcha ma’lumotlar boshlang‘ich holatga qaytarildi', 'restart_alt');
  };

  return (
    <AppContext.Provider
      value={{
        isAuthenticated,
        language,
        darkMode,
        screen,
        history,
        selectedStoreId,
        selectedProductId,
        selectedOrderId,
        stores,
        products,
        orders,
        notifications,
        nasiyaRecords,
        expenses,
        posTransactions,
        posShiftOpen,
        settlements,
        staffMembers,
        reviews,
        filters,
        quickStockProductId,
        filterSheetOpen,
        toast,
        login,
        logout,
        setLanguage,
        toggleDarkMode: () => setDarkMode((d) => !d),
        navigate,
        goBack,
        selectStore,
        toggleStorePause,
        updateStoreInfo,
        saveStoreWorkingHours,
        saveStoreGallery,
        openQuickStock,
        closeQuickStock,
        updateProductStock,
        toggleProductActive,
        addProduct,
        updateProduct,
        archiveProduct,
        setFilters,
        resetFilters,
        setFilterSheetOpen,
        updateOrderStatus,
        addNasiyaRecord,
        recordNasiyaPayment,
        togglePosShift,
        createPosSale,
        addExpense,
        deleteExpense,
        requestSettlementPayout,
        addStaffMember,
        toggleStaffShift,
        updateStaffMember,
        removeStaffMember,
        replyToReview,
        markNotificationsRead,
        showToast,
        resetDemoData,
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
