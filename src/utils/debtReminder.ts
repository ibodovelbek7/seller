import { formatDateShort } from './dateFormat';

export interface DebtReminder {
  name: string;
  phone: string;
  storeName: string;
  remaining: number;
  dueDate?: string | null;
}

/** Eslatmani sotuvchining o‘z telefoni yuboradi: serverda qo‘lda eslatma yuborish yo‘li yo‘q. */
export function debtReminder(channel: 'sms' | 'telegram', reminder: DebtReminder) {
  const amount = Math.round(reminder.remaining)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const due = reminder.dueDate ? ` To‘lov muddati: ${formatDateShort(reminder.dueDate)}.` : '';
  const text = `Assalomu alaykum, ${reminder.name}! “${reminder.storeName}” do‘konidan ${amount} so‘m qarzingiz bor.${due}`;
  const digits = reminder.phone.replace(/\D/g, '');
  if (digits.length < 9) return null;
  const phone = `+${digits.length === 9 ? `998${digits}` : digits}`;
  return {
    text,
    url: channel === 'sms' ? `sms:${phone}?body=${encodeURIComponent(text)}` : `https://t.me/${phone}`,
  };
}
