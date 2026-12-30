import { catalogue } from '@/content/catalogue';
import { addDays, buildSession, initialState, mondayOf } from '@/engine';
import { defaultSettings, done, emptyHistory, input, regularHistory, TODAY } from '@/engine/testing/fixtures';
import type { History } from '@/engine/types';
import { planReminders, reminderTimeFor, GENTLE_OFFSETS } from '@/features/reminders/planReminders';
import { progressSummary, weekPlan } from '@/features/progress/summary';
import { buildSteps } from '@/features/session/steps';

// TODAY = 2027-01-13, a Wednesday. Training days Mon/Wed/Fri.
const remind = { enabled: true, time: '05:45', daysOfWeek: [1, 3, 5], pausedUntil: null };

describe('planReminders', () => {
  it('schedules nothing when reminders are off', () => {
    expect(planReminders({ settings: { ...remind, enabled: false }, today: TODAY, nowMinutes: 0, doneToday: false })).toEqual([]);
  });

  it('only on training days, at most one per day, for the next 7 days', () => {
    const r = planReminders({ settings: remind, today: TODAY, nowMinutes: 0, doneToday: false });
    const daily = r.filter((x) => x.kind === 'daily').map((x) => x.date);
    expect(daily).toEqual(['2027-01-13', '2027-01-15', '2027-01-18']);
    expect(new Set(r.map((x) => x.date)).size).toBe(r.length);
  });

  it('skips today when already trained or when the time has passed', () => {
    const doneToday = planReminders({ settings: remind, today: TODAY, nowMinutes: 0, doneToday: true });
    expect(doneToday.some((x) => x.date === TODAY)).toBe(false);
    const late = planReminders({ settings: remind, today: TODAY, nowMinutes: 6 * 60, doneToday: false });
    expect(late.some((x) => x.date === TODAY)).toBe(false);
  });

  it('after a week without opening: one gentle message a week for 3 weeks, then silence', () => {
    const gentle = planReminders({ settings: remind, today: TODAY, nowMinutes: 0, doneToday: false }).filter(
      (x) => x.kind === 'gentle',
    );
    expect(gentle.map((x) => x.date)).toEqual(GENTLE_OFFSETS.map((o) => addDays(TODAY, o)));
    expect(GENTLE_OFFSETS.every((o) => o >= 7)).toBe(true);
  });

  it('respects a 1-week pause', () => {
    const r = planReminders({
      settings: { ...remind, pausedUntil: addDays(TODAY, 6) },
      today: TODAY,
      nowMinutes: 0,
      doneToday: false,
    });
    expect(r.filter((x) => x.kind === 'daily')).toEqual([]);
    expect(r.filter((x) => x.kind === 'gentle')).toHaveLength(3);
  });

  it('defaults to 15 minutes before training, wrapping at midnight', () => {
    expect(reminderTimeFor('06:00')).toBe('05:45');
    expect(reminderTimeFor('00:10')).toBe('23:55');
  });
});

describe('weekPlan', () => {
  it('marks done, today, planned and rest days', () => {
    const history: History = { ...emptyHistory, sessions: [done('2027-01-11')] };
    const w = weekPlan(history, defaultSettings, TODAY);
    expect(w.map((d) => d.status)).toEqual(['done', 'rest', 'today', 'rest', 'planned', 'rest', 'rest']);
  });

  it('never marks a past day as missed: it is simply rest', () => {
    const w = weekPlan(emptyHistory, defaultSettings, TODAY);
    expect(w[0].status).toBe('rest');
  });
});

describe('progressSummary', () => {
  it('counts sessions and weeks active, and finds bests', () => {
    const history = regularHistory(3);
    const rep = catalogue.exercises.find((e) => e.slot === 'squat' && !e.isHold)!;
    const s = progressSummary(
      history,
      [
        { exerciseId: rep.id, reps: 8, seconds: null, date: '2027-01-04' },
        { exerciseId: rep.id, reps: 12, seconds: null, date: '2027-01-11' },
      ],
      catalogue,
      initialState('returning'),
    );
    expect(s.sessions).toBe(history.sessions.length);
    // 21 days back from a Wednesday touches 4 calendar weeks.
    expect(s.weeksActive).toBe(new Set(history.sessions.map((x) => mondayOf(x.date))).size);
    expect(s.weeksActive).toBe(4);
    expect(s.best).toEqual([{ exerciseId: rep.id, value: 12, isHold: false, date: '2027-01-11' }]);
    expect(s.levels.every((l) => l.level >= 1 && l.level <= 4)).toBe(true);
  });
});

describe('Phase 3 acceptance: simulated 14-day gap → one-tap scaled session', () => {
  // Trained regularly, then nothing for 14 days.
  const gapToday = addDays(TODAY, 14);
  const lastSessions = regularHistory(4); // ends just before TODAY
  const base = input({ today: gapToday, history: lastSessions });

  it('today has a ready session straight away (Start is the one tap)', () => {
    const r = buildSession(base);
    expect(r.status).toBe('ready');
  });

  it('is lighter than the same session without the gap, and welcomes the user back', () => {
    const after = buildSession(base);
    const normal = buildSession(input({ today: gapToday, history: regularHistory(4, gapToday) }));
    if (after.status !== 'ready' || normal.status !== 'ready') throw new Error('expected sessions');
    const sets = (s: typeof after.session) => s.items.filter((i) => i.block === 'main').reduce((n, i) => n + i.sets, 0);
    expect(sets(after.session)).toBeLessThan(sets(normal.session));
    expect(after.session.label).toBe('welcome_back');
    expect(after.session.messages).toContain('welcome_back');
    // The player can run it.
    expect(buildSteps(after.session).length).toBeGreaterThan(5);
  });
});
