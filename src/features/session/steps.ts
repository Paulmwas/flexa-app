/**
 * Turns a session into an ordered list of player steps. Pure and tested.
 * Supersets alternate: round 1 of A, round 1 of B, round 2 of A, round 2 of B…
 */
import type { Session, SessionItem } from '@/engine/types';

/** Long enough for the spoken start line, then "3, 2, 1". */
export const COUNTDOWN_S = 6;
/** "Get into position" before every hold (C-apps §16.1, Freeletics pattern). */
export const SETUP_S = 5;

export type Side = 'left' | 'right' | null;

export type Step =
  | { kind: 'countdown'; seconds: number }
  | { kind: 'timed'; itemIndex: number; seconds: number; block: 'warmup' | 'cooldown' }
  | { kind: 'hold'; itemIndex: number; setNo: number; side: Side; seconds: number; setupSeconds: number }
  | { kind: 'reps'; itemIndex: number; setNo: number; reps: number; perSide: boolean }
  | { kind: 'rest'; seconds: number; nextItemIndex: number | null };

export function buildSteps(session: Session): Step[] {
  const steps: Step[] = [{ kind: 'countdown', seconds: COUNTDOWN_S }];
  const items = session.items;

  items.forEach((it, i) => {
    if (it.block === 'warmup') steps.push({ kind: 'timed', itemIndex: i, seconds: it.seconds ?? 60, block: 'warmup' });
  });

  // Main block, grouped.
  const groups = new Map<number, number[]>();
  items.forEach((it, i) => {
    if (it.block !== 'main') return;
    groups.set(it.group, [...(groups.get(it.group) ?? []), i]);
  });

  const mainSteps: Step[] = [];
  for (const idxs of [...groups.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)) {
    const rounds = Math.max(...idxs.map((i) => items[i].sets));
    for (let r = 1; r <= rounds; r++) {
      for (const i of idxs) {
        const it = items[i];
        if (r > it.sets) continue;
        mainSteps.push(...workSteps(it, i, r));
        if (it.restAfterS > 0) mainSteps.push({ kind: 'rest', seconds: it.restAfterS, nextItemIndex: null });
      }
    }
  }
  // No rest after the very last main step.
  if (mainSteps.at(-1)?.kind === 'rest') mainSteps.pop();
  // Fill in "next" for rest screens.
  for (let s = 0; s < mainSteps.length; s++) {
    const st = mainSteps[s];
    if (st.kind !== 'rest') continue;
    const nxt = mainSteps.slice(s + 1).find((x) => x.kind === 'hold' || x.kind === 'reps');
    st.nextItemIndex = nxt && 'itemIndex' in nxt ? nxt.itemIndex : null;
  }
  steps.push(...mainSteps);

  items.forEach((it, i) => {
    if (it.block === 'cooldown') steps.push({ kind: 'timed', itemIndex: i, seconds: it.seconds ?? 60, block: 'cooldown' });
  });

  return steps;
}

function workSteps(it: SessionItem, itemIndex: number, setNo: number): Step[] {
  if (it.seconds !== null) {
    const sides: Side[] = it.perSide ? ['left', 'right'] : [null];
    return sides.map((side) => ({ kind: 'hold', itemIndex, setNo, side, seconds: it.seconds!, setupSeconds: SETUP_S }));
  }
  return [{ kind: 'reps', itemIndex, setNo, reps: it.reps ?? 10, perSide: it.perSide }];
}

/** Index of the main-block exercise a step belongs to, for the segmented progress bar. */
export function exerciseOrder(session: Session): number[] {
  const seen: number[] = [];
  for (const s of buildSteps(session)) {
    if ((s.kind === 'hold' || s.kind === 'reps') && !seen.includes(s.itemIndex)) seen.push(s.itemIndex);
  }
  return seen;
}

/** True when no later step works on a different exercise (for the "Final exercise" label). */
export function isFinalExercise(steps: Step[], at: number): boolean {
  const cur = steps[at];
  if (!cur || !('itemIndex' in cur)) return false;
  return !steps.slice(at + 1).some((s) => (s.kind === 'hold' || s.kind === 'reps') && s.itemIndex !== cur.itemIndex);
}
