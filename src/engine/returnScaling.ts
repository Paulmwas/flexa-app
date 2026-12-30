/**
 * Coming back after a break — research/A-training.md §9, rules A30–A34.
 * Never counts or shows missed days to the user; only scales the session.
 */
import { daysBetween } from './dates';
import type { History, ISODate, MessageKey, SessionLabel } from './types';

export type ReturnAdjustment = {
  label: SessionLabel;
  /** Subtract this many sets per exercise (min 1 set). */
  setDelta: number;
  /** Multiply sets per exercise by this (min 1 set). */
  setFactor: number;
  /** Change every slot's level by this (min level 1). */
  levelDelta: number;
  /** Add to target reps in reserve. */
  rirDelta: number;
  /** Raise target RIR to at least this. */
  minRir: number;
  messages: MessageKey[];
  firedRules: string[];
};

const NONE: ReturnAdjustment = {
  label: 'normal',
  setDelta: 0,
  setFactor: 1,
  levelDelta: 0,
  rirDelta: 0,
  minRir: 0,
  messages: [],
  firedRules: [],
};

function completedDates(history: History): ISODate[] {
  return [...new Set(history.sessions.filter((s) => s.completed).map((s) => s.date))].sort();
}

/** Days since the last completed session, or null for a brand-new user. */
export function daysAway(history: History, today: ISODate): number | null {
  const dates = completedDates(history);
  return dates.length ? daysBetween(dates.at(-1)!, today) : null;
}

export function returnAdjustment(history: History, today: ISODate): ReturnAdjustment {
  const dates = completedDates(history).filter((d) => d < today);
  if (dates.length === 0) return NONE;

  const gapNow = daysBetween(dates.at(-1)!, today);

  // First session back after the break.
  if (gapNow >= 28) return freshStart(1);
  if (gapNow >= 14) return welcomeBackWeek();
  if (gapNow >= 4) {
    return {
      ...NONE,
      label: 'welcome_back',
      setDelta: 1,
      rirDelta: 1,
      messages: ['welcome_back'],
      firedRules: ['A31'],
    };
  }

  // Later sessions in a comeback week: find the most recent long gap and how long ago it ended.
  for (let i = dates.length - 1; i >= 1; i--) {
    const gap = daysBetween(dates[i - 1], dates[i]);
    const sinceReturn = daysBetween(dates[i], today);
    if (sinceReturn >= 14) break;
    if (gap >= 28) return freshStart(sinceReturn < 7 ? 1 : 2);
    if (gap >= 14 && sinceReturn < 7) return welcomeBackWeek();
  }

  return { ...NONE, firedRules: gapNow >= 1 ? ['A30'] : [] };
}

/** A32: about 60% of the usual sets, back to normal by week 2. */
function welcomeBackWeek(): ReturnAdjustment {
  return {
    ...NONE,
    label: 'welcome_back',
    setFactor: 0.6,
    messages: ['welcome_back'],
    firedRules: ['A32'],
  };
}

/** A33: week 1 ≈ 50% of sets, one level easier, RIR 3–4; week 2 ≈ 75%; then normal. */
function freshStart(week: 1 | 2): ReturnAdjustment {
  return week === 1
    ? {
        ...NONE,
        label: 'fresh_start',
        setFactor: 0.5,
        levelDelta: -1,
        minRir: 3,
        messages: ['fresh_start', 'health_changed_question'],
        firedRules: ['A33'],
      }
    : { ...NONE, label: 'fresh_start', setFactor: 0.75, minRir: 3, firedRules: ['A33'] };
}

export function applySets(sets: number, adj: ReturnAdjustment): number {
  const scaled = Math.round(sets * adj.setFactor) - adj.setDelta;
  return Math.max(1, scaled);
}
