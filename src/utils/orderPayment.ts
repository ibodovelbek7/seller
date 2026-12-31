import type { OrderPayoutState } from '../services/ordersApi';

const METHODS: Record<string, string> = {
  CASH: 'Naqd',
  CARD: 'Karta',
  BY_CARD: 'Karta',
  ONLINE: 'Onlayn',
  PAYME: 'Payme',
  CLICK: 'Click',
};

/** Mijoz to‘lovi: tasdiqlanmagan to‘lov hech qachon "to‘langan" bo‘lib ko‘rinmaydi. */
export function customerPayment(
  method: string | null | undefined,
  status: string | null | undefined
): { method: string; label: string; isPaid: boolean } {
  const name = METHODS[(method ?? '').toUpperCase()] ?? (method || '—');
  switch ((status ?? '').toLowerCase()) {
    case 'paid':
    case 'payed':
      return { method: name, label: 'To‘langan', isPaid: true };
    case 'refunded':
      return { method: name, label: 'Mijozga qaytarilgan', isPaid: false };
    case 'failed':
      return { method: name, label: 'To‘lov o‘tmadi', isPaid: false };
    case 'canceled':
    case 'cancelled':
      return { method: name, label: 'To‘lov bekor qilingan', isPaid: false };
    default:
      return {
        method: name,
        label: (method ?? '').toUpperCase() === 'CASH' ? 'Naqd to‘lov' : 'To‘lanmagan',
        isPaid: false,
      };
  }
}

export type PayoutTone = 'paid' | 'waiting' | 'off';

/** Platformaning do‘konga to‘lovi. Kutilayotgan pul "to‘langan" deb ko‘rsatilmaydi. */
export function payoutState(state: OrderPayoutState | string | null | undefined): {
  label: string;
  tone: PayoutTone;
} | null {
  switch (state) {
    case 'paid':
      return { label: 'Do‘konga to‘langan', tone: 'paid' };
    case 'partially_paid':
      return { label: 'Do‘konga qisman to‘langan', tone: 'waiting' };
    case 'awaiting_payout':
      return { label: 'Platforma to‘lovi kutilmoqda', tone: 'waiting' };
    case 'not_due':
      return { label: 'Yetkazilgandan keyin hisoblanadi', tone: 'off' };
    case 'cancelled':
      return { label: 'Bekor qilingan, to‘lov yo‘q', tone: 'off' };
    case 'refunded':
      return { label: 'Mijozga qaytarilgan, to‘lov yo‘q', tone: 'off' };
    case 'nothing_due':
      return { label: 'To‘lanadigan summa yo‘q', tone: 'off' };
    case 'not_recorded':
      return { label: 'Hisobga yozilmagan, OlibKel bilan bog‘laning', tone: 'waiting' };
    default:
      return null;
  }
}

/** 9% yoki 7.5%; ma’lumot bo‘lmasa bo‘sh. */
export function formatRate(percent: number | null | undefined): string {
  return percent === null || percent === undefined ? '' : `${Number(percent.toFixed(2))}%`;
}
