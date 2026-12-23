import assert from 'node:assert/strict';
import test from 'node:test';
import {
  isTelegramReminderSnoozed,
  safeTelegramUrl,
  snoozeTelegramReminder,
  TELEGRAM_REMINDER_SNOOZE_MS,
} from './telegramReminder';

test('"Keyinroq" hides the reminder for a while, per user', () => {
  const data = new Map<string, string>();
  const storage = {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
  };
  assert.equal(isTelegramReminderSnoozed(storage, '9', 1000), false);
  snoozeTelegramReminder(storage, '9', 1000);
  assert.equal(isTelegramReminderSnoozed(storage, '9', 1000 + TELEGRAM_REMINDER_SNOOZE_MS - 1), true);
  assert.equal(isTelegramReminderSnoozed(storage, '9', 1000 + TELEGRAM_REMINDER_SNOOZE_MS), false);
  assert.equal(isTelegramReminderSnoozed(storage, '10', 2000), false);
});

test('blocked storage does not break the dashboard', () => {
  const blocked = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(isTelegramReminderSnoozed(blocked, '9'), false);
  assert.doesNotThrow(() => snoozeTelegramReminder(blocked, '9'));
});

test('only https Telegram links are opened', () => {
  assert.equal(safeTelegramUrl('https://t.me/Bot?start=link_A'), 'https://t.me/Bot?start=link_A');
  assert.equal(safeTelegramUrl('javascript:alert(1)'), null);
  assert.equal(safeTelegramUrl('https://t.me.evil.uz/Bot'), null);
  assert.equal(safeTelegramUrl(null), null);
});
