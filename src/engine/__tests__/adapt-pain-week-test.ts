import { adaptAfterSession, initialState } from '../adapt';
import { addDays } from '../dates';
import { respondToPain } from '../pain';
import type { ItemResult, TrainingState } from '../types';
import { nextTrainingDate, trainingDates, weeklyProgress } from '../week';
import { ctxFor, defaultSettings, done, emptyHistory, ex, pain, TODAY } from '../testing/fixtures';

const rep = (over: Partial<ItemResult> = {}): ItemResult => ({
  slot: 'push_h',
  exerciseId: 'push_h.wall',
  rating: 'good',
  perSet: [10, 10],
  isHold: false,
  ...over,
});

function run(state: TrainingState, results: ItemResult[], times = 1, ctx = ctxFor()) {
  let s = state;
  let fired: string[] = [];
  for (let i = 0; i < times; i++) {
    const r = adaptAfterSession(s, results, ctx);
    s = r.state;
    fired = fired.concat(r.firedRules);
  }
  return { state: s, fired };
}

describe('initialState', () => {
  it('starts new and returning users at level 1, others at level 2', () => {
    expect(initialState('new').slots.push_h.level).toBe(1);
    expect(initialState('returning').slots.pull_h.level).toBe(1);
    expect(initialState('most_weeks').slots.squat.level).toBe(2);
  });
});

describe('adaptAfterSession', () => {
  it('good → +1 rep up to 15 (A25)', () => {
    const { state, fired } = run(initialState('new'), [rep()]);
    expect(state.slots.push_h.reps).toBe(9);
    expect(fired).toContain('A25');
    expect(run(initialState('new'), [rep()], 20).state.slots.push_h.reps).toBe(15);
  });

  it('good on a hold → +5 s up to 45', () => {
    const { state } = run(initialState('new'), [rep({ slot: 'core_front', isHold: true, perSet: [20] })], 10);
    expect(state.slots.core_front.seconds).toBe(45);
  });

  it('easy at the top of the range twice in a row → next level (A22)', () => {
    const top = rep({ rating: 'easy', perSet: [15, 15] });
    const once = run(initialState('new'), [top]);
    expect(once.state.slots.push_h.level).toBe(1);
    const twice = run(initialState('new'), [top], 2);
    expect(twice.state.slots.push_h.level).toBe(2);
    expect(twice.state.slots.push_h.reps).toBe(8);
    expect(twice.fired).toContain('A22');
  });

  it('easy but not at the top only adds reps', () => {
    const { state } = run(initialState('new'), [rep({ rating: 'easy', perSet: [10, 10] })], 2);
    expect(state.slots.push_h.level).toBe(1);
    expect(state.slots.push_h.reps).toBe(10);
  });

  it('at the top level with no harder move → +1 set instead (A22)', () => {
    const s = initialState('new');
    s.slots.pull_v = { ...s.slots.pull_v, level: 1 };
    // pull_v level 2 needs a band; without one there is nothing harder.
    const { state } = run(s, [rep({ slot: 'pull_v', exerciseId: 'pull_v.floor_angels', rating: 'easy', perSet: [15, 15] })], 2);
    expect(state.slots.pull_v.level).toBe(1);
    expect(state.slots.pull_v.extraSets).toBe(1);
  });

  it('a new level giving under 6 reps → back one level with slow lowering (A23)', () => {
    const top = rep({ rating: 'easy', perSet: [15, 15] });
    const raised = run(initialState('new'), [top], 2).state;
    const { state, fired } = run(raised, [rep({ exerciseId: 'push_h.incline', rating: 'very_hard', perSet: [4, 3] })]);
    expect(state.slots.push_h.level).toBe(1);
    expect(state.slots.push_h.slowTempo).toBe(true);
    expect(fired).toContain('A23');
  });

  it('very hard twice in a row → 2 fewer reps, or a level down (A24)', () => {
    const s = initialState('most_weeks');
    s.slots.push_h = { ...s.slots.push_h, reps: 12 };
    const vh = rep({ rating: 'very_hard', perSet: [8, 7] });
    expect(run(s, [vh], 1).state.slots.push_h.reps).toBe(12);
    const twice = run(s, [vh], 2);
    expect(twice.state.slots.push_h.reps).toBe(10);
    expect(twice.fired).toContain('A24');

    const low = initialState('most_weeks'); // level 2, reps 8
    expect(run(low, [vh], 2).state.slots.push_h.level).toBe(1);
  });

  it('never moves up after "very hard" (B14 spirit)', () => {
    const { state } = run(initialState('new'), [rep({ rating: 'very_hard', perSet: [15, 15] })], 5);
    expect(state.slots.push_h.level).toBe(1);
  });

  it('counts down avoid flags once per session (A8)', () => {
    const s = { ...initialState('new'), avoid: { 'push_h.wall': 2 } };
    const one = run(s, []).state;
    expect(one.avoid['push_h.wall']).toBe(1);
    expect(run(one, []).state.avoid['push_h.wall']).toBeUndefined();
  });

  it('does not mutate the previous state', () => {
    const s = initialState('new');
    const copy = JSON.parse(JSON.stringify(s));
    run(s, [rep({ rating: 'easy', perSet: [15, 15] })], 2);
    expect(s).toEqual(copy);
  });
});

describe('respondToPain', () => {
  const state = initialState('most_weeks');

  it('chest pain / dizzy → end the session (A5)', () => {
    const r = respondToPain('cardiac', ex('squat.bodyweight'), null, TODAY, emptyHistory, state, ctxFor());
    expect(r.action).toBe('end_session');
    expect(r.messages).toContain('stop_today');
  });

  it('sharp pain → swap to something easier and avoid it for 2 sessions (A8)', () => {
    const r = respondToPain('sharp', ex('push_h.knee'), 'wrist', TODAY, emptyHistory, state, ctxFor());
    expect(r.action).toBe('swap_exercise');
    expect(r.state.avoid['push_h.knee']).toBe(2);
    expect(r.alternatives.length).toBeGreaterThan(0);
    for (const alt of r.alternatives) {
      expect(alt.id).not.toBe('push_h.knee');
      expect(alt.loads).not.toContain('wrist');
    }
  });

  it('third sharp report for one area in 14 days → clinician advice (A9)', () => {
    const history = { ...emptyHistory, pain: [pain(addDays(TODAY, -3), { bodyArea: 'knee' }), pain(addDays(TODAY, -9), { bodyArea: 'knee' })] };
    const r = respondToPain('sharp', ex('lunge.reverse'), 'knee', TODAY, history, state, ctxFor());
    expect(r.messages).toContain('pain_area_clinician');
    expect(r.firedRules).toContain('A9');
  });

  it('very sore → switch to other muscles, session still counts (A10)', () => {
    expect(respondToPain('sore', null, null, TODAY, emptyHistory, state, ctxFor()).action).toBe('switch_to_other_muscles');
  });

  it('tired → the user chooses', () => {
    expect(respondToPain('tired', null, null, TODAY, emptyHistory, state, ctxFor()).action).toBe('offer_choice');
  });
});

describe('week helpers', () => {
  it('lists planned dates for the week (A11)', () => {
    expect(trainingDates(defaultSettings, '2027-01-11')).toEqual(['2027-01-11', '2027-01-13', '2027-01-15']);
  });

  it('finds the next training day for the tomorrow preview', () => {
    expect(nextTrainingDate(defaultSettings, '2027-01-13')).toBe('2027-01-15');
    expect(nextTrainingDate(defaultSettings, '2027-01-15')).toBe('2027-01-18');
  });

  it('weekly progress counts any completed session, one per day, and resets on Monday (B5, B6, B10)', () => {
    const history = {
      ...emptyHistory,
      sessions: [
        done('2027-01-08'), // previous week
        done('2027-01-11', { kind: 'seven' }),
        done('2027-01-12'),
        done('2027-01-12', { kind: 'seven' }),
      ],
    };
    expect(weeklyProgress(history, defaultSettings, TODAY)).toEqual({ weekStart: '2027-01-11', done: 2, goal: 3 });
  });
});
