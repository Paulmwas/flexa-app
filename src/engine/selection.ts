/**
 * Choosing a safe exercise for a slot — rules A1 (gentle kit limits), A3, A8, A9, A35–A39.
 */
import { GENTLE } from './safety';
import type { BodyArea, Catalogue, Exercise, Requirement, Slot } from './types';

export type SelectionContext = {
  catalogue: Catalogue;
  available: Requirement[];
  maxLevel: number;
  excludeSupine: boolean;
  excludeBalance: boolean;
  excludedAreas: BodyArea[];
  /** exerciseId → sessions remaining to avoid (rule A8). */
  avoid: Record<string, number>;
  gentle: boolean;
};

export function isAllowed(ex: Exercise, ctx: SelectionContext): boolean {
  if (ex.retired) return false;
  if (ex.level > ctx.maxLevel) return false;
  // A35–A38: only kit the user has, and table/door moves only after the safety confirmation.
  if (!ex.requires.every((r) => ctx.available.includes(r))) return false;
  if (ctx.gentle && ex.requires.some((r) => (GENTLE.excludedRequirements as readonly string[]).includes(r))) {
    return false;
  }
  if (ctx.excludeSupine && ex.supine) return false;
  if (ctx.excludeBalance && ex.balance) return false;
  if (ex.loads.some((a) => ctx.excludedAreas.includes(a))) return false;
  if ((ctx.avoid[ex.id] ?? 0) > 0) return false;
  return true;
}

/**
 * The hardest allowed exercise in the slot at or below the target level.
 * Ties at the same level keep catalogue order (no-kit options are listed first).
 */
export function pickExercise(
  slot: Slot,
  targetLevel: number,
  ctx: SelectionContext,
  exclude: ReadonlySet<string> = new Set(),
): Exercise | null {
  const candidates = ctx.catalogue.exercises
    .filter((e) => e.slot === slot && e.level <= targetLevel && !exclude.has(e.id) && isAllowed(e, ctx))
    .sort((a, b) => b.level - a.level);
  return candidates[0] ?? null;
}

/** Is there an allowed exercise one level above? Used by progression (rule A22). */
export function hasHarder(slot: Slot, level: number, ctx: SelectionContext): boolean {
  return ctx.catalogue.exercises.some(
    (e) => e.slot === slot && e.level === level + 1 && isAllowed(e, { ...ctx, maxLevel: level + 1 }),
  );
}

/** Easier alternatives for a pain swap: same slot, lower level first (rule A8). */
export function easierAlternatives(exercise: Exercise, ctx: SelectionContext): Exercise[] {
  return ctx.catalogue.exercises
    .filter(
      (e) =>
        e.slot === exercise.slot &&
        e.id !== exercise.id &&
        e.level < exercise.level &&
        isAllowed(e, ctx),
    )
    .sort((a, b) => b.level - a.level);
}
