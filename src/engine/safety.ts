/**
 * Safety gates — research/A-training.md §11 and §12 rules A1–A7, A9.
 * Decides how much training today allows before any session is built.
 */
import { daysBetween } from './dates';
import type { BodyArea, History, ISODate, MessageKey, Profile, TodayFlags } from './types';

export type SafetyMode = 'full' | 'gentle' | 'mobility' | 'blocked';

export type SafetyDecision = {
  mode: SafetyMode;
  /** Exclude exercises done lying flat on the back (pregnancy, rule A3). */
  excludeSupine: boolean;
  /** Exclude single-leg balance moves (pregnancy, rule A3). */
  excludeBalance: boolean;
  messages: MessageKey[];
  firedRules: string[];
};

/** Limits that apply to every gentle session (rule A1). */
export const GENTLE = {
  maxLevel: 2,
  minRir: 4,
  maxMinutes: 15,
  /** Kit that is never used in gentle mode. */
  excludedRequirements: ['table', 'backpack'] as const,
};

function lastCompletedDate(history: History): ISODate | null {
  const dates = history.sessions.filter((s) => s.completed).map((s) => s.date);
  return dates.length ? dates.sort().at(-1)! : null;
}

export function decideSafety(
  today: ISODate,
  profile: Profile,
  history: History,
  flags: TodayFlags,
): SafetyDecision {
  const d: SafetyDecision = {
    mode: 'full',
    excludeSupine: false,
    excludeBalance: false,
    messages: [],
    firedRules: [],
  };
  const lower = (to: SafetyMode) => {
    const rank: Record<SafetyMode, number> = { full: 0, gentle: 1, mobility: 2, blocked: 3 };
    if (rank[to] > rank[d.mode]) d.mode = to;
  };

  // A5: a cardiac-type symptom today blocks training for the rest of the day.
  if (history.pain.some((p) => p.kind === 'cardiac' && p.date === today)) {
    lower('blocked');
    d.messages.push('stop_today');
    d.firedRules.push('A5');
    return d;
  }

  // A5 (follow-up): after a cardiac-type symptom, ask a health question before the next session.
  const last = lastCompletedDate(history);
  const cardiacSince = history.pain.some(
    (p) => p.kind === 'cardiac' && (last === null || p.date >= last),
  );
  if (cardiacSince && profile.healthStatus === 'clear') {
    lower('gentle');
    d.messages.push('health_changed_question');
    d.firedRules.push('A5');
  }

  switch (profile.healthStatus) {
    case 'unanswered': // A1
      lower('gentle');
      d.messages.push('finish_health_check');
      d.firedRules.push('A1');
      break;
    case 'see_clinician': // A2
      if (!profile.clearedByClinician) {
        lower('gentle');
        d.messages.push('see_clinician');
        d.firedRules.push('A2');
      }
      break;
    case 'pregnant': // A3
      d.excludeSupine = true;
      d.excludeBalance = true;
      d.firedRules.push('A3');
      if (profile.clearedByClinician) {
        lower('gentle');
      } else {
        lower('mobility');
        d.messages.push('pregnancy_check');
      }
      break;
    case 'postnatal': // A4
      if (!profile.clearedByClinician) {
        lower('mobility');
        d.messages.push('postnatal_check');
        d.firedRules.push('A4');
      }
      break;
    case 'clear':
      break;
  }

  // A6: cold or fever today → rest or a 7-minute mobility session.
  if (flags.unwell) {
    lower('mobility');
    d.messages.push('unwell_rest');
    d.firedRules.push('A6');
  }

  // A7: health check older than 12 months → ask again (does not restrict training).
  if (profile.healthCheckedAt && daysBetween(profile.healthCheckedAt, today) >= 365) {
    d.messages.push('health_check_due');
    d.firedRules.push('A7');
  }

  return d;
}

/**
 * A9: body areas with 3 or more sharp-pain reports in the last 14 days.
 * Exercises loading these areas are removed and a clinician is suggested.
 */
export function painfulAreas(history: History, today: ISODate): BodyArea[] {
  const counts = new Map<BodyArea, number>();
  for (const p of history.pain) {
    if (p.kind !== 'sharp' || !p.bodyArea) continue;
    const age = daysBetween(p.date, today);
    if (age < 0 || age > 13) continue;
    counts.set(p.bodyArea, (counts.get(p.bodyArea) ?? 0) + 1);
  }
  return [...counts.entries()].filter(([, n]) => n >= 3).map(([area]) => area);
}
