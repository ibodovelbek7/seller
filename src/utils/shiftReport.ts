import type { PosShiftDto } from '../services/posApi';

/** Kassadagi farq: yopilmagan smenada hali yo‘q. */
export function shiftDifference(shift: Pick<PosShiftDto, 'is_open' | 'difference'>): {
  label: string;
  tone: 'open' | 'exact' | 'short' | 'over';
  amount: number;
} {
  if (shift.is_open || shift.difference == null) return { label: 'Ochiq', tone: 'open', amount: 0 };
  const amount = Number(shift.difference);
  if (amount === 0) return { label: 'Farq yo‘q', tone: 'exact', amount: 0 };
  return amount < 0
    ? { label: 'Kam chiqdi', tone: 'short', amount: Math.abs(amount) }
    : { label: 'Ortiq chiqdi', tone: 'over', amount };
}

/** Smenada tushgan pul: naqd va karta savdosidan qaytarilgan pul ayirilgan. */
export function shiftNetTurnover(
  shift:
    | Partial<Pick<PosShiftDto, 'cash_revenue' | 'card_revenue' | 'cash_refunds' | 'card_refunds'>>
    | null
    | undefined
): number {
  const net =
    Number(shift?.cash_revenue ?? 0) +
    Number(shift?.card_revenue ?? 0) -
    Number(shift?.cash_refunds ?? 0) -
    Number(shift?.card_refunds ?? 0);
  return Math.round(net * 100) / 100;
}

/** Smenani kassirning o‘zi ochmagan bo‘lsa, kim ochgani. */
export function shiftOpenedByOther(
  shift: Pick<PosShiftDto, 'cashier_id' | 'opened_by_id' | 'opened_by_name'>
): string | null {
  return shift.opened_by_id && shift.opened_by_id !== shift.cashier_id ? shift.opened_by_name || null : null;
}
