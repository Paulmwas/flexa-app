/** Test helpers for the plan engine. Not used by the app. */
import { catalogue } from '@/content/catalogue';

import { initialState } from '../adapt';
import { addDays } from '../dates';
import type {
  BuildInput,
  Exercise,
  History,
  ISODate,
  PainReport,
  Profile,
  SessionRecord,
  Settings,
  TodayFlags,
} from '../types';
import type { SelectionContext } from '../selection';

/** A Wednesday. */
export const TODAY: ISODate = '2027-01-13';

export const clearProfile: Profile = {
  healthStatus: 'clear',
  clearedByClinician: false,
  healthCheckedAt: '2026-12-30',
};

export const defaultSettings: Settings = {
  daysOfWeek: [1, 3, 5],
  sessionMinutes: 15,
  available: [],
  noJumping: true,
  smallSpace: true,
};

export const noFlags: TodayFlags = { sore: false, sleptBadly: false, unwell: false };

export const emptyHistory: History = { sessions: [], pain: [], firstSessionDate: null };

export function done(date: ISODate, extra: Partial<SessionRecord> = {}): SessionRecord {
  return { date, kind: 'planned', completed: true, feeling: 'good', variant: 'A', ...extra };
}

export function pain(date: ISODate, extra: Partial<PainReport> = {}): PainReport {
  return { date, kind: 'sharp', exerciseId: null, bodyArea: 'shoulder', ...extra };
}

/** A user who has trained regularly for `weeks` weeks (Mon/Wed/Fri) up to, not including, today. */
export function regularHistory(weeks: number, today: ISODate = TODAY): History {
  const sessions: SessionRecord[] = [];
  const start = addDays(today, -7 * weeks);
  for (let d = 0; d < 7 * weeks; d++) {
    const date = addDays(start, d);
    if (date >= today) break;
    const wd = new Date(date + 'T00:00:00Z').getUTCDay();
    if (wd === 1 || wd === 3 || wd === 5) sessions.push(done(date));
  }
  return { sessions, pain: [], firstSessionDate: sessions[0]?.date ?? null };
}

export function input(over: Partial<BuildInput> = {}): BuildInput {
  return {
    today: TODAY,
    profile: clearProfile,
    settings: defaultSettings,
    catalogue,
    state: initialState('returning'),
    history: regularHistory(4),
    flags: noFlags,
    ...over,
  };
}

export function ctxFor(over: Partial<SelectionContext> = {}): SelectionContext {
  return {
    catalogue,
    available: [],
    maxLevel: 4,
    excludeSupine: false,
    excludeBalance: false,
    excludedAreas: [],
    avoid: {},
    gentle: false,
    ...over,
  };
}

export function ex(id: string): Exercise {
  const e = catalogue.exercises.find((x) => x.id === id);
  if (!e) throw new Error(`No exercise ${id}`);
  return e;
}
