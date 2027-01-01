/** Do‘kon buyurtmani rad etganda tayyor sabablar va ularning serverdagi kodi. */
const PRESETS = {
  'Mahsulot tugagan': 'product_unavailable',
  'Hozir buyurtma juda ko‘p, vaqtida tayyorlab bo‘lmaydi': 'restaurant_cannot_fulfil',
  'Mijoz bilan bog‘lanib bo‘lmadi': 'customer_no_answer',
  'Do‘kon yopilishi arafasida': 'restaurant_cannot_fulfil',
} as const;

export const REJECT_PRESETS = Object.keys(PRESETS);

/** Yozilgan matnni server kutadigan ko‘rinishga o‘tkazadi. Izohni faqat xodimlar ko‘radi. */
export function cancelReasonPayload(text?: string): { reason_code: string; reason_note: string } {
  const note = text?.trim() || 'Do‘kon tomonidan rad etildi';
  return { reason_code: PRESETS[note as keyof typeof PRESETS] ?? 'other', reason_note: note.slice(0, 500) };
}
