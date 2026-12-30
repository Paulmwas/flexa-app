/**
 * What happens when the user taps "Something hurts" — rules A5, A8, A9, A10.
 */
import { daysBetween } from './dates';
import { easierAlternatives, isAllowed, type SelectionContext } from './selection';
import type { BodyArea, Exercise, History, ISODate, MessageKey, PainKind, TrainingState } from './types';

export type PainAction =
  /** A5: end the session now; no more training today. */
  | 'end_session'
  /** A8: stop this exercise; offer alternatives. */
  | 'swap_exercise'
  /** A10: switch the rest of the session to other muscles or gentle work; it still counts. */
  | 'switch_to_other_muscles'
  /** Tired: let the user choose — finish this exercise and end, go 7-min, or keep going. */
  | 'offer_choice';

export type PainResponse = {
  action: PainAction;
  alternatives: Exercise[];
  state: TrainingState;
  messages: MessageKey[];
  firedRules: string[];
};

/** Sessions to skip an exercise after a sharp-pain report (A8). */
export const AVOID_SESSIONS = 2;

export function respondToPain(
  kind: PainKind,
  exercise: Exercise | null,
  bodyArea: BodyArea | null,
  today: ISODate,
  history: History,
  state: TrainingState,
  ctx: SelectionContext,
): PainResponse {
  switch (kind) {
    case 'cardiac':
      return { action: 'end_session', alternatives: [], state, messages: ['stop_today'], firedRules: ['A5'] };

    case 'sharp': {
      const firedRules = ['A8'];
      const messages: MessageKey[] = [];
      const avoid = { ...state.avoid };
      if (exercise) avoid[exercise.id] = AVOID_SESSIONS;
      const nextCtx = { ...ctx, avoid };

      let alternatives: Exercise[] = [];
      if (exercise) {
        alternatives = easierAlternatives(exercise, nextCtx).filter(
          (e) => !bodyArea || !e.loads.includes(bodyArea),
        );
        // Or a different pattern that does not load the sore area.
        const other = ctx.catalogue.exercises.find(
          (e) =>
            e.slot !== exercise.slot &&
            e.slot !== 'mobility' &&
            e.level <= 2 &&
            isAllowed(e, nextCtx) &&
            !e.loads.includes(bodyArea ?? exercise.loads[0]),
        );
        if (other) alternatives.push(other);
      }

      // A9: third sharp-pain report for this area within 14 days (counting this one).
      const area = bodyArea ?? exercise?.loads[0] ?? null;
      if (area) {
        const earlier = history.pain.filter(
          (p) => p.kind === 'sharp' && p.bodyArea === area && daysBetween(p.date, today) <= 13 && p.date <= today,
        ).length;
        if (earlier + 1 >= 3) {
          messages.push('pain_area_clinician');
          firedRules.push('A9');
        }
      }

      return { action: 'swap_exercise', alternatives, state: { ...state, avoid }, messages, firedRules };
    }

    case 'sore':
      return {
        action: 'switch_to_other_muscles',
        alternatives: [],
        state,
        messages: ['sore_other_muscles'],
        firedRules: ['A10'],
      };

    case 'tired':
      return { action: 'offer_choice', alternatives: [], state, messages: [], firedRules: [] };
  }
}
