/** EAN-13 nazorat raqami: birinchi 12 raqamdan hisoblanadi. */
export function ean13CheckDigit(first12: string): number {
  let sum = 0;
  for (let i = 0; i < 12; i += 1) sum += Number(first12[i]) * (i % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

export function isValidEan13(code: string): boolean {
  return /^\d{13}$/.test(code) && ean13CheckDigit(code) === Number(code[12]);
}

/**
 * Do‘kon ichki shtrix-kodi. GS1 «20» bilan boshlanadigan kodlarni do‘kon ichida ishlatishga
 * ajratgan, shuning uchun u zavod kodi (masalan 478...) bilan to‘qnashmaydi.
 */
export function generateInternalEan13(
  isTaken: (code: string) => boolean,
  random: () => number = Math.random
): string {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    const body = `20${String(Math.floor(random() * 1e10)).padStart(10, '0')}`;
    const code = `${body}${ean13CheckDigit(body)}`;
    if (!isTaken(code)) return code;
  }
  throw new Error('Bo‘sh shtrix-kod topilmadi');
}
