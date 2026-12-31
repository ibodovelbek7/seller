/**
 * Butun foizlar: yig‘indisi aniq 100, hammasi 0 bo‘lsa hammasi 0%.
 * Qoldiq eng katta kasrli ulushlarga beriladi (server ham shunday hisoblaydi).
 */
export function percentShares(amounts: number[]): number[] {
  const values = amounts.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const total = values.reduce((sum, v) => sum + v, 0);
  if (total <= 0) return values.map(() => 0);
  const exact = values.map((v) => (v / total) * 100);
  const result = exact.map(Math.floor);
  const missing = 100 - result.reduce((sum, v) => sum + v, 0);
  exact
    .map((v, i) => ({ i, rest: v - Math.floor(v) }))
    .sort((a, b) => b.rest - a.rest || a.i - b.i)
    .slice(0, missing)
    .forEach(({ i }) => {
      result[i] += 1;
    });
  return result;
}
