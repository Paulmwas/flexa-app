/**
 * What the voice says, and when (research/E-design.md §8.3). Pure and tested.
 * Every line is also shown on screen, so a cue is never sound-only
 * (TTS is silent on an iPhone in silent mode).
 */
import type { coach } from '@/content/coach';
import type { Session } from '@/engine/types';

import type { HoldPhase } from './useSessionRunner';
import type { Step } from './steps';

type Lines = ReturnType<typeof coach>;

export type CueContext = {
  session: Session;
  step: Step | null;
  phase: HoldPhase | null;
  /** Display name of the exercise at this item (after any swap). */
  nameFor: (itemIndex: number) => string;
  /** First form cue for the exercise at this item. */
  cueFor: (itemIndex: number) => string | null;
  lines: Lines;
};

/** Seconds a running timer lasts for this step and phase, or null if it has no timer worth cueing. */
export function timedLength(step: Step | null, phase: HoldPhase | null): number | null {
  if (!step) return null;
  if (step.kind === 'rest' || step.kind === 'timed') return step.seconds;
  if (step.kind === 'hold' && phase === 'work') return step.seconds;
  return null;
}

function isLastSet(session: Session, step: Step): boolean {
  if (step.kind !== 'hold' && step.kind !== 'reps') return false;
  const sets = session.items[step.itemIndex]?.sets ?? 1;
  if (sets < 2 || step.setNo !== sets) return false;
  return step.kind === 'reps' || step.side !== 'left';
}

/** The line spoken when a step (or a hold's work phase) begins. */
export function entryCue(ctx: CueContext): string | null {
  const { session, step, phase, nameFor, cueFor, lines } = ctx;
  if (!step) return lines.finish;

  switch (step.kind) {
    case 'countdown':
      return `${lines.start(session.minutes)}${session.items.length ? ` First: ${nameFor(0)}.` : ''}`;
    case 'timed':
      return `${nameFor(step.itemIndex)}. ${step.seconds} seconds.`;
    case 'rest': {
      const next = step.nextItemIndex !== null ? ` Next: ${nameFor(step.nextItemIndex)}.` : '';
      return `${lines.rest(step.seconds)}${next}`;
    }
    case 'hold': {
      const side = step.side === 'left' ? ' Left side.' : step.side === 'right' ? ' Right side.' : '';
      if (phase === 'setup') return `${nameFor(step.itemIndex)}.${side} Get into position.`;
      const last = isLastSet(session, step) ? `${lines.lastSet} ` : '';
      const cue = cueFor(step.itemIndex);
      return `${last}Go.${cue ? ` ${cue}` : ''}`;
    }
    case 'reps': {
      const last = isLastSet(session, step) ? `${lines.lastSet} ` : '';
      const cue = cueFor(step.itemIndex);
      const each = step.perSide ? ' each side' : '';
      return `${last}${nameFor(step.itemIndex)}. ${step.reps} reps${each}.${cue ? ` ${cue}` : ''}`;
    }
  }
}

/**
 * A line for a moment inside a running timer, when the seconds left move from `prev` to `now`.
 * "Ten seconds" near the end of anything 20 s or longer; "halfway" in holds of 30 s or longer.
 */
export function tickCue(
  step: Step | null,
  phase: HoldPhase | null,
  prev: number | null,
  now: number | null,
  lines: Lines,
): string | null {
  if (prev === null || now === null || now >= prev) return null;
  // The start countdown is spoken: "3", "2", "1".
  if (step?.kind === 'countdown') return now >= 1 && now <= 3 && prev > now ? String(now) : null;
  const length = timedLength(step, phase);
  if (length === null) return null;
  if (length >= 20 && prev > 10 && now <= 10 && now > 0) return 'Ten seconds.';
  const half = Math.floor(length / 2);
  if (step?.kind === 'hold' && length >= 30 && prev > half && now <= half) return lines.halfway;
  if (step?.kind === 'timed' && length >= 30 && prev > half && now <= half) return lines.midSet;
  return null;
}

/** Shortest timer that gets end-of-timer beeps; shorter ones would be all beeps. */
export const BEEP_MIN_S = 5;

/**
 * A "tick" beep as a timer passes 3, 2 and 1 seconds left (start countdown, rests, timed sets, holds).
 * Pure: the player plays the sound.
 */
export function beepTick(step: Step | null, phase: HoldPhase | null, prev: number | null, now: number | null): boolean {
  if (!step || prev === null || now === null || now >= prev || now < 1 || now > 3) return false;
  const length = step.kind === 'countdown' ? step.seconds : timedLength(step, phase);
  return length !== null && length >= BEEP_MIN_S;
}

/** The higher "go" beep when work starts: a timed set, a set of reps, or a hold's work phase. */
export function beepGo(step: Step | null, phase: HoldPhase | null): boolean {
  if (!step) return false;
  if (step.kind === 'timed' || step.kind === 'reps') return true;
  return step.kind === 'hold' && phase === 'work';
}
