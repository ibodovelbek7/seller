import { formatDateTime } from '../data/seedData';
import type { SellerSmsLogsResponseDto } from '../services/profileNotificationsApi';
import type { SmsMessage } from '../types';
import { maskPhone, SMS_ROLE_LABELS, smsRecipientRole, smsTypeLabel } from './smsLabels';

export function mapSmsLogToSmsMessage(
  item: SellerSmsLogsResponseDto['items'][number]
): SmsMessage {
  const status: SmsMessage['status'] =
    item.send_status?.toLowerCase() === 'sent' || item.send_status?.toLowerCase() === 'delivered'
      ? 'delivered'
      : item.send_status?.toLowerCase() === 'failed'
      ? 'failed'
      : 'pending';
  const role = smsRecipientRole(item.recipient_role, item.sms_category);
  const purpose = smsTypeLabel(item.sms_type, item.sms_category);
  const cat: SmsMessage['category'] =
    item.sms_category?.includes('debt')
      ? 'debt'
      : item.sms_category?.includes('order')
      ? 'order'
      : 'staff';

  return {
    id: String(item.id),
    storeId: String(item.store_id),
    externalId: `#SMS-${item.id}`,
    channel: 'sms',
    provider: 'SMS',
    recipientName: SMS_ROLE_LABELS[role],
    recipientRole: role,
    recipientPhone: item.phone_number,
    maskedPhone: maskPhone(item.phone_number),
    purposeTitle: purpose,
    category: cat,
    referenceCode: item.order_id ? `#${item.order_id}` : undefined,
    body: item.message_text || '—',
    templateName: purpose,
    encoding: 'UTF-8',
    charCount: (item.message_text || '').length,
    segments: 1,
    cost: 0,
    status,
    dlrCode: item.send_status?.toUpperCase() || 'SENT',
    errorReason: item.send_fail_reason || undefined,
    dateLabel: formatDateTime(item.created_at),
    deliveredAtLabel: formatDateTime(item.created_at),
    cashierName: item.store_name || '',
    createdAt: new Date(item.created_at).getTime() || Date.now(),
  };
}
