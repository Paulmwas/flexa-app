/**
 * Today's session — the heart of the plan engine.
 * Deterministic: the same input always gives the same session.
 */
import { addDays, daysBetween } from './dates';
import { applySets, returnAdjustment } from './returnScaling';
import { decideSafety, GENTLE, painfulAreas } from './safety';
import { pickExercise, type SelectionContext } from './selection';
import { MOBILITY_SESSION, RANGES, templateFor, type Variant } from './templates';
import type {
  BuildInput,
  BuildResult,
  Exercise,
  MessageKey,
  Offer,
  Session,
  SessionItem,
  SessionMinutes,
  Slot,
} from './types';
import { alreadyTrainedToday, isRechargeWeek, shouldOfferExtraSession, shouldOfferRecharge } from './week';

const PULL: Slot[] = ['pull_h', 'pull_v'];
const PUSH: Slot[] = ['push_h'];

function uniq<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

function byId(input: BuildInput, id: string): Exercise {
  const ex = input.catalogue.exercises.find((e) => e.id === id);
  if (!ex) throw new Error(`Catalogue is missing ${id}`);
  return ex;
}

function warmItem(ex: Exercise, block: 'warmup' | 'cooldown'): SessionItem {
  return {
    exerciseId: ex.id,
    slot: ex.slot,
    block,
    sets: 1,
    reps: null,
    seconds: 60,
    perSide: false,
    restAfterS: 0,
    tempo: 'normal',
    group: 0,
  };
}

/** Week number since the first session (1-based). */
function weekIndex(input: BuildInput): number {
  const first = input.history.firstSessionDate;
  if (!first) return 1;
  return Math.floor(Math.max(0, daysBetween(first, input.today)) / 7) + 1;
}

/** A12 / A10: alternate emphasis on back-to-back days, or when sore. */
function chooseVariant(input: BuildInput): { variant: Variant; fired: string[] } {
  const done = input.history.sessions
    .filter((s) => s.completed && s.date < input.today)
    .sort((a, b) => (a.date < b.date ? -1 : 1));
  const last = done.at(-1);
  if (!last) return { variant: 'A', fired: [] };
  const flip: Variant = last.variant === 'A' ? 'B' : 'A';
  if (input.flags.sore) return { variant: flip, fired: ['A10'] };
  if (last.date === addDays(input.today, -1)) return { variant: flip, fired: ['A12'] };
  return { variant: 'A', fired: [] };
}

/** B14: "very hard" twice in a row → next session easier, never harder. */
function tooHardTwice(input: BuildInput): boolean {
  const recent = input.history.sessions
    .filter((s) => s.completed && s.date < input.today && s.feeling)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-2);
  return recent.length === 2 && recent.every((s) => s.feeling === 'very_hard');
}

/** B11: the 7-minute version three times in a row → ask once if the main session is too much. */
function sevenThreeTimes(input: BuildInput): boolean {
  const recent = input.history.sessions
    .filter((s) => s.completed && s.date < input.today)
    .sort((a, b) => (a.date < b.date ? -1 : 1))
    .slice(-3);
  return recent.length === 3 && recent.every((s) => s.kind === 'seven');
}

function mobilitySession(input: BuildInput, messages: MessageKey[], firedRules: string[]): Session {
  return {
    date: input.today,
    kind: 'mobility',
    label: 'gentle',
    minutes: 7,
    rir: GENTLE.minRir,
    variant: null,
    items: MOBILITY_SESSION.map((id) => warmItem(byId(input, id), 'warmup')),
    firedRules: uniq(firedRules),
    messages: uniq(messages),
    offers: [],
  };
}

export function buildSession(input: BuildInput): BuildResult {
  const { today, settings, state, history, flags } = input;
  const firedRules: string[] = [];
  const messages: MessageKey[] = [];
  const offers: Offer[] = [];

  // ---- Safety first (A1–A7) ----
  const safety = decideSafety(today, input.profile, history, flags);
  firedRules.push(...safety.firedRules);
  messages.push(...safety.messages);
  if (safety.mode === 'blocked') {
    return { status: 'blocked', reason: 'cardiac_today', messages: uniq(messages), firedRules: uniq(firedRules) };
  }

  // ---- A30: one session a day (an extra 7 minutes may be asked for) ----
  if (alreadyTrainedToday(history, today) && !input.requestSeven) {
    return { status: 'blocked', reason: 'already_done', messages: [], firedRules: ['A30'] };
  }

  if (safety.mode === 'mobility') {
    return { status: 'ready', session: mobilitySession(input, messages, firedRules) };
  }

  const gentle = safety.mode === 'gentle';

  // ---- Length ----
  let minutes: SessionMinutes = input.requestSeven ? 7 : settings.sessionMinutes;
  if (gentle && minutes > GENTLE.maxMinutes) {
    minutes = 15;
    firedRules.push('A1');
  }

  // ---- Coming back (A30–A33) ----
  const ret = returnAdjustment(history, today);
  firedRules.push(...ret.firedRules);
  messages.push(...ret.messages);

  // ---- Effort target ----
  const week = weekIndex(input);
  let rir = week <= 2 ? 3 : 2; // A26: weeks 1–2 at RIR 3–4
  if (week <= 2) firedRules.push('A26');
  rir = Math.max(rir + ret.rirDelta, ret.minRir);

  // ---- Variant and adjustments ----
  const { variant, fired } = chooseVariant(input);
  firedRules.push(...fired);
  if (flags.sore) {
    rir += 1;
    messages.push('sore_other_muscles');
  }

  const autoRecharge = isRechargeWeek(history, settings, today);
  const recharge = !gentle && (autoRecharge || !!input.chooseRecharge);
  if (recharge) {
    rir += 2;
    messages.push('recharge_week');
    firedRules.push(autoRecharge ? 'A27' : 'A28');
  } else if (shouldOfferRecharge(history, today, flags)) {
    offers.push('recharge_week');
    firedRules.push('A28');
  }

  const easier = tooHardTwice(input);
  if (easier) {
    rir += 1;
    firedRules.push('B14');
  }
  if (sevenThreeTimes(input) && !input.requestSeven) {
    messages.push('seven_streak_question');
    firedRules.push('B11');
  }
  if (flags.sleptBadly && !input.requestEasier) {
    offers.push('shorter', 'easier');
    firedRules.push('A29');
  }
  if (input.requestEasier) {
    rir += 1;
    firedRules.push('A29');
  }
  const easierLevel = input.requestEasier ? 1 : 0;
  if (!gentle && shouldOfferExtraSession(history, settings, today)) {
    offers.push('extra_session');
    firedRules.push('A19');
  }

  if (gentle) rir = Math.max(rir, GENTLE.minRir);
  rir = Math.min(rir, 4);

  // ---- Exercise selection (A1, A3, A8, A9, A35–A39) ----
  const areas = painfulAreas(history, today);
  if (areas.length) {
    messages.push('pain_area_clinician');
    firedRules.push('A9');
  }
  const ctx = selectionContextFor(input);
  if (Object.values(state.avoid).some((n) => n > 0)) firedRules.push('A8');

  const tpl = templateFor(minutes, variant);
  const items: SessionItem[] = tpl.warmup.map((id) => warmItem(byId(input, id), 'warmup'));

  const rounds = minutes === 7 ? 2 : tpl.rounds;
  const usedIds = new Set<string>();

  tpl.groups.forEach((group, gi) => {
    const picked: { slot: Slot; ex: Exercise }[] = [];
    for (const wanted of group) {
      const s = state.slots[wanted];
      const level = Math.max(1, s.level + ret.levelDelta - easierLevel);
      let ex = pickExercise(wanted, level, ctx, usedIds);
      // pull_v needs a band; without one, use a different horizontal pull (still counts as pull).
      if (!ex && wanted === 'pull_v') {
        const hLevel = Math.max(1, state.slots.pull_h.level + ret.levelDelta - easierLevel);
        ex = pickExercise('pull_h', hLevel, ctx, usedIds) ?? pickExercise('pull_h', hLevel, ctx);
      }
      if (ex) {
        usedIds.add(ex.id);
        picked.push({ slot: wanted, ex });
      }
    }

    picked.forEach(({ slot, ex }, i) => {
      const s = state.slots[slot];
      const isLast = i === picked.length - 1;
      let sets = minutes === 7 ? rounds : applySets(rounds, ret) + (ret.label === 'normal' ? s.extraSets : 0);
      if (week <= 2) sets = Math.min(sets, 2); // A26
      if (recharge) sets = Math.max(1, Math.ceil(sets / 2)); // A27
      if (gentle) sets = Math.min(sets, 2);

      const isCarry = slot === 'carry';
      const holdMax = isCarry ? RANGES.carryMax : RANGES.holdMax;
      const holdMin = isCarry ? RANGES.carryMin : RANGES.holdMin;
      let reps: number | null = null;
      let seconds: number | null = null;
      if (ex.isHold) {
        seconds = Math.min(holdMax, Math.max(holdMin, s.seconds - (easier ? 10 : 0)));
      } else {
        reps = Math.min(RANGES.repsMax, Math.max(RANGES.repsMin, s.reps - (easier ? 2 : 0)));
      }

      items.push({
        exerciseId: ex.id,
        slot,
        block: 'main',
        sets,
        reps,
        seconds,
        perSide: !!ex.unilateral,
        restAfterS: isLast ? tpl.restAfterGroupS : tpl.restInGroupS,
        tempo: s.slowTempo ? 'slow' : 'normal',
        group: gi + 1,
      });
    });
  });

  // ---- A13: weekly pull sets ≥ push sets (enforced per session) ----
  enforcePullPush(items, firedRules);

  for (const id of tpl.cooldown) items.push(warmItem(byId(input, id), 'cooldown'));

  const kind = input.requestSeven ? 'seven' : gentle ? 'gentle' : 'planned';
  const label = gentle ? 'gentle' : recharge ? 'recharge' : ret.label;

  return {
    status: 'ready',
    session: {
      date: today,
      kind,
      label,
      minutes,
      rir,
      variant,
      items,
      firedRules: uniq(firedRules),
      messages: uniq(messages),
      offers: uniq(offers),
    },
  };
}

function setsFor(items: SessionItem[], slots: Slot[]): number {
  return items
    .filter((i) => i.block === 'main' && slots.includes(i.slot as Slot))
    .reduce((n, i) => n + i.sets, 0);
}

function enforcePullPush(items: SessionItem[], firedRules: string[]) {
  let guard = 0;
  while (setsFor(items, PULL) < setsFor(items, PUSH) && guard++ < 20) {
    const push = [...items].reverse().find((i) => i.block === 'main' && PUSH.includes(i.slot as Slot));
    if (!push) break;
    if (push.sets > 1) push.sets -= 1;
    else items.splice(items.indexOf(push), 1);
    firedRules.push('A13');
  }
}

/** Rough duration of a session in minutes (≈3 s per rep, holds as written, plus rests). */
export function estimateMinutes(session: Session): number {
  let s = 0;
  for (const it of session.items) {
    const work = it.seconds ?? (it.reps ?? 0) * 3;
    const perSet = work * (it.perSide ? 2 : 1) + it.restAfterS;
    s += perSet * it.sets;
  }
  return s / 60;
}

/**
 * The selection context a session for `input` is built with. The player and finish screens use it
 * for swaps, pain responses and progression, so they apply the same safety limits.
 */
export function selectionContextFor(input: BuildInput): SelectionContext {
  const safety = decideSafety(input.today, input.profile, input.history, input.flags);
  const gentle = safety.mode === 'gentle' || safety.mode === 'mobility';
  return {
    catalogue: input.catalogue,
    available: input.settings.available,
    maxLevel: gentle ? GENTLE.maxLevel : 4,
    excludeSupine: safety.excludeSupine,
    excludeBalance: safety.excludeBalance,
    excludedAreas: painfulAreas(input.history, input.today),
    avoid: input.state.avoid,
    gentle,
  };
}
