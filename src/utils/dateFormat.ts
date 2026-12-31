/**
 * Brauzerlar `uz-UZ` oylarini "M12" deb chiqaradi, shuning uchun oy nomi qo‘lda beriladi.
 * Hamma vaqt Toshkent bo‘yicha, 24 soatlik ko‘rinishda.
 */
const MONTHS_SHORT = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek'];

type DateInput = string | null | undefined;

const PARTS = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Tashkent',
  year: 'numeric',
  month: 'numeric',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function tashkentParts(value: string): Record<string, string> | null {
  // Faqat sana kelsa ("2026-12-29"), kun mintaqa sabab surilib ketmasin.
  const parsed = new Date(/^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T12:00:00+05:00` : value);
  if (Number.isNaN(parsed.getTime())) return null;
  return Object.fromEntries(PARTS.formatToParts(parsed).map((part) => [part.type, part.value]));
}

/** 29-dek 2026 */
export function formatDateShort(value: DateInput): string {
  if (!value) return '—';
  const parts = tashkentParts(value);
  if (!parts) return value;
  return `${parts.day}-${MONTHS_SHORT[Number(parts.month) - 1]} ${parts.year}`;
}

/** 29-dek, 14:05 */
export function formatDateTime(value: DateInput): string {
  if (!value) return '—';
  const parts = tashkentParts(value);
  if (!parts) return value;
  return `${parts.day}-${MONTHS_SHORT[Number(parts.month) - 1]}, ${parts.hour}:${parts.minute}`;
}

/** 14:05 */
export function formatTime(value: string | Date): string {
  const parts = tashkentParts(typeof value === 'string' ? value : value.toISOString());
  return parts ? `${parts.hour}:${parts.minute}` : '—';
}
