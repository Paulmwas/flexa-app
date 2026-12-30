import type { ISODate } from '@/engine/types';

/** Today's date in the phone's local time zone, as "YYYY-MM-DD". */
export function localToday(now: Date = new Date()): ISODate {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function nowIso(now: Date = new Date()): string {
  return now.toISOString();
}
