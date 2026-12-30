/** Public API of the Flexa plan engine. Pure functions only. */
export { adaptAfterSession, initialState, SLOTS, type StartingPoint } from './adapt';
export { buildSession, estimateMinutes, selectionContextFor } from './buildSession';
export { addDays, daysBetween, isoWeekday, mondayOf } from './dates';
export { AVOID_SESSIONS, respondToPain, type PainAction, type PainResponse } from './pain';
export { daysAway, returnAdjustment } from './returnScaling';
export { decideSafety, GENTLE, painfulAreas } from './safety';
export { easierAlternatives, pickExercise, type SelectionContext } from './selection';
export { RANGES } from './templates';
export * from './types';
export {
  alreadyTrainedToday,
  isRechargeWeek,
  nextTrainingDate,
  trainingDates,
  weeklyProgress,
} from './week';
