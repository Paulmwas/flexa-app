/**
 * Runs a session step by step. Timers use stored timestamps, so they stay correct
 * when the screen locks or the app is in the background (F-tech-research §5).
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import type { Session } from '@/engine/types';

import { buildSteps, type Step } from './steps';

export type HoldPhase = 'setup' | 'work';

export type RunnerEvents = {
  /** A set finished: log it. */
  onSet: (v: { itemIndex: number; exerciseId: string; setNo: number; reps: number | null; seconds: number | null }) => void;
  /** Called on every automatic or manual step change (haptics, cues). */
  onStepChange?: (step: Step | null, phase: HoldPhase | null) => void;
  /** All steps done. */
  onComplete: () => void;
};

export function useSessionRunner(session: Session, events: RunnerEvents) {
  const steps = useMemo(() => buildSteps(session), [session]);
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<HoldPhase | null>(null);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [pausedLeft, setPausedLeft] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [overrides, setOverrides] = useState<Record<number, string>>({});
  const [repAdjust, setRepAdjust] = useState(0);
  const evRef = useRef(events);
  useEffect(() => {
    evRef.current = events;
  });
  const holdStartedAt = useRef<number | null>(null);

  const step: Step | null = steps[index] ?? null;
  const paused = pausedLeft !== null;

  const exerciseIdFor = useCallback(
    (itemIndex: number) => overrides[itemIndex] ?? session.items[itemIndex].exerciseId,
    [overrides, session.items],
  );

  /** Start a step (or the work phase of a hold). */
  const enter = useCallback(
    (i: number, p: HoldPhase | null) => {
      const st = steps[i] ?? null;
      setIndex(i);
      setPhase(p);
      setRepAdjust(0);
      setPausedLeft(null);
      const t = Date.now();
      setNow(t);
      if (!st) {
        setEndsAt(null);
        evRef.current.onStepChange?.(null, null);
        evRef.current.onComplete();
        return;
      }
      let secs: number | null = null;
      if (st.kind === 'countdown' || st.kind === 'timed' || st.kind === 'rest') secs = st.seconds;
      if (st.kind === 'hold') secs = p === 'setup' ? st.setupSeconds : st.seconds;
      if (st.kind === 'hold' && p === 'work') holdStartedAt.current = t;
      setEndsAt(secs === null ? null : t + secs * 1000);
      evRef.current.onStepChange?.(st, p);
    },
    [steps],
  );

  const advance = useCallback(() => {
    const st = steps[index];
    if (!st) return;
    if (st.kind === 'hold') {
      if (phase === 'setup') return enter(index, 'work');
      const elapsed = holdStartedAt.current ? Math.round((Date.now() - holdStartedAt.current) / 1000) : st.seconds;
      evRef.current.onSet({
        itemIndex: st.itemIndex,
        exerciseId: exerciseIdFor(st.itemIndex),
        setNo: st.setNo,
        reps: null,
        seconds: Math.min(st.seconds, Math.max(1, elapsed)),
      });
    }
    if (st.kind === 'reps') {
      evRef.current.onSet({
        itemIndex: st.itemIndex,
        exerciseId: exerciseIdFor(st.itemIndex),
        setNo: st.setNo,
        reps: Math.max(0, st.reps + repAdjust),
        seconds: null,
      });
    }
    const next = index + 1;
    enter(next, steps[next]?.kind === 'hold' ? 'setup' : null);
  }, [steps, index, phase, enter, exerciseIdFor, repAdjust]);

  const advanceRef = useRef(advance);
  useEffect(() => {
    advanceRef.current = advance;
  });

  // Tick while a timer is running; move on when it ends.
  useEffect(() => {
    if (endsAt === null || paused) return;
    const id = setInterval(() => {
      const t = Date.now();
      if (t >= endsAt) {
        clearInterval(id);
        advanceRef.current();
      } else {
        setNow(t);
      }
    }, 250);
    return () => clearInterval(id);
  }, [endsAt, paused]);

  const start = useCallback(() => enter(0, null), [enter]);

  const pause = useCallback(() => {
    if (paused) return;
    setPausedLeft(endsAt === null ? 0 : Math.max(0, endsAt - Date.now()));
  }, [paused, endsAt]);

  const resume = useCallback(() => {
    if (!paused) return;
    if (endsAt !== null) setEndsAt(Date.now() + (pausedLeft ?? 0));
    setPausedLeft(null);
    setNow(Date.now());
  }, [paused, endsAt, pausedLeft]);

  const addRest = useCallback((s: number) => setEndsAt((e) => (e === null ? e : e + s * 1000)), []);

  const swap = useCallback((itemIndex: number, exerciseId: string) => {
    setOverrides((o) => ({ ...o, [itemIndex]: exerciseId }));
  }, []);

  const secondsLeft =
    endsAt === null ? null : Math.max(0, Math.ceil(((paused ? (pausedLeft ?? 0) : endsAt - now)) / 1000));

  return {
    steps,
    index,
    step,
    phase,
    paused,
    secondsLeft,
    repAdjust,
    setRepAdjust,
    overrides,
    exerciseIdFor,
    start,
    advance,
    pause,
    resume,
    addRest,
    swap,
  };
}
