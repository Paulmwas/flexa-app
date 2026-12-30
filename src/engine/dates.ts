/** Pure date helpers on "YYYY-MM-DD" strings. No clock, no time zones: the caller passes local dates. */
import type { ISODate } from './types';

const DAY_MS = 86_400_000;

export function toDayNumber(d: ISODate): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d);
  if (!m) throw new Error(`Bad ISO date: ${d}`);
  return Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY_MS);
}

export function fromDayNumber(n: number): ISODate {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: ISODate, b: ISODate): number {
  return toDayNumber(b) - toDayNumber(a);
}

export function addDays(d: ISODate, n: number): ISODate {
  return fromDayNumber(toDayNumber(d) + n);
}

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export function isoWeekday(d: ISODate): number {
  const dow = new Date(toDayNumber(d) * DAY_MS).getUTCDay(); // 0 = Sunday
  return dow === 0 ? 7 : dow;
}

export function mondayOf(d: ISODate): ISODate {
  return addDays(d, 1 - isoWeekday(d));
}
