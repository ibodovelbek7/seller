import type { ScreenId } from '../types';

/**
 * Sahifa yangilanganda ochiq ekran, undagi tanlangan yozuv va "orqaga" yo‘li shu tabning o‘zidan
 * tiklanadi. localStorage emas, sessionStorage: aks holda ikkinchi tabda ochilgan boshqa qarzdor
 * yoki xodim birinchi tabda jimgina tanlanib qolardi.
 */
const NAV_SESSION_KEY = 'olibkel_seller_nav_v1';

export interface NavSelection {
  productId: string | null;
  orderId: string | null;
  warehouseItemId: string | null;
  settlementId: string | null;
  smsId: string | null;
  staffId: string | null;
  payrollId: string | null;
  customRoleId: string | null;
  invitationId: string | null;
  expenseId: string | null;
  debtorId: string | null;
  debtDocId: string | null;
  repaymentReceiptId: string | null;
  posTransactionId: string | null;
  posShiftId: number | null;
}

export interface NavSession {
  screen: ScreenId;
  history: ScreenId[];
  storeId: string;
  selection: Partial<NavSelection>;
}

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Yozuv tanlanmasa ochib bo‘lmaydigan ekranlar va ularning ro‘yxati. */
const LIST_OF_DETAIL: Partial<Record<ScreenId, ScreenId>> = {
  'edit-product': 'products',
  'order-detail': 'orders',
  'settlement-detail': 'settlements',
  'sms-detail': 'sms-history',
  'custom-role-editor': 'staff-roles',
  'salary-settings': 'staff',
  'salary-payment': 'payroll',
  'salary-payment-history': 'payroll',
  'staff-profile': 'staff',
  'staff-invitation': 'staff',
  'staff-offer-preview': 'staff',
  'expense-detail': 'expenses',
  'debtor-profile': 'nasiya',
  'debt-detail': 'nasiya',
  'repay-debt': 'nasiya',
  'debt-repayment-receipt': 'nasiya',
  'pos-shift-detail': 'pos-shifts',
  'pos-transaction-detail': 'pos-history',
  'pos-receipt': 'pos',
  'warehouse-product': 'warehouse',
  'warehouse-insights': 'warehouse',
};

/** Tab yangi ochilganda tanlov yo‘q: bo‘sh tafsilot ekrani o‘rniga uning ro‘yxati ochiladi. */
export function screenWithoutSelection(screen: ScreenId): ScreenId {
  return LIST_OF_DETAIL[screen] ?? screen;
}

export function readNavSession(storage: () => Store): NavSession | null {
  try {
    const value = JSON.parse(storage().getItem(NAV_SESSION_KEY) ?? 'null') as NavSession | null;
    if (!value || typeof value.screen !== 'string' || value.screen === 'login') return null;
    return {
      screen: value.screen,
      history:
        Array.isArray(value.history) && value.history.length > 0 ? value.history : ['dashboard'],
      storeId: typeof value.storeId === 'string' ? value.storeId : '',
      selection: value.selection && typeof value.selection === 'object' ? value.selection : {},
    };
  } catch {
    return null;
  }
}

/** Chiqilganda o‘chiriladi: keyingi hisobga avvalgi tanlov o‘tmaydi. */
export function writeNavSession(storage: () => Store, session: NavSession): void {
  try {
    if (session.screen === 'login') storage().removeItem(NAV_SESSION_KEY);
    else storage().setItem(NAV_SESSION_KEY, JSON.stringify(session));
  } catch {
    // xotira yopiq bo‘lsa, yangilashdan keyin ro‘yxat ochiladi
  }
}
