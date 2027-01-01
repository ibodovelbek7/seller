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

/** Smenani kassirning o‘zi ochmagan bo‘lsa, kim ochgani. */
export function shiftOpenedByOther(
  shift: Pick<PosShiftDto, 'cashier_id' | 'opened_by_id' | 'opened_by_name'>
): string | null {
  return shift.opened_by_id && shift.opened_by_id !== shift.cashier_id ? shift.opened_by_name || null : null;
}
