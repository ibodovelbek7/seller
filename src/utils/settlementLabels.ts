const PAYMENT_METHODS: Record<string, string> = {
  BANK: 'Bank o‘tkazmasi',
  TRANSFER: 'Bank o‘tkazmasi',
  BANK_TRANSFER: 'Bank o‘tkazmasi',
  CARD: 'Karta',
  CARD_TRANSFER: 'Karta',
  CASH: 'Naqd',
  NAQD: 'Naqd',
  PAYME: 'Payme',
  CLICK: 'Click',
  OTHER: 'Boshqa',
};

const STATUSES: Record<string, string> = {
  paid: 'To‘langan',
  awaiting_payout: 'To‘lov kutilmoqda',
  pending: 'Kutilmoqda',
  processing: 'Jarayonda',
};

/** Platforma to‘lovining usuli: noma’lum eski yozuv o‘zicha qoladi. */
export function payoutMethodLabel(value: string | null | undefined): string {
  if (!value?.trim()) return '—';
  return PAYMENT_METHODS[value.trim().toUpperCase().replace(/[-\s]/g, '_')] ?? value;
}

export function payoutStatusLabel(value: string | null | undefined): string {
  return STATUSES[(value ?? '').toLowerCase()] ?? 'Noma’lum';
}
