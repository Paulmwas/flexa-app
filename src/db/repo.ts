/**
 * All database reads and writes. Thin on purpose: conversion logic lives in mappers.ts (tested).
 * Drizzle's expo-sqlite driver is synchronous, so these functions are too.
 */
import { and, desc, eq, isNull, lt } from 'drizzle-orm';

import { initialState, type StartingPoint } from '@/engine/adapt';
import type { Catalogue, Feeling, HealthStatus, PainKind, SessionKind, TrainingState } from '@/engine/types';
import { nowIso } from '@/services/clock';

import { db } from './client';
import { newId } from './id';
import { toEngineProfile, toEngineSettings, toHistory } from './mappers';
import { exercise, feedback, goal, plan, planDay, profile, session, setLog, settings, tables, trainingState } from './schema';

const ME = 'me';

// ---------- Profile & settings ----------

export function getProfileRow() {
  return db.select().from(profile).where(eq(profile.id, ME)).get() ?? null;
}

export function getSettingsRow() {
  return db.select().from(settings).where(eq(settings.id, ME)).get() ?? null;
}

export const DEFAULT_ANSWERS: OnboardingAnswers = {
  goals: ['core', 'posture', 'balanced'],
  daysOfWeek: [1, 3, 5],
  trainTime: '06:00',
  sessionMinutes: 15,
  equipment: [],
  smallSpace: true,
  noJumping: true,
  startingPoint: 'returning',
  healthStatus: 'unanswered',
  ifThenCue: null,
};

export type OnboardingAnswers = {
  goals: ('core' | 'posture' | 'balanced' | 'fitness')[];
  daysOfWeek: number[];
  trainTime: string;
  sessionMinutes: 7 | 15 | 25 | 40;
  equipment: ('band' | 'backpack' | 'table' | 'door')[];
  smallSpace: boolean;
  noJumping: boolean;
  startingPoint: StartingPoint;
  healthStatus: HealthStatus;
  ifThenCue: string | null;
};

/** Saves onboarding in one transaction and creates the starting training state. */
export function completeOnboarding(a: OnboardingAnswers, markOnboarded = true) {
  const now = nowIso();
  const onboardedAt = markOnboarded ? now : null;
  db.transaction((tx) => {
    tx.insert(profile)
      .values({
        id: ME,
        startingPoint: a.startingPoint,
        healthStatus: a.healthStatus,
        healthCheckedAt: a.healthStatus === 'unanswered' ? null : now,
        ifThenCue: a.ifThenCue,
        onboardedAt,
      })
      .onConflictDoUpdate({
        target: profile.id,
        set: {
          startingPoint: a.startingPoint,
          healthStatus: a.healthStatus,
          healthCheckedAt: a.healthStatus === 'unanswered' ? null : now,
          ifThenCue: a.ifThenCue,
          onboardedAt,
          updatedAt: now,
        },
      })
      .run();

    const values = {
      daysOfWeek: JSON.stringify(a.daysOfWeek),
      trainTime: a.trainTime,
      sessionMinutes: a.sessionMinutes,
      equipment: JSON.stringify(a.equipment),
      smallSpace: a.smallSpace,
      noJumping: a.noJumping,
    };
    tx.insert(settings)
      .values({ id: ME, ...values })
      .onConflictDoUpdate({ target: settings.id, set: { ...values, updatedAt: now } })
      .run();

    tx.update(goal).set({ deletedAt: now }).where(isNull(goal.deletedAt)).run();
    a.goals.forEach((type, i) => tx.insert(goal).values({ id: newId(), type, priority: i + 1 }).run());

    const state = initialState(a.startingPoint);
    tx.insert(trainingState)
      .values({ id: ME, json: JSON.stringify(state) })
      .onConflictDoUpdate({ target: trainingState.id, set: { json: JSON.stringify(state), updatedAt: now } })
      .run();
  });
}

export function setClearedByClinician(cleared: boolean) {
  db.update(profile).set({ clearedByClinician: cleared, updatedAt: nowIso() }).where(eq(profile.id, ME)).run();
}

export function setCoachStyle(style: 'neutral' | 'masculine' | 'feminine') {
  db.update(profile).set({ coachStyle: style, updatedAt: nowIso() }).where(eq(profile.id, ME)).run();
}

export function saveHealthStatus(status: HealthStatus, clearedByClinician = false) {
  const now = nowIso();
  db.update(profile)
    .set({
      healthStatus: status,
      clearedByClinician,
      healthCheckedAt: status === 'unanswered' ? null : now,
      updatedAt: now,
    })
    .where(eq(profile.id, ME))
    .run();
}

export function saveSettings(patch: {
  daysOfWeek?: number[];
  trainTime?: string;
  sessionMinutes?: 7 | 15 | 25 | 40;
  equipment?: string[];
  smallSpace?: boolean;
  noJumping?: boolean;
  remindersOn?: boolean;
  reminderTime?: string;
  voiceOn?: boolean;
  hapticsOn?: boolean;
}) {
  const { daysOfWeek, equipment, ...rest } = patch;
  db.update(settings)
    .set({
      ...rest,
      ...(daysOfWeek ? { daysOfWeek: JSON.stringify(daysOfWeek) } : {}),
      ...(equipment ? { equipment: JSON.stringify(equipment) } : {}),
      updatedAt: nowIso(),
    })
    .where(eq(settings.id, ME))
    .run();
}

// ---------- Training state ----------

export function getTrainingState(): TrainingState {
  const row = db.select().from(trainingState).where(eq(trainingState.id, ME)).get();
  if (row) {
    try {
      return JSON.parse(row.json) as TrainingState;
    } catch {
      // fall through to a fresh state
    }
  }
  return initialState((getProfileRow()?.startingPoint as StartingPoint) ?? 'returning');
}

export function saveTrainingState(state: TrainingState) {
  const json = JSON.stringify(state);
  db.insert(trainingState)
    .values({ id: ME, json })
    .onConflictDoUpdate({ target: trainingState.id, set: { json, updatedAt: nowIso() } })
    .run();
}

// ---------- Catalogue ----------

/** Copies the bundled catalogue into the exercise table when its version changes. */
export function seedCatalogue(cat: Catalogue) {
  const existing = db.select({ v: exercise.catalogueVersion }).from(exercise).limit(1).get();
  if (existing && existing.v >= cat.catalogueVersion) return;
  const now = nowIso();
  db.transaction((tx) => {
    for (const e of cat.exercises) {
      const values = {
        name: e.name,
        pattern: (e.slot === 'mobility' ? 'mobility' : e.slot.split('_')[0]) as never,
        level: e.level,
        equipment: JSON.stringify(e.requires),
        isHold: !!e.isHold,
        unilateral: !!e.unilateral,
        cues: JSON.stringify(e.cues),
        catalogueVersion: cat.catalogueVersion,
        retired: !!e.retired,
      };
      tx.insert(exercise)
        .values({ id: e.id, ...values })
        .onConflictDoUpdate({ target: exercise.id, set: { ...values, updatedAt: now } })
        .run();
    }
  });
}

// ---------- Sessions ----------

export function startSessionRow(s: { date: string; kind: SessionKind; label: string; variant: 'A' | 'B' | null }) {
  const id = newId();
  db.insert(session)
    .values({ id, date: s.date, kind: s.kind, label: s.label, variant: s.variant, startedAt: nowIso() })
    .run();
  return id;
}

export function logSet(v: {
  sessionId: string;
  exerciseId: string;
  setNo: number;
  reps: number | null;
  seconds: number | null;
  swappedFrom: string | null;
}) {
  db.insert(setLog).values({ id: newId(), ...v }).run();
}

export function finishSessionRow(id: string, completed: boolean, minutes: number) {
  const now = nowIso();
  db.update(session).set({ endedAt: now, completed, minutes, updatedAt: now }).where(eq(session.id, id)).run();
}

export function addFeedback(v: {
  sessionId: string;
  feeling?: Feeling | null;
  pain?: 'none' | PainKind;
  exerciseId?: string | null;
  bodyArea?: string | null;
}) {
  db.insert(feedback)
    .values({
      id: newId(),
      sessionId: v.sessionId,
      feeling: v.feeling ?? null,
      pain: v.pain ?? 'none',
      exerciseId: v.exerciseId ?? null,
      bodyArea: v.bodyArea ?? null,
    })
    .run();
}

export function loadHistory() {
  const sessions = db.select().from(session).all();
  const fb = db.select().from(feedback).all();
  return toHistory(sessions, fb);
}

/** Reps/seconds logged for an exercise in the most recent earlier completed session. */
export function previousSets(exerciseId: string, beforeSessionId: string) {
  const current = db.select().from(session).where(eq(session.id, beforeSessionId)).get();
  if (!current) return [];
  const prev = db
    .select({ id: session.id })
    .from(session)
    .innerJoin(setLog, eq(setLog.sessionId, session.id))
    .where(
      and(
        eq(setLog.exerciseId, exerciseId),
        eq(session.completed, true),
        lt(session.startedAt, current.startedAt),
        isNull(session.deletedAt),
      ),
    )
    .orderBy(desc(session.startedAt))
    .limit(1)
    .get();
  if (!prev) return [];
  return db
    .select({ reps: setLog.reps, seconds: setLog.seconds })
    .from(setLog)
    .where(and(eq(setLog.sessionId, prev.id), eq(setLog.exerciseId, exerciseId)))
    .all();
}

export function setsForSession(sessionId: string) {
  return db.select().from(setLog).where(eq(setLog.sessionId, sessionId)).all();
}

// ---------- Engine-facing snapshot ----------

export function loadEngineData() {
  return {
    profile: toEngineProfile(getProfileRow()),
    settings: toEngineSettings(getSettingsRow()),
    state: getTrainingState(),
    history: loadHistory(),
  };
}

// ---------- Progress ----------

export function allSetLogs() {
  return db
    .select({
      sessionId: setLog.sessionId,
      exerciseId: setLog.exerciseId,
      reps: setLog.reps,
      seconds: setLog.seconds,
      date: session.date,
    })
    .from(setLog)
    .innerJoin(session, eq(setLog.sessionId, session.id))
    .where(isNull(session.deletedAt))
    .all();
}

// ---------- Export & delete (privacy, F-tech-research §10) ----------

/** Everything Flexa stores about the user, as plain JSON. The exercise catalogue is left out. */
export function exportAll() {
  return {
    app: 'Flexa',
    exportedAt: nowIso(),
    profile: db.select().from(profile).all(),
    goals: db.select().from(goal).all(),
    settings: db.select().from(settings).all(),
    trainingState: db.select().from(trainingState).all(),
    sessions: db.select().from(session).all(),
    sets: db.select().from(setLog).all(),
    feedback: db.select().from(feedback).all(),
  };
}

/** Deletes every row of every table in one transaction (children first, for foreign keys). */
export function deleteAll() {
  db.transaction((tx) => {
    for (const t of [setLog, feedback, session, planDay, plan, goal, settings, profile, trainingState, exercise]) {
      tx.delete(t).run();
    }
  });
  return Object.keys(tables).length;
}
