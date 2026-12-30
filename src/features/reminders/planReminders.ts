/**
 * Decides which local reminders should be pending, every time the app opens (D-ux §5,
 * F-tech-research §4). Pure and tested; services/reminders.ts turns the result into notifications.
 *
 * - At most one reminder a day, only on planned training days, at the reminder time.
 * - Daily reminders cover the next 7 days. If the app is not opened in that time they stop,
 *   then one gentle message a week for 3 weeks, then silence until the app is opened again.
 *   Because the plan is rebuilt on every open, opening the app restarts the daily reminders.
 * - Nothing for today if today's session is already done or the time has passed.
 */
import { addDays, isoWeekday } from '@/engine/dates';
import type { ISODate } from '@/engine/types';

export type ReminderSettings = {
  enabled: boolean;
  /** "HH:MM" local time. */
  time: string;
  daysOfWeek: number[];
  /** Reminders paused until the end of this date (inclusive), or null. */
  pausedUntil: ISODate | null;
};

export type PlannedReminder = { kind: 'daily' | 'gentle'; date: ISODate; hour: number; minute: number };

export const DAILY_WINDOW_DAYS = 7;
export const GENTLE_OFFSETS = [8, 15, 22];

export function parseTime(t: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(t);
  if (!m) return { hour: 5, minute: 45 };
  return { hour: Math.min(23, Number(m[1])), minute: Math.min(59, Number(m[2])) };
}

/** Reminder time = training time minus `before` minutes (default 15), wrapping at midnight. */
export function reminderTimeFor(trainTime: string, before = 15): string {
  const { hour, minute } = parseTime(trainTime);
  const total = (hour * 60 + minute - before + 24 * 60) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

export function planReminders(input: {
  settings: ReminderSettings;
  today: ISODate;
  /** Minutes since local midnight, now. */
  nowMinutes: number;
  doneToday: boolean;
}): PlannedReminder[] {
  const { settings, today, nowMinutes, doneToday } = input;
  if (!settings.enabled || settings.daysOfWeek.length === 0) return [];
  const { hour, minute } = parseTime(settings.time);
  const paused = (d: ISODate) => settings.pausedUntil !== null && d <= settings.pausedUntil;
  const out: PlannedReminder[] = [];

  for (let i = 0; i < DAILY_WINDOW_DAYS; i++) {
    const date = addDays(today, i);
    if (!settings.daysOfWeek.includes(isoWeekday(date)) || paused(date)) continue;
    if (i === 0 && (doneToday || nowMinutes >= hour * 60 + minute)) continue;
    out.push({ kind: 'daily', date, hour, minute });
  }
  for (const off of GENTLE_OFFSETS) {
    const date = addDays(today, off);
    if (!paused(date)) out.push({ kind: 'gentle', date, hour, minute });
  }
  return out;
}
