/** "Keyinroq" hides the Telegram reminder for this long, then it is shown again. */
export const TELEGRAM_REMINDER_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;

const keyFor = (userId?: string | number | null) => `olibkel_telegram_reminder_snoozed_until_${userId || 'me'}`;

export function isTelegramReminderSnoozed(
  storage: Pick<Storage, 'getItem'>,
  userId?: string | number | null,
  now = Date.now()
): boolean {
  try {
    return Number(storage.getItem(keyFor(userId)) || 0) > now;
  } catch {
    return false;
  }
}

export function snoozeTelegramReminder(
  storage: Pick<Storage, 'setItem'>,
  userId?: string | number | null,
  now = Date.now()
): void {
  try {
    storage.setItem(keyFor(userId), String(now + TELEGRAM_REMINDER_SNOOZE_MS));
  } catch {
    // Private mode: the reminder is only hidden until the page is reopened.
  }
}

/** Only a real Telegram link may be opened from the backend's answer. */
export function safeTelegramUrl(value?: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (url.hostname === 't.me' || url.hostname === 'telegram.me')
      ? url.href
      : null;
  } catch {
    return null;
  }
}
