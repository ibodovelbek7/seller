import type { SmsRecipientRole } from '../types';

/** +998901234567 → +998 90 ••• 45 67 */
export function maskPhone(phone: string | null | undefined): string {
  const digits = (phone || '').replace(/\D/g, '');
  if (digits.length < 9) return phone ? '•••' : '—';
  const local = digits.slice(-9);
  return `+998 ${local.slice(0, 2)} ••• ${local.slice(5, 7)} ${local.slice(7)}`;
}

const SMS_TYPE_LABELS: Record<string, string> = {
  new_order: 'Yangi buyurtma',
  order_cancelled: 'Buyurtma bekor qilindi',
  no_driver_alert: 'Kuryer topilmadi',
  debt_added: 'Nasiya yozildi',
  debt_payment: 'Nasiya to‘lovi qabul qilindi',
  debt_reminder: 'Nasiya eslatmasi',
  platform_debt_paid: 'Platforma to‘lovi',
  store_payout: 'Platforma to‘lovi',
  notification: 'Bildirishnoma',
};

export function smsTypeLabel(type: string | null | undefined, category?: string | null): string {
  const label = SMS_TYPE_LABELS[(type || '').toLowerCase()];
  if (label) return label;
  if (category?.includes('debt')) return 'Nasiya xabari';
  if (category?.includes('order')) return 'Buyurtma xabari';
  return 'Tizim xabari';
}

export function smsRecipientRole(role: string | null | undefined, category?: string | null): SmsRecipientRole {
  if (role === 'seller' || role === 'owner') return 'owner';
  if (role === 'store_staff' || role === 'worker' || role === 'staff') return 'staff';
  return category?.includes('debt') ? 'debtor' : 'customer';
}

export const SMS_ROLE_LABELS: Record<SmsRecipientRole, string> = {
  debtor: 'Qarzdor',
  customer: 'Xaridor',
  staff: 'Xodim',
  owner: 'Do‘kon egasi',
};
