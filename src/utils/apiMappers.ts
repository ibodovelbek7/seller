import type { DaySchedule, TelegramBotState } from '../types';

export interface WorkingHourApiRow {
  id?: number;
  day_of_week: number;
  opening_time: string;
  closing_time: string;
  is_closed: boolean;
}

export interface TelegramStatusLike {
  /** What the backend sends today; the other names are older shapes. */
  connected?: boolean;
  is_linked?: boolean;
  linked?: boolean;
  telegram_username?: string | null;
  username?: string | null;
  telegram_chat_id?: string | number | null;
  linked_at?: string | null;
  connected_at?: string | null;
  bot_username?: string | null;
  bot_url?: string | null;
}

export interface TelegramLinkCodeLike {
  code?: string;
  link_code?: string;
  verification_code?: string;
  deep_link?: string | null;
  bot_url?: string | null;
  bot_username?: string | null;
  expires_in?: number | null;
  expires_in_seconds?: number | null;
}

const UZ_WEEKDAYS: Array<{ key: string; short: string; label: string }> = [
  { key: 'mon', short: 'Dush', label: 'Dushanba' },
  { key: 'tue', short: 'Sesh', label: 'Seshanba' },
  { key: 'wed', short: 'Chor', label: 'Chorshanba' },
  { key: 'thu', short: 'Pay', label: 'Payshanba' },
  { key: 'fri', short: 'Juma', label: 'Juma' },
  { key: 'sat', short: 'Shan', label: 'Shanba' },
  { key: 'sun', short: 'Yak', label: 'Yakshanba' },
];

export function resolveMediaUrlWithBase(
  url: string | null | undefined,
  mediaBaseUrl: string
): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('data:')
  ) {
    return trimmed;
  }
  const cleanBase = mediaBaseUrl.replace(/\/+$/, '');
  if (trimmed.startsWith('/')) {
    return `${cleanBase}${trimmed}`;
  }
  return `${cleanBase}/${trimmed}`;
}

export function joinApiUrl(baseUrl: string | null | undefined, endpoint: string): string {
  const trimmedEndpoint = endpoint.trim();
  if (/^https?:\/\//i.test(trimmedEndpoint)) {
    return trimmedEndpoint;
  }
  const normalizedEndpoint = trimmedEndpoint.startsWith('/')
    ? trimmedEndpoint
    : `/${trimmedEndpoint}`;
  const cleanBase = (baseUrl || '').trim().replace(/\/+$/, '');
  if (!cleanBase) return normalizedEndpoint;

  if (/\/api\/v1$/i.test(cleanBase) && /^\/api\/v1(\/|$|\?)/i.test(normalizedEndpoint)) {
    return `${cleanBase}${normalizedEndpoint.slice('/api/v1'.length)}`;
  }
  if (/\/api$/i.test(cleanBase) && /^\/api(\/|$|\?)/i.test(normalizedEndpoint)) {
    return `${cleanBase}${normalizedEndpoint.slice('/api'.length)}`;
  }
  return `${cleanBase}${normalizedEndpoint}`;
}

function normalizeTimeHHMM(raw: string | null | undefined, fallback: string): string {
  if (!raw) return fallback;
  const match = raw.trim().match(/^(\d{1,2}):(\d{2})/);
  if (!match) return fallback;
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function mapWorkingHoursFromServer(
  rows: WorkingHourApiRow[] | null | undefined
): DaySchedule[] {
  const byDay = new Map<number, WorkingHourApiRow>();
  if (Array.isArray(rows)) {
    for (const row of rows) {
      if (typeof row?.day_of_week === 'number' && row.day_of_week >= 0 && row.day_of_week <= 6) {
        byDay.set(row.day_of_week, row);
      }
    }
  }

  return UZ_WEEKDAYS.map((day, index) => {
    const row = byDay.get(index);
    if (!row) {
      return {
        key: day.key,
        short: day.short,
        label: day.label,
        isOpen: true,
        openTime: '09:00',
        closeTime: '22:00',
        breakTime: null,
      };
    }
    return {
      key: day.key,
      short: day.short,
      label: day.label,
      isOpen: !row.is_closed,
      openTime: normalizeTimeHHMM(row.opening_time, '09:00'),
      closeTime: normalizeTimeHHMM(row.closing_time, '22:00'),
      breakTime: null,
    };
  });
}

export function mapWorkingHoursToServer(schedule: DaySchedule[]): WorkingHourApiRow[] {
  const keyToIndex = new Map(UZ_WEEKDAYS.map((d, i) => [d.key, i]));
  return schedule.slice(0, 7).map((item, idx) => ({
    day_of_week: keyToIndex.get(item.key) ?? idx,
    opening_time: normalizeTimeHHMM(item.openTime, '09:00'),
    closing_time: normalizeTimeHHMM(item.closeTime, '22:00'),
    is_closed: !item.isOpen,
  }));
}

/** Dushanba = 0, Toshkent vaqti bo‘yicha. */
export function tashkentWeekdayIndex(now: Date = new Date()): number {
  return (new Date(now.getTime() + 5 * 60 * 60 * 1000).getUTCDay() + 6) % 7;
}

/** `dayIndex` berilsa shu kunning vaqti: server ham ro‘yxatda bugungi vaqtni beradi. */
export function formatWorkingHoursSummary(schedule: DaySchedule[], dayIndex?: number): string {
  const openDays = schedule.filter((d) => d.isOpen);
  if (openDays.length === 0) return 'Yopiq';
  const all247 =
    openDays.length === 7 &&
    openDays.every((d) => d.openTime === '00:00' && (d.closeTime === '23:59' || d.closeTime === '00:00'));
  if (all247) return '24/7';
  const day = dayIndex === undefined ? undefined : schedule[dayIndex];
  if (day && !day.isOpen) return 'Yopiq';
  const first = day ?? openDays[0];
  return `${first.openTime} - ${first.closeTime}`;
}

export function isTelegramLinked(status?: TelegramStatusLike | null): boolean {
  return Boolean(
    status?.connected ?? status?.is_linked ?? status?.linked ?? status?.telegram_chat_id
  );
}

function botUsernameFromUrl(url?: string | null): string | undefined {
  return url?.match(/^https:\/\/t\.me\/([A-Za-z0-9_]+)/)?.[1];
}

export function mergeTelegramBotState(
  prev: TelegramBotState,
  status?: TelegramStatusLike | null,
  linkCode?: TelegramLinkCodeLike | null
): TelegramBotState {
  const linked =
    status !== undefined && status !== null
      ? isTelegramLinked(status)
      : prev.linked;

  const rawUsername = status?.telegram_username ?? status?.username;
  const connectedUsername = rawUsername
    ? rawUsername.startsWith('@')
      ? rawUsername
      : `@${rawUsername}`
    : linked
    ? prev.connectedUsername || (status?.telegram_chat_id ? `ID: ${status.telegram_chat_id}` : 'Ulangan')
    : '';

  const botUsernameRaw =
    linkCode?.bot_username ??
    status?.bot_username ??
    botUsernameFromUrl(linkCode?.bot_url ?? status?.bot_url);
  const botUsername = botUsernameRaw
    ? botUsernameRaw.startsWith('@')
      ? botUsernameRaw
      : `@${botUsernameRaw}`
    : prev.botUsername;

  const code =
    linkCode?.code ?? linkCode?.link_code ?? linkCode?.verification_code ?? prev.verificationCode;

  const deepLink = linkCode?.deep_link ?? linkCode?.bot_url ?? status?.bot_url ?? prev.deepLink;

  const expiresIn =
    linkCode?.expires_in ?? linkCode?.expires_in_seconds ?? prev.expiresInSeconds;

  return {
    ...prev,
    botUsername,
    linked,
    connectedUsername,
    connectedAtLabel:
      status?.linked_at ?? status?.connected_at ?? (linked ? prev.connectedAtLabel : undefined),
    verificationCode: code,
    deepLink: deepLink ?? undefined,
    expiresInSeconds: typeof expiresIn === 'number' && expiresIn > 0 ? expiresIn : prev.expiresInSeconds,
  };
}
