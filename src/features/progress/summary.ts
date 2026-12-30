/**
 * Plan-tab week and Progress-tab summary. Pure and tested.
 * Progress is about strength and showing up: reps, holds, levels, weeks active.
 * Never body weight, never calories (A rule 40).
 */
import { addDays, isoWeekday, mondayOf } from '@/engine/dates';
import type { Catalogue, History, ISODate, Settings, Slot, TrainingState } from '@/engine/types';

export type DayStatus = 'done' | 'today' | 'planned' | 'rest';
export type PlanDay = { date: ISODate; weekday: number; status: DayStatus };

export function weekPlan(history: History, settings: Settings, today: ISODate): PlanDay[] {
  const monday = mondayOf(today);
  const done = new Set(history.sessions.filter((s) => s.completed).map((s) => s.date));
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    const weekday = i + 1;
    let status: DayStatus = 'rest';
    if (done.has(date)) status = 'done';
    else if (date === today) status = settings.daysOfWeek.includes(weekday) ? 'today' : 'rest';
    else if (date > today && settings.daysOfWeek.includes(weekday)) status = 'planned';
    return { date, weekday, status };
  });
}

export type SetRow = { exerciseId: string; reps: number | null; seconds: number | null; date: string };

export type ProgressSummary = {
  sessions: number;
  weeksActive: number;
  levels: { slot: Slot; level: number }[];
  best: { exerciseId: string; value: number; isHold: boolean; date: string }[];
  recent: History['sessions'];
};

export function progressSummary(
  history: History,
  sets: SetRow[],
  catalogue: Catalogue,
  state: TrainingState,
  limits = { best: 6, recent: 10 },
): ProgressSummary {
  const completed = history.sessions.filter((s) => s.completed);
  const weeks = new Set(completed.map((s) => mondayOf(s.date)));

  const levels = (Object.keys(state.slots) as Slot[]).map((slot) => ({ slot, level: state.slots[slot].level }));

  const bestBy = new Map<string, { value: number; isHold: boolean; date: string }>();
  for (const s of sets) {
    const ex = catalogue.exercises.find((e) => e.id === s.exerciseId);
    if (!ex || ex.slot === 'mobility') continue;
    const isHold = !!ex.isHold;
    const value = isHold ? s.seconds ?? 0 : s.reps ?? 0;
    if (value <= 0) continue;
    const prev = bestBy.get(s.exerciseId);
    if (!prev || value > prev.value) bestBy.set(s.exerciseId, { value, isHold, date: s.date });
  }
  const best = [...bestBy.entries()]
    .map(([exerciseId, v]) => ({ exerciseId, ...v }))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limits.best);

  const recent = [...history.sessions].reverse().slice(0, limits.recent);
  return { sessions: completed.length, weeksActive: weeks.size, levels, best, recent };
}

export { isoWeekday };
