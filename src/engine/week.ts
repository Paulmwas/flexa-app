/**
 * Week-level logic — weekly goal instead of a streak (B5, B6, B10), training dates (A11),
 * no two sessions a day (A30), recharge week (A27, A28), extra-session offer (A19).
 */
import { addDays, daysBetween, isoWeekday, mondayOf } from './dates';
import type { History, ISODate, SessionRecord, Settings, TodayFlags } from './types';

/** Planned training dates in the week starting `weekStart` (a Monday). */
export function trainingDates(settings: Settings, weekStart: ISODate): ISODate[] {
  return [...new Set(settings.daysOfWeek)]
    .filter((d) => d >= 1 && d <= 7)
    .sort((a, b) => a - b)
    .map((d) => addDays(weekStart, d - 1));
}

export function isTrainingDay(settings: Settings, date: ISODate): boolean {
  return settings.daysOfWeek.includes(isoWeekday(date));
}

/** The next planned training date strictly after `date` (for the "Tomorrow" preview). */
export function nextTrainingDate(settings: Settings, date: ISODate): ISODate | null {
  if (settings.daysOfWeek.length === 0) return null;
  for (let i = 1; i <= 7; i++) {
    const d = addDays(date, i);
    if (isTrainingDay(settings, d)) return d;
  }
  return null;
}

/** Days with at least one completed session. Any kind counts, including 7-minute (B10). */
function doneDays(sessions: SessionRecord[]): Set<ISODate> {
  return new Set(sessions.filter((s) => s.completed).map((s) => s.date));
}

export type WeeklyProgress = { weekStart: ISODate; done: number; goal: number };

/** B5/B6: sessions this week against the weekly goal; resets every Monday; never shows a miss count. */
export function weeklyProgress(history: History, settings: Settings, today: ISODate): WeeklyProgress {
  const weekStart = mondayOf(today);
  const days = doneDays(history.sessions);
  let done = 0;
  for (let i = 0; i < 7; i++) if (days.has(addDays(weekStart, i))) done++;
  return { weekStart, done, goal: Math.max(1, settings.daysOfWeek.length) };
}

/** A30: never stack two sessions in one day. */
export function alreadyTrainedToday(history: History, today: ISODate): boolean {
  return doneDays(history.sessions).has(today);
}

/** Share of planned sessions done in the week starting `weekStart`. */
function weekCompletion(history: History, settings: Settings, weekStart: ISODate): number {
  const goal = Math.max(1, settings.daysOfWeek.length);
  const days = doneDays(history.sessions);
  let done = 0;
  for (let i = 0; i < 7; i++) if (days.has(addDays(weekStart, i))) done++;
  return Math.min(1, done / goal);
}

/** Consecutive weeks (ending last week) with ≥80% of planned sessions done. */
export function strongWeeksInARow(history: History, settings: Settings, today: ISODate): number {
  let n = 0;
  let week = addDays(mondayOf(today), -7);
  while (weekCompletion(history, settings, week) >= 0.8) {
    n++;
    week = addDays(week, -7);
  }
  return n;
}

/** A27: after 5 strong weeks in a row, this week is a recharge week (and every 6th after that). */
export function isRechargeWeek(history: History, settings: Settings, today: ISODate): boolean {
  const n = strongWeeksInARow(history, settings, today);
  return n >= 5 && n % 6 === 5;
}

/** A28: offer (not force) an easy week when warning signs build up. */
export function shouldOfferRecharge(history: History, today: ISODate, flags: TodayFlags): boolean {
  const veryHard = history.sessions.filter(
    (s) => s.completed && s.feeling === 'very_hard' && daysBetween(s.date, today) <= 7 && s.date <= today,
  ).length;
  return veryHard >= 2 && (flags.sore || flags.sleptBadly);
}

/** A19: >8 weeks of use and 3 of the last 4 weeks hit → offer an optional extra short session. */
export function shouldOfferExtraSession(history: History, settings: Settings, today: ISODate): boolean {
  if (!history.firstSessionDate || daysBetween(history.firstSessionDate, today) < 56) return false;
  let hit = 0;
  for (let i = 1; i <= 4; i++) {
    if (weekCompletion(history, settings, addDays(mondayOf(today), -7 * i)) >= 1) hit++;
  }
  return hit >= 3;
}
