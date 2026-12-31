import assert from 'node:assert/strict';
import test from 'node:test';
import { debtReminder } from './debtReminder';

test('a reminder opens the seller’s own SMS or Telegram with the real remaining debt', () => {
  const base = { name: 'Ali', phone: '90 123-45-67', storeName: 'Bozor', remaining: 150000, dueDate: '2027-01-01' };
  const sms = debtReminder('sms', base);
  assert.match(sms!.text, /150 000 so‘m.*01-yan 2027/);
  assert.ok(sms!.url.startsWith('sms:+998901234567?body='));
  assert.equal(debtReminder('telegram', base)!.url, 'https://t.me/+998901234567');
  assert.equal(debtReminder('sms', { ...base, phone: '—' }), null);
});
