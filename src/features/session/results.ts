/**
 * Converts what happened in a session into plan-engine results and a "small win". Pure and tested.
 */
import type { Catalogue, ExerciseRating, Feeling, ItemResult, Session, Slot } from '@/engine/types';

export type LoggedSet = { exerciseId: string; setNo: number; reps: number | null; seconds: number | null };

/**
 * The finish screen asks one question ("How did it feel?"). It applies to every exercise:
 * easy → easy, good → good, hard → keep as is, very hard → very hard (rules A22–A25, B14).
 */
export function ratingFromFeeling(f: Feeling | null): ExerciseRating | null {
  if (f === 'easy' || f === 'good' || f === 'very_hard') return f;
  return null;
}

export function itemResults(
  logs: LoggedSet[],
  feeling: Feeling | null,
  catalogue: Catalogue,
): ItemResult[] {
  const byExercise = new Map<string, LoggedSet[]>();
  for (const l of logs) byExercise.set(l.exerciseId, [...(byExercise.get(l.exerciseId) ?? []), l]);

  const results: ItemResult[] = [];
  for (const [exerciseId, sets] of byExercise) {
    const ex = catalogue.exercises.find((e) => e.id === exerciseId);
    if (!ex || ex.slot === 'mobility') continue;
    const isHold = !!ex.isHold;
    results.push({
      slot: ex.slot as Slot,
      exerciseId,
      rating: ratingFromFeeling(feeling),
      perSet: sets.sort((a, b) => a.setNo - b.setNo).map((s) => (isHold ? s.seconds ?? 0 : s.reps ?? 0)),
      isHold,
    });
  }
  return results;
}

export type Win =
  | { kind: 'first' }
  | { kind: 'reps'; exerciseId: string; delta: number }
  | { kind: 'hold'; exerciseId: string; delta: number }
  | { kind: 'level'; exerciseId: string }
  | { kind: 'week'; done: number; goal: number }
  | { kind: 'showed_up' };

export type WinInput = {
  isFirstSession: boolean;
  /** exerciseId → this session's sets and the previous session's sets. */
  comparisons: { exerciseId: string; isHold: boolean; now: number[]; before: number[] }[];
  /** Exercises that are new levels for this user. */
  newLevelExerciseIds: string[];
  week: { done: number; goal: number; reachedNow: boolean };
};

const best = (xs: number[]) => (xs.length ? Math.max(...xs) : 0);

/** One true, specific win (E-design §9; finish screen in USER_FLOW §6). Never invents progress. */
export function pickWin(input: WinInput): Win {
  if (input.isFirstSession) return { kind: 'first' };

  let topReps: Win | null = null;
  let topHold: Win | null = null;
  for (const c of input.comparisons) {
    if (!c.before.length || !c.now.length) continue;
    const delta = best(c.now) - best(c.before);
    if (delta <= 0) continue;
    if (c.isHold) {
      if (!topHold || (topHold.kind === 'hold' && delta > topHold.delta)) topHold = { kind: 'hold', exerciseId: c.exerciseId, delta };
    } else if (!topReps || (topReps.kind === 'reps' && delta > topReps.delta)) {
      topReps = { kind: 'reps', exerciseId: c.exerciseId, delta };
    }
  }
  if (topReps) return topReps;
  if (topHold) return topHold;
  if (input.newLevelExerciseIds.length) return { kind: 'level', exerciseId: input.newLevelExerciseIds[0] };
  if (input.week.reachedNow) return { kind: 'week', done: input.week.done, goal: input.week.goal };
  return { kind: 'showed_up' };
}

/** Short label for a session's focus, used on the Today card. */
export function focusKey(session: Session): 'A' | 'B' | 'seven' | 'mobility' {
  if (session.kind === 'mobility') return 'mobility';
  if (session.kind === 'seven') return 'seven';
  return session.variant ?? 'A';
}
