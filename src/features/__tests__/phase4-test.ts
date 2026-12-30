import { findBanned } from '@/content/bannedWords';
import { catalogue } from '@/content/catalogue';
import { COACH_STYLES, coach } from '@/content/coach';
import { foodTips, proteinExamples, tipFor } from '@/content/foodTips';
import { strings } from '@/content/strings.en';
import { addDays, buildSession, initialState, SLOTS, type Session, type TrainingState } from '@/engine';
import { input, noFlags, regularHistory, TODAY } from '@/engine/testing/fixtures';
import { buildSteps, type Step } from '@/features/session/steps';
import { beepGo, beepTick, entryCue, tickCue } from '@/features/session/voiceCues';
import { whyReasons } from '@/features/session/why';

function ready(r: ReturnType<typeof buildSession>): Session {
  if (r.status !== 'ready') throw new Error(`expected a ready session, got ${r.reason}`);
  return r.session;
}
const mainSets = (s: Session) => s.items.filter((i) => i.block === 'main').reduce((n, i) => n + i.sets, 0);
const levelOf = (id: string) => catalogue.exercises.find((e) => e.id === id)!.level;
const mainLevels = (s: Session) => s.items.filter((i) => i.block === 'main').map((i) => levelOf(i.exerciseId));

/** Every line a coach style can produce, with sample arguments. */
function coachLines(style: (typeof COACH_STYLES)[number], address: boolean): string[] {
  const l = coach({ style, address });
  return [
    l.start(15),
    l.midSet,
    l.rest(30),
    l.lastSet,
    l.finish,
    l.welcomeBack,
    l.badDay,
    l.tomorrow('Back + posture', 15, 'Friday'),
    l.pain,
    l.halfway,
  ];
}

describe('recharge week (A27, A28)', () => {
  it('a chosen recharge week halves the sets, keeps the exercises and says so', () => {
    const normal = ready(buildSession(input()));
    const chosen = ready(buildSession(input({ chooseRecharge: true })));
    expect(chosen.label).toBe('recharge');
    expect(chosen.messages).toContain('recharge_week');
    expect(chosen.firedRules).toContain('A28');
    expect(mainSets(chosen)).toBeLessThan(mainSets(normal));
    expect(chosen.items.map((i) => i.exerciseId)).toEqual(normal.items.map((i) => i.exerciseId));
    expect(chosen.rir).toBeGreaterThan(normal.rir);
  });

  it('is offered, never forced, after very hard sessions and a bad night', () => {
    const h = regularHistory(4);
    const recent = h.sessions.slice(-2).map((s) => ({ ...s, feeling: 'very_hard' as const }));
    const history = { ...h, sessions: [...h.sessions.slice(0, -2), ...recent] };
    const s = ready(buildSession(input({ history, flags: { ...noFlags, sleptBadly: true } })));
    expect(s.offers).toContain('recharge_week');
    expect(s.label).not.toBe('recharge');
  });
});

describe('slept badly → shorter or easier (A29)', () => {
  it('offers both choices', () => {
    const s = ready(buildSession(input({ flags: { ...noFlags, sleptBadly: true } })));
    expect(s.offers).toEqual(expect.arrayContaining(['shorter', 'easier']));
  });

  it('"easier" means one level down and more reps in reserve, and stops offering it', () => {
    const flags = { ...noFlags, sleptBadly: true };
    const base = initialState('returning');
    const state: TrainingState = {
      ...base,
      slots: Object.fromEntries(SLOTS.map((k) => [k, { ...base.slots[k], level: 3 }])) as TrainingState['slots'],
    };
    const normal = ready(buildSession(input({ flags, state })));
    const easier = ready(buildSession(input({ flags, state, requestEasier: true })));
    expect(easier.rir).toBeGreaterThan(normal.rir);
    expect(Math.max(...mainLevels(easier))).toBeLessThanOrEqual(Math.max(...mainLevels(normal)));
    expect(mainLevels(easier).reduce((a, b) => a + b, 0)).toBeLessThan(mainLevels(normal).reduce((a, b) => a + b, 0));
    expect(easier.offers).not.toContain('easier');
  });
});

describe('coach styles (E §7)', () => {
  it.each(COACH_STYLES)('%s lines pass the kindness check', (style) => {
    for (const address of [true, false]) {
      for (const line of coachLines(style, address)) expect(findBanned(line)).toEqual([]);
    }
  });

  it('neutral never uses a gendered address; the address can be turned off', () => {
    const words = /\b(brother|sister)\b/i;
    expect(coachLines('neutral', true).some((l) => words.test(l))).toBe(false);
    expect(coachLines('masculine', false).some((l) => words.test(l))).toBe(false);
    expect(coachLines('feminine', false).some((l) => words.test(l))).toBe(false);
    expect(coachLines('masculine', true).some((l) => words.test(l))).toBe(true);
  });

  it('the safety line keeps its meaning in every style: stop, then swap or rest/end', () => {
    for (const style of COACH_STYLES) {
      const pain = coach({ style, address: true }).pain.toLowerCase();
      expect(pain).toContain('stop');
      expect(pain).toContain('swap');
    }
  });

  it('welcome-back lines never mention how long the person was away', () => {
    for (const style of COACH_STYLES) {
      expect(coach({ style, address: true }).welcomeBack).not.toMatch(/\d|\bdays?\b/i);
    }
  });
});

describe('voice cues', () => {
  const s = ready(buildSession(input()));
  const steps = buildSteps(s);
  const lines = coach({ style: 'neutral', address: false });
  const ctx = (step: Step | null, phase: 'setup' | 'work' | null = null) => ({
    session: s,
    step,
    phase,
    nameFor: (i: number) => catalogue.exercises.find((e) => e.id === s.items[i].exerciseId)!.name,
    cueFor: (i: number) => catalogue.exercises.find((e) => e.id === s.items[i].exerciseId)!.cues[0] ?? null,
    lines,
  });

  it('every step has a spoken line, and the end says the finish line', () => {
    for (const st of steps) {
      const phases = st.kind === 'hold' ? (['setup', 'work'] as const) : [null];
      for (const p of phases) expect(entryCue(ctx(st, p))).toBeTruthy();
    }
    expect(entryCue(ctx(null))).toBe(lines.finish);
  });

  it('names the exercise and reps, and calls the last set', () => {
    const reps = steps.filter((x): x is Extract<Step, { kind: 'reps' }> => x.kind === 'reps');
    const last = reps.find((x) => x.setNo === s.items[x.itemIndex].sets && s.items[x.itemIndex].sets > 1)!;
    const name = catalogue.exercises.find((e) => e.id === s.items[last.itemIndex].exerciseId)!.name;
    const line = entryCue(ctx(last))!;
    expect(line).toContain(name);
    expect(line).toContain(`${last.reps} reps`);
    expect(line.startsWith(lines.lastSet)).toBe(true);
  });

  it('a rest names what comes next', () => {
    const rest = steps.find((x): x is Extract<Step, { kind: 'rest' }> => x.kind === 'rest' && x.nextItemIndex !== null)!;
    const next = catalogue.exercises.find((e) => e.id === s.items[rest.nextItemIndex!].exerciseId)!.name;
    expect(entryCue(ctx(rest))).toContain(`Next: ${next}`);
  });

  it('says "ten seconds" once near the end of long timers, never for short ones', () => {
    const rest: Step = { kind: 'rest', seconds: 45, nextItemIndex: null };
    expect(tickCue(rest, null, 11, 10, lines)).toBe('Ten seconds.');
    expect(tickCue(rest, null, 10, 9, lines)).toBeNull();
    expect(tickCue(rest, null, 9, 10, lines)).toBeNull(); // +15 s added
    expect(tickCue({ kind: 'rest', seconds: 15, nextItemIndex: null }, null, 11, 10, lines)).toBeNull();
  });

  it('says "halfway" in long holds only during the work phase', () => {
    const hold: Step = { kind: 'hold', itemIndex: 0, setNo: 1, side: null, seconds: 40, setupSeconds: 5 };
    expect(tickCue(hold, 'work', 21, 20, lines)).toBe(lines.halfway);
    expect(tickCue(hold, 'setup', 3, 2, lines)).toBeNull();
  });
});

describe('why this session', () => {
  it('always explains the day and the levels', () => {
    const r = whyReasons(ready(buildSession(input())));
    expect(r[0]).toBe(strings.why.alternate);
    expect(r).toContain(strings.why.levels);
  });

  it('explains a welcome-back week without counting days', () => {
    const r = whyReasons(ready(buildSession(input({ today: addDays(TODAY, 14) }))));
    expect(r).toContain(strings.why.welcomeBack);
    for (const line of r) expect(line).not.toMatch(/\d+\s*days?/i);
  });

  it('explains a chosen recharge week and an easier session', () => {
    expect(whyReasons(ready(buildSession(input({ chooseRecharge: true }))))).toContain(strings.why.rechargeChosen);
    const easier = ready(buildSession(input({ flags: { ...noFlags, sleptBadly: true }, requestEasier: true })));
    expect(whyReasons(easier)).toContain(strings.why.easierChosen);
  });

  it('explains gentle sessions while the health check is open', () => {
    const s = ready(buildSession(input({ profile: { healthStatus: 'unanswered', clearedByClinician: false, healthCheckedAt: null } })));
    expect(whyReasons(s)).toContain(strings.why.healthUnanswered);
  });
});

describe('food tips (B rules 19–22)', () => {
  const restrictive = /\b(cut|skip|avoid|less|limit|instead of|don't|stop|calorie|diet|weight)\b/i;

  it('only ever suggest adding food, and pass the kindness check', () => {
    for (const t of foodTips) {
      expect(t.text).not.toMatch(restrictive);
      expect(findBanned(t.text)).toEqual([]);
    }
  });

  it('protein amounts are rough examples, not a daily target', () => {
    expect(strings.food.learnIntro).toMatch(/not a target/);
    expect(proteinExamples.every((e) => e.grams > 0 && e.grams < 40)).toBe(true);
  });

  it('one tip per day, the same all day', () => {
    expect(tipFor(TODAY, false)).toEqual(tipFor(TODAY, false));
    const week = Array.from({ length: 7 }, (_, i) => tipFor(addDays(TODAY, i), false).id);
    expect(new Set(week).size).toBeGreaterThan(1);
  });

  it('hides protein tips when told to limit protein', () => {
    for (let i = 0; i < 60; i++) expect(tipFor(addDays(TODAY, i), true).protein).toBe(false);
  });
});

describe('countdown sound (spoken 3-2-1 and beeps)', () => {
  const lines = coach({ style: 'neutral', address: false });
  const countdown = { kind: 'countdown' as const, seconds: 6 };

  it('speaks 3, 2, 1 in the start countdown and nothing before', () => {
    expect(tickCue(countdown, null, 5, 4, lines)).toBeNull();
    expect(tickCue(countdown, null, 4, 3, lines)).toBe('3');
    expect(tickCue(countdown, null, 3, 2, lines)).toBe('2');
    expect(tickCue(countdown, null, 2, 1, lines)).toBe('1');
    expect(tickCue(countdown, null, 1, 0, lines)).toBeNull();
    expect(tickCue(countdown, null, 2, 3, lines)).toBeNull();
  });

  it('beeps on the last 3 seconds of timers of 5 s or more', () => {
    const rest = { kind: 'rest' as const, seconds: 45, nextItemIndex: 1 };
    expect(beepTick(countdown, null, 4, 3)).toBe(true);
    expect(beepTick(rest, null, 2, 1)).toBe(true);
    expect(beepTick(rest, null, 5, 4)).toBe(false);
    expect(beepTick(rest, null, 1, 0)).toBe(false);
    expect(beepTick(rest, null, 2, 3)).toBe(false); // +15 s added
    expect(beepTick({ kind: 'rest', seconds: 4, nextItemIndex: null }, null, 3, 2)).toBe(false);
  });

  it('plays the go beep only when work starts', () => {
    expect(beepGo({ kind: 'timed', itemIndex: 0, setNo: 1, seconds: 30 } as never, null)).toBe(true);
    expect(beepGo({ kind: 'rest', seconds: 30, nextItemIndex: 1 }, null)).toBe(false);
    expect(beepGo(countdown, null)).toBe(false);
    expect(beepGo(null, null)).toBe(false);
  });
});
