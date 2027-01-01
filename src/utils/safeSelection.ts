/**
 * Pul, maosh va qoldiqni o‘zgartiradigan ekranlar uchun: tanlangan yozuv topilmasa
 * hech qachon ro‘yxatdagi birinchisi olinmaydi — foydalanuvchi o‘zi tanlaydi.
 */
export function pickById<T extends { id: string | number }>(
  list: readonly T[],
  id: string | number | null | undefined
): T | null {
  if (id === null || id === undefined || id === '') return null;
  return list.find((item) => String(item.id) === String(id)) ?? null;
}

interface FifoDebt {
  id: number;
  created_at: string;
}

/** Server FIFO to‘lovni shu tartibda yozadi: avval eng eski qarz, muddatidan qat’i nazar. */
export function sortDebtsForFifo<T extends FifoDebt>(debts: readonly T[]): T[] {
  return [...debts].sort(
    (a, b) => Date.parse(a.created_at) - Date.parse(b.created_at) || a.id - b.id
  );
}

/** Oylik to‘lovi summasidagi xato matni yoki null. */
export function salaryAmountError(amount: number, remaining: number): string | null {
  if (remaining <= 0) return 'Bu davr uchun to‘lanadigan qoldiq yo‘q';
  if (amount <= 0) return 'To‘lov summasini kiriting';
  if (amount > remaining) return 'Summa qolgan qoldiqdan katta bo‘lishi mumkin emas';
  return null;
}

/** Faqat foydalanuvchi o‘zgartirgan maydonlar: qolganini serverdagi yangi qiymat bilan qoldiramiz. */
export function changedFields<T extends object>(before: T, after: T): Partial<T> {
  const changed: Partial<T> = {};
  (Object.keys(after) as Array<keyof T>).forEach((key) => {
    if (!Object.is(before[key], after[key])) changed[key] = after[key];
  });
  return changed;
}

/**
 * `skip/limit` bilan keladigan katta ro‘yxatning hammasi: birinchi sahifa jami sonni beradi,
 * qolganlari bir nechtadan parallel olinadi. Tartib va takrorlanmaslik saqlanadi.
 */
export async function loadAllByOffset<T extends { id: string | number }>(
  load: (skip: number, limit: number) => Promise<{ items: T[]; total: number }>,
  limit = 200,
  parallel = 4
): Promise<T[]> {
  const first = await load(0, limit);
  const pages: T[][] = [first.items];
  const offsets: number[] = [];
  if (first.items.length === limit) {
    for (let skip = limit; skip < first.total; skip += limit) offsets.push(skip);
  }
  for (let i = 0; i < offsets.length; i += parallel) {
    const batch = await Promise.all(offsets.slice(i, i + parallel).map((skip) => load(skip, limit)));
    pages.push(...batch.map((page) => page.items));
  }
  const byId = new Map<string, T>();
  for (const item of pages.flat()) {
    if (!byId.has(String(item.id))) byId.set(String(item.id), item);
  }
  return [...byId.values()];
}

/** Sahifalangan ro‘yxatning hammasini yig‘adi. */
export async function loadAllPages<T>(
  load: (page: number) => Promise<{ items: T[]; hasNext: boolean }>
): Promise<T[]> {
  const all: T[] = [];
  for (let page = 1; ; page += 1) {
    const { items, hasNext } = await load(page);
    all.push(...items);
    if (!hasNext || items.length === 0) return all;
  }
}
