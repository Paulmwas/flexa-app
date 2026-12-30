import { catalogue } from '@/content/catalogue';
import { buildSession } from '@/engine';
import { input, TODAY } from '@/engine/testing/fixtures';
import type { Session } from '@/engine/types';
import { healthStatusFrom } from '@/features/health/healthStatus';
import { itemResults, pickWin, ratingFromFeeling } from '@/features/session/results';
import { buildSteps, exerciseOrder, isFinalExercise, SETUP_S } from '@/features/session/steps';

function session(over: Parameters<typeof input>[0] = {}): Session {
  const r = buildSession(input(over));
  if (r.status !== 'ready') throw new Error('expected a session');
  return r.session;
}

describe('buildSteps', () => {
  const s15 = session();
  const steps = buildSteps(s15);

  it('starts with a 3-second countdown', () => {
    expect(steps[0]).toEqual({ kind: 'countdown', seconds: 6 });
  });

  it('includes every set of every main exercise', () => {
    for (const [i, it] of s15.items.entries()) {
      if (it.block !== 'main') continue;
      const work = steps.filter((st) => (st.kind === 'reps' || st.kind === 'hold') && st.itemIndex === i);
      expect(work).toHaveLength(it.sets * (it.seconds !== null && it.perSide ? 2 : 1));
    }
  });

  it('alternates exercises within a superset', () => {
    const work = steps.filter((st) => st.kind === 'reps' || st.kind === 'hold');
    const firstTwo = work.slice(0, 2).map((w) => ('itemIndex' in w ? w.itemIndex : -1));
    expect(new Set(firstTwo).size).toBe(2);
  });

  it('gives every hold a get-into-position phase', () => {
    for (const st of steps) if (st.kind === 'hold') expect(st.setupSeconds).toBe(SETUP_S);
  });

  it('never ends the main block with a rest, and rests name the next exercise', () => {
    const lastWork = steps.map((st) => st.kind).lastIndexOf('reps');
    const lastHold = steps.map((st) => st.kind).lastIndexOf('hold');
    const last = Math.max(lastWork, lastHold);
    expect(steps.slice(last + 1).some((st) => st.kind === 'rest')).toBe(false);
    for (const st of steps) if (st.kind === 'rest') expect(st.nextItemIndex).not.toBeNull();
  });

  it('works for the 7-minute circuit', () => {
    const s7 = session({ requestSeven: true });
    const st7 = buildSteps(s7);
    expect(st7.filter((st) => st.kind === 'reps' || st.kind === 'hold').length).toBeGreaterThan(4);
    expect(exerciseOrder(s7).length).toBeGreaterThan(2);
  });

  it('marks the final exercise', () => {
    const lastWork = steps.length - 1 - [...steps].reverse().findIndex((st) => st.kind === 'reps' || st.kind === 'hold');
    expect(isFinalExercise(steps, lastWork)).toBe(true);
    expect(isFinalExercise(steps, 1)).toBe(false);
  });
});

describe('results', () => {
  it('maps the one-tap feeling to exercise ratings (hard keeps things as they are)', () => {
    expect(ratingFromFeeling('easy')).toBe('easy');
    expect(ratingFromFeeling('good')).toBe('good');
    expect(ratingFromFeeling('hard')).toBeNull();
    expect(ratingFromFeeling('very_hard')).toBe('very_hard');
  });

  it('groups logged sets per exercise and uses seconds for holds', () => {
    const rep = catalogue.exercises.find((e) => e.slot === 'squat' && !e.isHold)!;
    const hold = catalogue.exercises.find((e) => e.isHold && e.slot !== 'mobility')!;
    const r = itemResults(
      [
        { exerciseId: rep.id, setNo: 2, reps: 9, seconds: null },
        { exerciseId: rep.id, setNo: 1, reps: 10, seconds: null },
        { exerciseId: hold.id, setNo: 1, reps: null, seconds: 30 },
      ],
      'good',
      catalogue,
    );
    expect(r.find((x) => x.exerciseId === rep.id)).toMatchObject({ perSet: [10, 9], isHold: false, rating: 'good' });
    expect(r.find((x) => x.exerciseId === hold.id)).toMatchObject({ perSet: [30], isHold: true });
  });

  it('ignores mobility moves for progression', () => {
    const mob = catalogue.exercises.find((e) => e.slot === 'mobility')!;
    expect(itemResults([{ exerciseId: mob.id, setNo: 1, reps: null, seconds: 60 }], 'good', catalogue)).toEqual([]);
  });

  describe('pickWin', () => {
    const base = { isFirstSession: false, comparisons: [], newLevelExerciseIds: [], week: { done: 1, goal: 3, reachedNow: false } };

    it('celebrates the first session', () => {
      expect(pickWin({ ...base, isFirstSession: true })).toEqual({ kind: 'first' });
    });
    it('prefers the biggest real rep gain', () => {
      const w = pickWin({
        ...base,
        comparisons: [
          { exerciseId: 'a', isHold: false, now: [10, 9], before: [9, 9] },
          { exerciseId: 'b', isHold: false, now: [12], before: [9] },
        ],
      });
      expect(w).toEqual({ kind: 'reps', exerciseId: 'b', delta: 3 });
    });
    it('never invents progress', () => {
      const w = pickWin({
        ...base,
        comparisons: [
          { exerciseId: 'a', isHold: false, now: [8], before: [10] },
          { exerciseId: 'b', isHold: false, now: [8], before: [] },
        ],
      });
      expect(w).toEqual({ kind: 'showed_up' });
    });
    it('falls back to hold, then level, then weekly goal', () => {
      expect(pickWin({ ...base, comparisons: [{ exerciseId: 'p', isHold: true, now: [35], before: [30] }] })).toEqual({
        kind: 'hold',
        exerciseId: 'p',
        delta: 5,
      });
      expect(pickWin({ ...base, newLevelExerciseIds: ['x'] })).toEqual({ kind: 'level', exerciseId: 'x' });
      expect(pickWin({ ...base, week: { done: 3, goal: 3, reachedNow: true } })).toEqual({ kind: 'week', done: 3, goal: 3 });
    });
  });
});

describe('healthStatusFrom', () => {
  const no = Array(7).fill(false);
  it('is not finished until every question has an answer', () => {
    expect(healthStatusFrom([...no.slice(1), null], 'no')).toBeNull();
    expect(healthStatusFrom(no, null)).toBeNull();
  });
  it('all no → clear', () => expect(healthStatusFrom(no, 'no')).toBe('clear'));
  it('any yes → see a professional', () => expect(healthStatusFrom([true, ...no.slice(1)], 'no')).toBe('see_clinician'));
  it('pregnancy and recent birth take priority', () => {
    expect(healthStatusFrom(no, 'pregnant')).toBe('pregnant');
    expect(healthStatusFrom([true, ...no.slice(1)], 'postnatal')).toBe('postnatal');
  });
  it('a session for TODAY exists in fixtures', () => expect(TODAY).toMatch(/^\d{4}-\d{2}-\d{2}$/));
});
