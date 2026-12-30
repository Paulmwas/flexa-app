import { buildSession, estimateMinutes } from '../buildSession';
import { addDays } from '../dates';
import type { BuildResult, Session, SessionMinutes, Slot } from '../types';
import { ex, input, pain, regularHistory, TODAY, done, emptyHistory, defaultSettings } from '../testing/fixtures';

function ready(r: BuildResult): Session {
  if (r.status !== 'ready') throw new Error(`Expected ready, got ${r.status} (${r.reason})`);
  return r.session;
}

const main = (s: Session) => s.items.filter((i) => i.block === 'main');
const setsOf = (s: Session, slots: Slot[]) =>
  main(s).filter((i) => slots.includes(i.slot as Slot)).reduce((n, i) => n + i.sets, 0);

describe('determinism', () => {
  it('gives the same session for the same input', () => {
    expect(buildSession(input())).toEqual(buildSession(input()));
  });
});

describe('session lengths (A14–A17)', () => {
  it.each([7, 15, 25, 40] as SessionMinutes[])('%i-minute session fits its time and has the right shape', (m) => {
    const s = ready(buildSession(input({ settings: { ...defaultSettings, sessionMinutes: m } })));
    expect(s.minutes).toBe(m);
    const est = estimateMinutes(s);
    expect(est).toBeGreaterThanOrEqual(m * 0.6);
    expect(est).toBeLessThanOrEqual(m * 1.3);
    const mainSets = main(s).reduce((n, i) => n + i.sets, 0);
    const expected = { 7: [8, 8], 15: [10, 12], 25: [12, 14], 40: [18, 22] }[m];
    expect(mainSets).toBeGreaterThanOrEqual(expected[0]);
    expect(mainSets).toBeLessThanOrEqual(expected[1]);
  });

  it('only 40-minute sessions have a cool-down (A17)', () => {
    const forM = (m: SessionMinutes) =>
      ready(buildSession(input({ settings: { ...defaultSettings, sessionMinutes: m } }))).items.some((i) => i.block === 'cooldown');
    expect(forM(40)).toBe(true);
    expect(forM(15)).toBe(false);
  });

  it('15+ minute sessions include push, pull, a leg move, hinge, core and a carry (A11)', () => {
    const slots = main(ready(buildSession(input()))).map((i) => i.slot);
    expect(slots).toEqual(expect.arrayContaining(['push_h', 'pull_h', 'hinge', 'carry']));
    expect(slots.some((s) => s === 'squat' || s === 'lunge')).toBe(true);
    expect(slots.some((s) => s.startsWith('core'))).toBe(true);
  });

  it('the 7-minute version can be asked for and is marked "seven"', () => {
    const s = ready(buildSession(input({ requestSeven: true })));
    expect(s.kind).toBe('seven');
    expect(s.minutes).toBe(7);
  });
});

describe('balance (A13)', () => {
  it.each([7, 15, 25, 40] as SessionMinutes[])('%i-minute: pull sets ≥ push sets', (m) => {
    const s = ready(buildSession(input({ settings: { ...defaultSettings, sessionMinutes: m } })));
    expect(setsOf(s, ['pull_h', 'pull_v'])).toBeGreaterThanOrEqual(setsOf(s, ['push_h']));
  });

  it('drops push work if no pull is possible (shoulder pain area)', () => {
    const history = { ...regularHistory(4), pain: [pain(addDays(TODAY, -1)), pain(addDays(TODAY, -3)), pain(addDays(TODAY, -5))] };
    const s = ready(buildSession(input({ history })));
    expect(setsOf(s, ['pull_h', 'pull_v'])).toBeGreaterThanOrEqual(setsOf(s, ['push_h']));
  });
});

describe('safety (A1–A6)', () => {
  it('health check unanswered → gentle only: levels ≤2, ≤15 min, RIR ≥4, no table/backpack (A1)', () => {
    const s = ready(
      buildSession(
        input({
          profile: { healthStatus: 'unanswered', clearedByClinician: false, healthCheckedAt: null },
          settings: { ...defaultSettings, sessionMinutes: 40, available: ['table', 'backpack', 'band'] },
          state: { ...input().state, slots: Object.fromEntries(Object.entries(input().state.slots).map(([k, v]) => [k, { ...v, level: 4 }])) as never },
        }),
      ),
    );
    expect(s.kind).toBe('gentle');
    expect(s.minutes).toBeLessThanOrEqual(15);
    expect(s.rir).toBeGreaterThanOrEqual(4);
    expect(s.messages).toContain('finish_health_check');
    for (const it of main(s)) {
      const e = ex(it.exerciseId);
      expect(e.level).toBeLessThanOrEqual(2);
      expect(e.requires).not.toContain('table');
      expect(e.requires).not.toContain('backpack');
    }
  });

  it('a "yes" answer not yet cleared → gentle + see a clinician (A2)', () => {
    const s = ready(buildSession(input({ profile: { healthStatus: 'see_clinician', clearedByClinician: false, healthCheckedAt: TODAY } })));
    expect(s.kind).toBe('gentle');
    expect(s.messages).toContain('see_clinician');
  });

  it('pregnant, not cleared → mobility only; cleared → gentle with nothing lying flat (A3)', () => {
    const notCleared = ready(buildSession(input({ profile: { healthStatus: 'pregnant', clearedByClinician: false, healthCheckedAt: TODAY } })));
    expect(notCleared.kind).toBe('mobility');
    expect(notCleared.messages).toContain('pregnancy_check');

    const cleared = ready(buildSession(input({ profile: { healthStatus: 'pregnant', clearedByClinician: true, healthCheckedAt: TODAY } })));
    expect(cleared.kind).toBe('gentle');
    for (const it of cleared.items) expect(ex(it.exerciseId).supine ?? false).toBe(false);
  });

  it('postnatal check not done → mobility only (A4)', () => {
    const s = ready(buildSession(input({ profile: { healthStatus: 'postnatal', clearedByClinician: false, healthCheckedAt: TODAY } })));
    expect(s.kind).toBe('mobility');
    expect(s.messages).toContain('postnatal_check');
  });

  it('chest pain / dizziness reported today → no more training today (A5)', () => {
    const history = { ...regularHistory(4), pain: [pain(TODAY, { kind: 'cardiac', bodyArea: null })] };
    const r = buildSession(input({ history }));
    expect(r.status).toBe('blocked');
    if (r.status === 'blocked') {
      expect(r.reason).toBe('cardiac_today');
      expect(r.messages).toContain('stop_today');
    }
  });

  it('after a cardiac-type report, the next session is gentle and asks a health question (A5)', () => {
    const history = { ...regularHistory(4), pain: [pain(addDays(TODAY, -1), { kind: 'cardiac', bodyArea: null })] };
    const s = ready(buildSession(input({ history })));
    expect(s.kind).toBe('gentle');
    expect(s.messages).toContain('health_changed_question');
  });

  it('feeling unwell → 7-minute mobility (A6)', () => {
    const s = ready(buildSession(input({ flags: { sore: false, sleptBadly: false, unwell: true } })));
    expect(s.kind).toBe('mobility');
    expect(s.minutes).toBe(7);
  });

  it('health check over 12 months old → asks again without blocking (A7)', () => {
    const s = ready(buildSession(input({ profile: { healthStatus: 'clear', clearedByClinician: false, healthCheckedAt: '2025-12-01' } })));
    expect(s.kind).toBe('planned');
    expect(s.messages).toContain('health_check_due');
  });
});

describe('missed days and returning (A30–A34)', () => {
  const lastOn = (daysAgo: number) => ({
    sessions: [done(addDays(TODAY, -daysAgo - 14)), done(addDays(TODAY, -daysAgo - 7)), done(addDays(TODAY, -daysAgo))],
    pain: [],
    firstSessionDate: addDays(TODAY, -daysAgo - 14),
  });
  const normal = ready(buildSession(input({ history: lastOn(2) })));

  it('1–3 days away → unchanged (A30)', () => {
    expect(normal.label).toBe('normal');
    expect(normal.messages).not.toContain('welcome_back');
  });

  it('4–13 days away → one fewer set, RIR +1, warm welcome (A31)', () => {
    const s = ready(buildSession(input({ history: lastOn(8) })));
    expect(s.label).toBe('welcome_back');
    expect(s.messages).toContain('welcome_back');
    expect(s.rir).toBe(normal.rir + 1);
    expect(main(s).every((i) => i.sets === 1)).toBe(true);
  });

  it('14–27 days away → welcome-back week at about 60% (A32), still lighter 3 days later', () => {
    const first = ready(buildSession(input({ history: lastOn(20) })));
    expect(first.label).toBe('welcome_back');
    expect(first.firedRules).toContain('A32');

    const h = lastOn(23);
    h.sessions.push(done(addDays(TODAY, -3)));
    const later = ready(buildSession(input({ history: h })));
    expect(later.label).toBe('welcome_back');
  });

  it('28+ days away → fresh start: half the sets, one level easier, RIR ≥3, health question (A33)', () => {
    const levels2 = input().state;
    for (const k of Object.keys(levels2.slots)) levels2.slots[k as Slot] = { ...levels2.slots[k as Slot], level: 3 };
    const s = ready(buildSession(input({ history: lastOn(40), state: levels2 })));
    expect(s.label).toBe('fresh_start');
    expect(s.rir).toBeGreaterThanOrEqual(3);
    expect(s.messages).toEqual(expect.arrayContaining(['fresh_start', 'health_changed_question']));
    for (const it of main(s)) expect(ex(it.exerciseId).level).toBeLessThanOrEqual(2);
  });

  it('a gap never prevents starting: one ready session, no day counts (A34)', () => {
    const s = ready(buildSession(input({ history: lastOn(200) })));
    expect(s.items.length).toBeGreaterThan(0);
    expect(JSON.stringify(s)).not.toMatch(/missed|days_away/i);
  });

  it('never two sessions in one day (A30), but an extra 7 minutes is allowed', () => {
    const history = { ...regularHistory(4), sessions: [...regularHistory(4).sessions, done(TODAY)] };
    const r = buildSession(input({ history }));
    expect(r.status).toBe('blocked');
    expect(buildSession(input({ history, requestSeven: true })).status).toBe('ready');
  });

  it('a brand-new user gets a normal week-1 session', () => {
    const s = ready(buildSession(input({ history: emptyHistory })));
    expect(s.label).toBe('normal');
    expect(s.firedRules).toContain('A26');
  });
});

describe('no equipment (A35–A39)', () => {
  it('with no kit, every session still has a pull and a carry', () => {
    for (const m of [15, 25, 40] as SessionMinutes[]) {
      const s = ready(buildSession(input({ settings: { ...defaultSettings, sessionMinutes: m, available: [] } })));
      const slots = main(s).map((i) => i.slot);
      expect(slots.some((x) => x === 'pull_h' || x === 'pull_v')).toBe(true);
      expect(slots).toContain('carry');
      for (const it of main(s)) expect(ex(it.exerciseId).requires).toEqual([]);
    }
  });

  it('never schedules a table row without the table test, even at level 4 (A38)', () => {
    const st = input().state;
    st.slots.pull_h = { ...st.slots.pull_h, level: 4 };
    const s = ready(buildSession(input({ state: st, settings: { ...defaultSettings, available: ['backpack'] } })));
    expect(main(s).map((i) => i.exerciseId)).not.toContain('pull_h.table_row');
    expect(main(s).map((i) => i.exerciseId)).toContain('pull_h.backpack_row_slow');
  });

  it('uses the towel door row only after the door check (A35)', () => {
    const st = input().state;
    st.slots.pull_h = { ...st.slots.pull_h, level: 2 };
    const noDoor = ready(buildSession(input({ state: st })));
    expect(main(noDoor).find((i) => i.slot === 'pull_h')?.exerciseId).toBe('pull_h.door_frame_row');
  });

  it('a band unlocks band rows and vertical pulls (A36)', () => {
    const st = input().state;
    st.slots.pull_h = { ...st.slots.pull_h, level: 3 };
    st.slots.pull_v = { ...st.slots.pull_v, level: 2 };
    const s = ready(buildSession(input({ state: st, settings: { ...defaultSettings, sessionMinutes: 40, available: ['band'] } })));
    const idsUsed = main(s).map((i) => i.exerciseId);
    expect(idsUsed).toEqual(expect.arrayContaining(['pull_h.band_row', 'pull_v.band_pulldown']));
  });
});

describe('progression inputs used by the session', () => {
  it('weeks 1–2: at most 2 sets per exercise and RIR 3 (A26)', () => {
    const s = ready(buildSession(input({ history: { ...emptyHistory, firstSessionDate: addDays(TODAY, -5) } })));
    expect(s.rir).toBe(3);
    for (const it of main(s)) expect(it.sets).toBeLessThanOrEqual(2);
  });

  it('reps stay within 8–15 and holds within 20–45 s (A21)', () => {
    for (const it of main(ready(buildSession(input())))) {
      if (it.reps !== null) {
        expect(it.reps).toBeGreaterThanOrEqual(8);
        expect(it.reps).toBeLessThanOrEqual(15);
      }
      if (it.seconds !== null) {
        expect(it.seconds).toBeGreaterThanOrEqual(20);
        expect(it.seconds).toBeLessThanOrEqual(45);
      }
    }
  });

  it('"very hard" twice in a row → easier next session, never harder (B14)', () => {
    const base = regularHistory(4);
    const h = { ...base, sessions: base.sessions.map((s, i, a) => (i >= a.length - 2 ? { ...s, feeling: 'very_hard' as const } : s)) };
    const before = ready(buildSession(input()));
    const after = ready(buildSession(input({ history: h })));
    expect(after.firedRules).toContain('B14');
    expect(after.rir).toBeGreaterThan(before.rir);
    for (const it of main(after)) {
      const twin = main(before).find((b) => b.slot === it.slot)!;
      expect(ex(it.exerciseId).level).toBeLessThanOrEqual(ex(twin.exerciseId).level);
    }
  });

  it('a sore morning switches emphasis and is gentler (A10)', () => {
    const s = ready(buildSession(input({ flags: { sore: true, sleptBadly: false, unwell: false } })));
    expect(s.variant).toBe('B');
    expect(s.messages).toContain('sore_other_muscles');
  });

  it('slept badly → session kept, shorter/easier offered (A29)', () => {
    const s = ready(buildSession(input({ flags: { sore: false, sleptBadly: true, unwell: false } })));
    expect(s.kind).toBe('planned');
    expect(s.offers).toEqual(expect.arrayContaining(['shorter', 'easier']));
  });

  it('back-to-back days alternate A and B (A12)', () => {
    const h = { ...regularHistory(4), sessions: [...regularHistory(4).sessions, done(addDays(TODAY, -1), { variant: 'A' })] };
    expect(ready(buildSession(input({ history: h }))).variant).toBe('B');
  });

  it('three 7-minute sessions in a row → one question about the plan (B11)', () => {
    const h = {
      ...regularHistory(4),
      sessions: [
        ...regularHistory(4).sessions.filter((x) => x.date < addDays(TODAY, -5)),
        done(addDays(TODAY, -5), { kind: 'seven' as const }),
        done(addDays(TODAY, -3), { kind: 'seven' as const }),
        done(addDays(TODAY, -1), { kind: 'seven' as const }),
      ],
    };
    expect(ready(buildSession(input({ history: h }))).messages).toContain('seven_streak_question');
  });
});

describe('easier weeks (A27, A28)', () => {
  it('after 5 strong weeks, week 6 is a recharge week with fewer sets', () => {
    const s = ready(buildSession(input({ history: regularHistory(6) })));
    expect(s.label).toBe('recharge');
    expect(s.messages).toContain('recharge_week');
    const normal = ready(buildSession(input({ history: regularHistory(3) })));
    expect(normal.label).toBe('normal');
    expect(main(s).reduce((n, i) => n + i.sets, 0)).toBeLessThan(main(normal).reduce((n, i) => n + i.sets, 0));
  });

  it('two very hard sessions this week + sore → recharge week offered, not forced', () => {
    const base = regularHistory(2);
    const h = {
      ...base,
      sessions: [...base.sessions, done(addDays(TODAY, -2), { feeling: 'very_hard' }), done(addDays(TODAY, -4), { feeling: 'very_hard' })],
    };
    const s = ready(buildSession(input({ history: h, flags: { sore: true, sleptBadly: false, unwell: false } })));
    expect(s.offers).toContain('recharge_week');
    expect(s.label).not.toBe('recharge');
  });
});

describe('pain areas (A8, A9)', () => {
  it('avoids an exercise flagged after sharp pain', () => {
    const st = input().state;
    const first = main(ready(buildSession(input()))).find((i) => i.slot === 'push_h')!.exerciseId;
    const s = ready(buildSession(input({ state: { ...st, avoid: { [first]: 2 } } })));
    expect(main(s).map((i) => i.exerciseId)).not.toContain(first);
  });

  it('3 sharp-pain reports for the knee in 14 days → no knee-loading moves, clinician advice', () => {
    const history = {
      ...regularHistory(4),
      pain: [pain(addDays(TODAY, -2), { bodyArea: 'knee' }), pain(addDays(TODAY, -6), { bodyArea: 'knee' }), pain(addDays(TODAY, -12), { bodyArea: 'knee' })],
    };
    const s = ready(buildSession(input({ history })));
    expect(s.messages).toContain('pain_area_clinician');
    for (const it of main(s)) expect(ex(it.exerciseId).loads).not.toContain('knee');
  });

  it('old pain reports (over 14 days) do not count', () => {
    const history = {
      ...regularHistory(4),
      pain: [pain(addDays(TODAY, -15), { bodyArea: 'knee' }), pain(addDays(TODAY, -16), { bodyArea: 'knee' }), pain(addDays(TODAY, -20), { bodyArea: 'knee' })],
    };
    expect(ready(buildSession(input({ history }))).messages).not.toContain('pain_area_clinician');
  });
});
