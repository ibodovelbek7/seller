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

/**
 * Faqat sana ("2026-12-29") shu kunning o‘zi bo‘lib qoladi; mintaqasi yozilmagan vaqt esa
 * brauzer emas, Toshkent vaqti deb o‘qiladi.
 */
export function parseBusinessTime(value: string): Date {
  const text = value.trim().replace(' ', 'T');
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return new Date(`${text}T12:00:00+05:00`);
  return new Date(/T.*(Z|[+-]\d{2}(:?\d{2})?)$/i.test(text) ? text : `${text}+05:00`);
}

function tashkentParts(value: string): Record<string, string> | null {
  const parsed = parseBusinessTime(value);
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

/** 31.12.2026 23:59 — chek va hujjatlar uchun */
export function formatReceiptTime(value: DateInput): string {
  const parts = value ? tashkentParts(value) : null;
  if (!parts) return '—';
  return `${parts.day}.${parts.month.padStart(2, '0')}.${parts.year} ${parts.hour}:${parts.minute}`;
}

/** `datetime-local` maydoni uchun Toshkent vaqti: 2026-12-31T23:59 */
export function toTashkentInput(value: string | Date): string {
  const parts = tashkentParts(typeof value === 'string' ? value : value.toISOString());
  if (!parts) return '';
  return `${parts.year}-${parts.month.padStart(2, '0')}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/** `datetime-local` maydonidagi Toshkent vaqtini serverga aniq mintaqa bilan beradi. */
export function tashkentInputToIso(value: string): string {
  return parseBusinessTime(value).toISOString();
}
