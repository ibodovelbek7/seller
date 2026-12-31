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

/** Excel to‘g‘ri ochadigan CSV: BOM, qo‘shtirnoq va formula himoyasi bilan. */
export function toCsv(rows: (string | number)[][]): string {
  const cell = (value: string | number) => {
    if (typeof value === 'number') return String(value);
    const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  return `\uFEFF${rows.map((row) => row.map(cell).join(',')).join('\n')}`;
}

export function downloadCsv(filename: string, rows: (string | number)[][]): void {
  const url = URL.createObjectURL(new Blob([toCsv(rows)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
