/**
 * Session shapes by length — rules A11–A17, A20, A21.
 * Each main template is a list of superset groups; every group alternates its exercises.
 * Every template has at least as many pull slots as push slots (rule A13).
 */
import type { SessionMinutes, Slot } from './types';

export type Variant = 'A' | 'B';

export type Template = {
  warmup: string[]; // mobility exercise IDs, 60 s each
  groups: Slot[][];
  rounds: number; // sets per exercise before scaling
  cooldown: string[];
  /** Rest after an exercise that is not the last in its group (seconds). */
  restInGroupS: number;
  /** Rest after the last exercise of a group (seconds). */
  restAfterGroupS: number;
};

const WARMUP = ['mobility.march', 'mobility.arm_circles', 'mobility.hip_hinge_drill', 'mobility.cat_cow'];

const MAIN: Record<SessionMinutes, Record<Variant, Slot[][]>> = {
  // A14: one push, one pull, one leg, one core — as a circuit.
  7: {
    A: [['push_h', 'pull_h', 'squat', 'core_front']],
    B: [['pull_h', 'push_h', 'lunge', 'core_side']],
  },
  // A15: 3 supersets. A11: push, pull, squat/lunge, hinge, core, and a carry from 15 min.
  // A12: A = push + squat + front core emphasis; B = pull + hinge + side core + carry.
  15: {
    A: [['push_h', 'pull_h'], ['squat', 'core_front'], ['hinge', 'carry']],
    B: [['pull_h', 'push_h'], ['lunge', 'core_side'], ['hinge', 'carry']],
  },
  // A16: the 7 patterns, 2 sets each, as supersets.
  25: {
    A: [['push_h', 'pull_h'], ['squat', 'core_front'], ['lunge', 'hinge'], ['carry']],
    B: [['pull_h', 'push_h'], ['lunge', 'core_side'], ['squat', 'hinge'], ['carry']],
  },
  // A17: about 18–22 sets plus a cool-down. Extra pull keeps pull ≥ push (A13).
  40: {
    A: [['push_h', 'pull_h'], ['squat', 'core_front'], ['lunge', 'hinge'], ['pull_v', 'core_side'], ['carry', 'core_rotation']],
    B: [['pull_h', 'push_h'], ['lunge', 'core_side'], ['squat', 'hinge'], ['pull_v', 'core_front'], ['carry', 'core_rotation']],
  },
};

export function templateFor(minutes: SessionMinutes, variant: Variant): Template {
  const warmupCount = { 7: 1, 15: 2, 25: 3, 40: 4 }[minutes];
  return {
    warmup: WARMUP.slice(0, warmupCount),
    groups: MAIN[minutes][variant],
    rounds: 2,
    cooldown: minutes === 40 ? ['mobility.open_book', 'mobility.breathing'] : [],
    // A20 sets 30–45 s inside a pair and 60–90 s after it; the 7-minute circuit keeps rests short.
    restInGroupS: minutes === 7 ? 10 : 30,
    restAfterGroupS: minutes === 7 ? 10 : 60,
  };
}

/** Gentle 7-minute mobility session (rules A4, A6). 60 s each. */
export const MOBILITY_SESSION = [
  'mobility.march',
  'mobility.arm_circles',
  'mobility.cat_cow',
  'mobility.wall_slide',
  'mobility.open_book',
  'mobility.walk',
  'mobility.breathing',
];

/** A21: rep and hold ranges. */
export const RANGES = {
  repsMin: 8,
  repsMax: 15,
  holdMin: 20,
  holdMax: 45,
  carryMin: 20,
  carryMax: 40,
} as const;
