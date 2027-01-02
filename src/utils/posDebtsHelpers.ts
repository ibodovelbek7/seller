import type { PosCardChannel, PosRefundMethod, PosSaleRequestDto } from '../services/posApi';
import { lineAmount } from './posCart';

export interface PosCheckoutLineInput {
  productId: number | string;
  quantity: number;
  unitPrice: number;
  discountAmount?: number;
}

export type PosCheckoutMode = 'cash' | 'card' | 'mix' | 'debt';

export interface BuildPosCheckoutInput {
  offlineId: string;
  shiftId: number;
  items: PosCheckoutLineInput[];
  discountTotal?: number;
  mode: PosCheckoutMode;
  cashReceived?: number;
  cashAmount?: number;
  cardAmount?: number;
  debtorId?: number | null;
  soldAt?: string;
  /** The four below are sent only when the sale really has a debt or a card part. */
  dueDate?: string | null;
  debtNote?: string | null;
  sendSms?: boolean;
  cardChannel?: PosCardChannel | null;
}

/**
 * Strictly constructs POST /stores/{store_id}/pos/sales payload matching backend Checkout (extra="forbid").
 * Throws descriptive Uzbek error strings for invalid states before sending to backend.
 */
export function buildPosCheckoutPayload(input: BuildPosCheckoutInput): PosSaleRequestDto {
  if (!input.shiftId || input.shiftId <= 0) {
    throw new Error('Kassa smenasi ochiq emas');
  }
  if (!input.offlineId || !input.offlineId.trim()) {
    throw new Error('Offline ID mavjud emas');
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error('Savatcha bo‘sh');
  }

  const lines = input.items.map((it) => {
    const productId = Number(it.productId);
    const quantity = Number(it.quantity);
    const unitPrice = Number(it.unitPrice);
    const discountAmount = Math.max(0, Number(it.discountAmount ?? 0));
    if (!Number.isFinite(productId) || productId <= 0) {
      throw new Error('Mahsulot identifikatori noto‘g‘ri');
    }
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new Error('Mahsulot miqdori 0 dan katta bo‘lishi kerak');
    }
    return {
      product_id: productId,
      quantity,
      unit_price: Math.max(0, Math.round(unitPrice * 100) / 100),
      discount_amount: Math.round(discountAmount * 100) / 100,
    };
  });

  const subtotal = Math.round(
    lines.reduce((acc, l) => acc + lineAmount(l.unit_price, l.quantity), 0) * 100
  ) / 100;
  const rawDiscount = Math.max(0, Number(input.discountTotal ?? 0));
  const discountTotal = Math.min(subtotal, Math.round(rawDiscount * 100) / 100);
  const totalAmount = Math.max(0, Math.round((subtotal - discountTotal) * 100) / 100);

  let paidAmount = totalAmount;
  let changeAmount = 0;
  let cashAmount = 0;
  let cardAmount = 0;
  let debtorId: number | null = null;

  if (input.mode === 'cash') {
    const received = Number(input.cashReceived ?? totalAmount);
    if (!Number.isFinite(received) || received < totalAmount) {
      throw new Error('Qabul qilingan naqd summa jami to‘lovdan kam');
    }
    paidAmount = Math.round(received * 100) / 100;
    changeAmount = Math.max(0, Math.round((paidAmount - totalAmount) * 100) / 100);
    cashAmount = totalAmount;
    cardAmount = 0;
  } else if (input.mode === 'card') {
    paidAmount = totalAmount;
    changeAmount = 0;
    cashAmount = 0;
    cardAmount = totalAmount;
  } else if (input.mode === 'debt') {
    if (!input.debtorId || input.debtorId <= 0) {
      throw new Error('Nasiya savdo uchun qarzdor tanlanishi shart');
    }
    paidAmount = 0;
    changeAmount = 0;
    cashAmount = 0;
    cardAmount = 0;
    debtorId = input.debtorId;
  } else if (input.mode === 'mix') {
    cashAmount = Math.max(0, Math.round(Number(input.cashAmount ?? 0) * 100) / 100);
    cardAmount = Math.max(0, Math.round(Number(input.cardAmount ?? 0) * 100) / 100);
    const paid = Math.round((cashAmount + cardAmount) * 100) / 100;
    if (paid <= 0) {
      throw new Error('Aralash to‘lovda naqd yoki karta summasi 0 dan katta bo‘lishi kerak');
    }
    paidAmount = paid;
    if (cardAmount > totalAmount) {
      throw new Error('Karta summasi jami to‘lovdan katta bo‘lishi mumkin emas');
    }
    if (paid < totalAmount) {
      if (!input.debtorId || input.debtorId <= 0) {
        throw new Error('Yetmagan summa nasiyaga yozilishi uchun qarzdor tanlanishi shart');
      }
      debtorId = input.debtorId;
      changeAmount = 0;
    } else {
      // The server accepts a mixed sale only without change, so change comes out of the cash part.
      cashAmount = Math.round((totalAmount - cardAmount) * 100) / 100;
      paidAmount = totalAmount;
      changeAmount = 0;
      debtorId = input.debtorId && input.debtorId > 0 ? input.debtorId : null;
    }
  }

  const debt = Math.round((totalAmount - paidAmount) * 100) / 100;
  const hasDebt = debtorId !== null && debt > 0;
  return {
    offline_id: input.offlineId.trim().slice(0, 128),
    shift_id: input.shiftId,
    items: lines,
    subtotal,
    discount_total: discountTotal,
    total_amount: totalAmount,
    payment_method: input.mode,
    paid_amount: paidAmount,
    change_amount: changeAmount,
    cash_amount: cashAmount,
    card_amount: cardAmount,
    debtor_id: debtorId,
    sold_at: input.soldAt || new Date().toISOString(),
    ...(hasDebt && input.dueDate ? { debt_due_date: input.dueDate } : {}),
    ...(hasDebt && input.debtNote?.trim() ? { debt_note: input.debtNote.trim().slice(0, 2000) } : {}),
    ...(hasDebt && input.sendSms !== undefined ? { send_sms: input.sendSms } : {}),
    ...(cardAmount > 0 && input.cardChannel ? { card_channel: input.cardChannel } : {}),
  };
}

/**
 * Strictly constructs POST /stores/{store_id}/debtors body (extra="forbid": ONLY full_name, phone, note, credit_limit).
 */
export function buildCreateDebtorPayload(input: {
  fullName: string;
  phone: string;
  note?: string | null;
  address?: string | null;
  creditLimit?: number | null;
}): {
  full_name: string;
  phone: string;
  note: string | null;
  credit_limit: number | null;
} {
  const fullName = input.fullName.trim();
  const phone = input.phone.trim();
  if (!fullName) throw new Error('Mijoz ismi kiritilishi shart');
  if (phone.replace(/\D/g, '').length < 9) {
    throw new Error('Telefon raqami kamida 9 ta raqamdan iborat bo‘lishi kerak');
  }

  const combinedNote = [input.note?.trim(), input.address?.trim() ? `Manzil: ${input.address.trim()}` : '']
    .filter(Boolean)
    .join(' · ');

  const creditLimit =
    input.creditLimit !== undefined && input.creditLimit !== null && Number(input.creditLimit) > 0
      ? Number(input.creditLimit)
      : null;

  return {
    full_name: fullName,
    phone,
    note: combinedNote || null,
    credit_limit: creditLimit,
  };
}

/**
 * Strictly constructs PATCH /stores/{store_id}/debtors/{debtor_id} body (only defined keys).
 */
export function buildUpdateDebtorPayload(input: {
  fullName?: string;
  phone?: string;
  note?: string | null;
  creditLimit?: number | null;
}): {
  full_name?: string;
  phone?: string;
  note?: string | null;
  credit_limit?: number | null;
} {
  const payload: {
    full_name?: string;
    phone?: string;
    note?: string | null;
    credit_limit?: number | null;
  } = {};

  if (input.fullName !== undefined) {
    const trimmed = input.fullName.trim();
    if (!trimmed) throw new Error('Mijoz ismi bo‘sh bo‘lishi mumkin emas');
    payload.full_name = trimmed;
  }
  if (input.phone !== undefined) {
    const trimmed = input.phone.trim();
    if (trimmed.replace(/\D/g, '').length < 9) {
      throw new Error('Telefon raqami noto‘g‘ri');
    }
    payload.phone = trimmed;
  }
  if (input.note !== undefined) {
    payload.note = input.note ? input.note.trim() : null;
  }
  if (input.creditLimit !== undefined) {
    payload.credit_limit =
      input.creditLimit !== null && Number(input.creditLimit) > 0
        ? Number(input.creditLimit)
        : null;
  }

  return payload;
}

/**
 * Strictly constructs POST /stores/{store_id}/debts body (extra="forbid").
 */
export function buildCreateDebtPayload(input: {
  debtorId: number;
  amount: number;
  dueDate?: string | null;
  note?: string | null;
  source?: 'manual' | 'pos';
  orderId?: number | null;
  sendSmsNotification?: boolean;
}): {
  debtor_id: number;
  amount: number;
  due_date: string | null;
  note: string | null;
  source: 'manual' | 'pos';
  order_id: number | null;
  send_sms_notification: boolean;
} {
  if (!input.debtorId || input.debtorId <= 0) {
    throw new Error('Qarzdor ID noto‘g‘ri');
  }
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('Qarz summasi 0 dan katta bo‘lishi kerak');
  }

  return {
    debtor_id: input.debtorId,
    amount: Math.round(input.amount * 100) / 100,
    due_date: input.dueDate ? input.dueDate.trim() : null,
    note: input.note ? input.note.trim() : null,
    source: input.source || 'manual',
    order_id: input.orderId && input.orderId > 0 ? input.orderId : null,
    send_sms_notification: input.sendSmsNotification ?? true,
  };
}

/**
 * Strictly constructs PATCH /stores/{store_id}/debts/{debt_id} body (only due_date & note).
 */
export function buildUpdateDebtPayload(input: {
  dueDate?: string | null;
  note?: string | null;
}): { due_date?: string | null; note?: string | null } {
  const payload: { due_date?: string | null; note?: string | null } = {};
  if (input.dueDate !== undefined) {
    payload.due_date = input.dueDate ? input.dueDate.trim() : null;
  }
  if (input.note !== undefined) {
    payload.note = input.note ? input.note.trim() : null;
  }
  if (Object.keys(payload).length === 0) {
    throw new Error('Kamida bitta maydon (muddat yoki izoh) kiritilishi kerak');
  }
  return payload;
}

export type BackendDebtPaymentMethod = 'cash' | 'card' | 'click' | 'payme' | 'bank_transfer';

/**
 * Strictly constructs POST /stores/{store_id}/debtors/{debtor_id}/payments body.
 */
export function buildDebtPaymentPayload(input: {
  debtId?: number | null;
  amount: number;
  paymentMethod: BackendDebtPaymentMethod;
  note?: string | null;
  sendSmsReceipt?: boolean;
}): {
  debt_id: number | null;
  amount: number;
  payment_method: BackendDebtPaymentMethod;
  note: string | null;
  send_sms_receipt: boolean;
} {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error('To‘lov summasi 0 dan katta bo‘lishi kerak');
  }
  return {
    debt_id: input.debtId && input.debtId > 0 ? input.debtId : null,
    amount: Math.round(input.amount * 100) / 100,
    payment_method: input.paymentMethod,
    note: input.note ? input.note.trim() : null,
    send_sms_receipt: input.sendSmsReceipt ?? true,
  };
}

export interface RefundLineCandidate {
  saleItemId?: number | null;
  productId?: number | null;
  maxRefundableQty: number;
  requestedQty: number;
}

/**
 * Strictly constructs POST /stores/{store_id}/pos/sales/{sale_id}/refund body (extra="forbid").
 */
export function buildRefundPayload(input: {
  reason: string;
  refundMethod: PosRefundMethod;
  lines: RefundLineCandidate[];
}): {
  reason: string;
  refund_method: PosRefundMethod;
  items: Array<{ sale_item_id: number; quantity: number } | { product_id: number; quantity: number }>;
} {
  const reason = input.reason.trim();
  if (!reason) {
    throw new Error('Qaytarish sababi kiritilishi shart');
  }

  const items: Array<
    { sale_item_id: number; quantity: number } | { product_id: number; quantity: number }
  > = [];

  for (const line of input.lines) {
    if (line.requestedQty <= 0) continue;
    if (line.requestedQty > line.maxRefundableQty) {
      throw new Error('Qaytarilayotgan miqdor sotilgan qoldiqdan oshib ketdi');
    }
    if (line.saleItemId && line.saleItemId > 0) {
      items.push({ sale_item_id: line.saleItemId, quantity: line.requestedQty });
    } else if (line.productId && line.productId > 0) {
      items.push({ product_id: line.productId, quantity: line.requestedQty });
    } else {
      throw new Error('Qaytarilayotgan mahsulot identifikatori topilmadi');
    }
  }

  if (items.length === 0) {
    throw new Error('Qaytarish uchun kamida bitta mahsulot tanlang');
  }

  return {
    reason: reason.slice(0, 2000),
    refund_method: input.refundMethod,
    items,
  };
}

/**
 * Strictly constructs POST /stores/{store_id}/pos/shifts/{shift_id}/close body (`actual_cash` + `note`).
 */
export function buildCloseShiftPayload(input: {
  actualCash: number;
  /** What the cashier was shown: the server refuses when it is no longer right. */
  expectedCash?: number;
  note?: string | null;
}): { actual_cash: number; expected_cash?: number; note: string | null } {
  const actualCash = Number(input.actualCash);
  if (!Number.isFinite(actualCash) || actualCash < 0) {
    throw new Error('Haqiqiy naqd pul summasi 0 dan kam bo‘lmasligi kerak');
  }
  return {
    actual_cash: Math.round(actualCash * 100) / 100,
    ...(input.expectedCash === undefined ? {} : { expected_cash: input.expectedCash }),
    note: input.note?.trim() ? input.note.trim() : null,
  };
}

export function mapPosCardChannelLabelUz(channel: string | null | undefined): string {
  switch (channel) {
    case 'terminal':
      return 'Karta (terminal)';
    case 'click':
      return 'Click QR';
    case 'payme':
      return 'Payme QR';
    case 'uzum':
      return 'Uzum QR';
    case 'other':
      return 'Boshqa QR';
    default:
      return 'Karta';
  }
}

export function mapPosPaymentMethodLabelUz(
  method: string | null | undefined,
  cardChannel?: string | null
): string {
  switch ((method || '').toLowerCase()) {
    case 'cash':
      return 'Naqd';
    case 'card':
      return mapPosCardChannelLabelUz(cardChannel);
    case 'mix':
    case 'mixed':
      return 'Aralash';
    case 'debt':
      return 'Nasiya';
    case 'online':
      return 'Onlayn (QR)';
    default:
      return method || '—';
  }
}

export function mapDebtPaymentMethodLabelUz(method: string | null | undefined): string {
  switch ((method || '').toLowerCase()) {
    case 'cash':
      return 'Naqd';
    case 'card':
      return 'Karta';
    case 'click':
      return 'Click';
    case 'payme':
      return 'Payme';
    case 'bank_transfer':
      return 'Bank o‘tkazma';
    default:
      return method || '—';
  }
}

/** Qarz tarixidagi bitta yozuv: qaytarish manfiy «qo‘shish» bo‘lib saqlanadi. */
export function debtEntryKind(entry: {
  kind?: 'issue' | 'payment' | 'return';
  type: string;
  amount: number;
}): 'issue' | 'payment' | 'return' {
  if (entry.kind) return entry.kind;
  if (entry.type === 'payment') return 'payment';
  return Number(entry.amount) < 0 ? 'return' : 'issue';
}

export function mapDebtorStatusLabelUz(status: string | null | undefined): string {
  switch ((status || '').toLowerCase()) {
    case 'overdue':
      return 'Muddati o‘tgan';
    case 'active':
      return 'Faol';
    case 'paid':
      return 'Yopilgan';
    default:
      return status || '—';
  }
}

/** Qarz holati; yopilgan bo‘lsa nega yopilgani: qaytarilgan mahsulot to‘lov emas. */
export function mapDebtDocumentStatusLabelUz(
  status: string | null | undefined,
  closedReason?: string | null
): string {
  if (closedReason === 'returned') return 'Mahsulot qaytarilgan';
  if (closedReason === 'paid_and_returned') return 'To‘langan va qaytarilgan';
  if (closedReason === 'closed') return 'Yopilgan';
  switch ((status || '').toLowerCase()) {
    case 'overdue':
      return 'Muddati o‘tgan';
    case 'partially_paid':
      return 'Qisman to‘langan';
    case 'paid':
      return 'To‘langan';
    case 'active':
      return 'Faol';
    default:
      return status || '—';
  }
}

export function mapDisputeStatusLabelUz(status: string | null | undefined): string {
  switch ((status || '').toLowerCase()) {
    case 'none':
    case '':
      return 'Nizosiz';
    case 'open':
    case 'disputed':
      return 'Nizoli';
    case 'pending':
      return 'E’tiroz ochiq';
    case 'resolved':
      return 'Hal qilingan';
    case 'rejected':
      return 'Qarz tasdiqlangan';
    default:
      return status || '—';
  }
}

/** `total_debt` serverda joriy qoldiq: to‘lovlar undan allaqachon ayirilgan, qayta ayirilmaydi. */
export function debtorBalance(dto: {
  total_debt?: number | null;
  overdue_amount?: number | null;
  status?: string | null;
}): { remaining: number; status: 'closed' | 'overdue' | 'active' } {
  const remaining = Math.max(0, Number(dto.total_debt ?? 0));
  if (dto.status === 'paid' || remaining <= 0) return { remaining, status: 'closed' };
  return {
    remaining,
    status: dto.status === 'overdue' || Number(dto.overdue_amount ?? 0) > 0 ? 'overdue' : 'active',
  };
}

/** Faqat aynan tanlangan mijoz. Boshqa ID kelsa mijoz topilmagan hisoblanadi. */
export function confirmedDebtor<T extends { id: number }>(selectedId: string, answer: T | null | undefined): T | null {
  return answer && String(answer.id) === selectedId ? answer : null;
}
