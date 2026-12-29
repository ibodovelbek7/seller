import { getMonthRange } from './expenseMeta';

// Preserve the selected day when it exists in the new month, otherwise use day one.
export function selectCalendarMonth(date: string, month: string): string {
  const range = getMonthRange(month);
  if (!range) return date;
  const candidate = `${month}-${date.slice(8)}`;
  return candidate > range.to ? range.from : candidate;
}
