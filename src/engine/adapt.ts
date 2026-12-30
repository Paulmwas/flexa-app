/**
 * Progression after a session — rules A22–A25 (and A8 avoid countdown).
 * Double progression: add reps first, then move up a level.
 */
import { hasHarder, type SelectionContext } from './selection';
import { RANGES } from './templates';
import type { ItemResult, Slot, SlotState, TrainingState } from './types';

export const SLOTS: Slot[] = [
  'push_h',
  'pull_h',
  'pull_v',
  'squat',
  'hinge',
  'lunge',
  'core_front',
  'core_side',
  'core_rotation',
  'carry',
];

export type StartingPoint = 'new' | 'returning' | 'sometimes' | 'most_weeks';

function freshSlot(level: number): SlotState {
  return {
    level,
    reps: RANGES.repsMin,
    seconds: RANGES.holdMin,
    extraSets: 0,
    easyTopStreak: 0,
    veryHardStreak: 0,
    slowTempo: false,
    levelJustRaised: false,
  };
}

/** Starting levels from the onboarding "Where are you starting from?" answer. */
export function initialState(start: StartingPoint): TrainingState {
  const level = start === 'sometimes' || start === 'most_weeks' ? 2 : 1;
  const slots = Object.fromEntries(SLOTS.map((s) => [s, freshSlot(level)])) as Record<Slot, SlotState>;
  return { slots, avoid: {} };
}

export type AdaptResult = { state: TrainingState; firedRules: string[] };

/**
 * Update progression after a completed session.
 * `ctx` is the selection context the session was built with (kit, safety limits).
 */
export function adaptAfterSession(
  prev: TrainingState,
  results: ItemResult[],
  ctx: SelectionContext,
): AdaptResult {
  const fired = new Set<string>();
  const slots = { ...prev.slots };

  for (const r of results) {
    const old = slots[r.slot];
    if (!old) continue;
    const s: SlotState = { ...old };

    const isCarry = r.slot === 'carry';
    const top = r.isHold ? (isCarry ? RANGES.carryMax : RANGES.holdMax) : RANGES.repsMax;
    const allTop = r.perSet.length > 0 && r.perSet.every((v) => v >= top);

    if (old.levelJustRaised && !r.isHold && r.perSet.length > 0 && r.perSet[0] < 6) {
      // A23: the new level was too hard → go back one level and lower slowly instead.
      s.level = Math.max(1, old.level - 1);
      s.slowTempo = true;
      s.reps = RANGES.repsMin;
      s.levelJustRaised = false;
      fired.add('A23');
    } else if (r.rating === 'very_hard') {
      // A24: very hard twice in a row → 2 fewer reps, or one level down.
      s.easyTopStreak = 0;
      s.veryHardStreak = old.veryHardStreak + 1;
      if (s.veryHardStreak >= 2) {
        if (r.isHold && s.seconds - 10 >= (isCarry ? RANGES.carryMin : RANGES.holdMin)) s.seconds -= 10;
        else if (!r.isHold && s.reps - 2 >= RANGES.repsMin) s.reps -= 2;
        else {
          s.level = Math.max(1, old.level - 1);
          s.reps = 10;
          s.seconds = 25;
        }
        s.veryHardStreak = 0;
        fired.add('A24');
      }
      s.levelJustRaised = false;
    } else if (r.rating === 'easy' && allTop) {
      // A22: easy at the top of the range twice in a row → next level (or +1 set at the top).
      s.veryHardStreak = 0;
      s.easyTopStreak = old.easyTopStreak + 1;
      s.levelJustRaised = false;
      if (s.easyTopStreak >= 2) {
        if (hasHarder(r.slot, old.level, ctx)) {
          s.level = old.level + 1;
          s.reps = RANGES.repsMin;
          s.seconds = isCarry ? RANGES.carryMin : RANGES.holdMin;
          s.slowTempo = false;
          s.levelJustRaised = true;
        } else {
          s.extraSets = Math.min(1, old.extraSets + 1);
        }
        s.easyTopStreak = 0;
        fired.add('A22');
      }
    } else if (r.rating === 'good' || r.rating === 'easy') {
      // A25: good → keep the level, add 1 rep (or 5 s) up to the top of the range.
      s.veryHardStreak = 0;
      s.easyTopStreak = r.rating === 'easy' ? old.easyTopStreak : 0;
      if (r.isHold) s.seconds = Math.min(top, old.seconds + 5);
      else s.reps = Math.min(RANGES.repsMax, old.reps + 1);
      s.levelJustRaised = false;
      fired.add('A25');
    } else {
      s.levelJustRaised = false;
    }

    slots[r.slot] = s;
  }

  // A8: count down "avoid" flags once per completed session.
  const avoid: Record<string, number> = {};
  for (const [id, n] of Object.entries(prev.avoid)) if (n - 1 > 0) avoid[id] = n - 1;

  return { state: { slots, avoid }, firedRules: [...fired] };
}
