/**
 * Pure conversions between database rows and plan-engine inputs. Tested without a database.
 */
import type {
  BodyArea,
  Feeling,
  HealthStatus,
  History,
  PainKind,
  PainReport,
  Profile,
  Requirement,
  SessionKind,
  SessionMinutes,
  SessionRecord,
  Settings,
} from '@/engine/types';

export type ProfileRow = {
  healthStatus: HealthStatus;
  clearedByClinician: boolean;
  healthCheckedAt: string | null;
};

export type SettingsRow = {
  daysOfWeek: string;
  sessionMinutes: number;
  equipment: string;
  smallSpace: boolean;
  noJumping: boolean;
};

export type SessionRow = {
  id: string;
  date: string;
  kind: SessionKind;
  completed: boolean;
  variant: 'A' | 'B' | null;
  deletedAt: string | null;
};

export type FeedbackRow = {
  sessionId: string;
  feeling: Feeling | null;
  pain: 'none' | PainKind;
  exerciseId: string | null;
  bodyArea: string | null;
  deletedAt: string | null;
};

const REQUIREMENTS: Requirement[] = ['band', 'backpack', 'table', 'door'];
const MINUTES: SessionMinutes[] = [7, 15, 25, 40];

function parseArray(json: string): unknown[] {
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function toEngineProfile(row: ProfileRow | null): Profile {
  return {
    healthStatus: row?.healthStatus ?? 'unanswered',
    clearedByClinician: row?.clearedByClinician ?? false,
    healthCheckedAt: row?.healthCheckedAt ? row.healthCheckedAt.slice(0, 10) : null,
  };
}

export function toEngineSettings(row: SettingsRow | null): Settings {
  const days = row ? parseArray(row.daysOfWeek).filter((d): d is number => typeof d === 'number') : [1, 3, 5];
  const available = row
    ? parseArray(row.equipment).filter((e): e is Requirement => REQUIREMENTS.includes(e as Requirement))
    : [];
  const minutes = MINUTES.includes(row?.sessionMinutes as SessionMinutes)
    ? (row!.sessionMinutes as SessionMinutes)
    : 15;
  return {
    daysOfWeek: days,
    sessionMinutes: minutes,
    available,
    noJumping: row?.noJumping ?? true,
    smallSpace: row?.smallSpace ?? true,
  };
}

/**
 * Builds the engine's history from session and feedback rows.
 * - The session-level feeling is the feedback row with no exercise and a feeling.
 * - Pain reports are feedback rows with pain ≠ none, dated by their session.
 */
export function toHistory(sessions: SessionRow[], feedback: FeedbackRow[]): History {
  const live = sessions.filter((s) => !s.deletedAt && s.date);
  const dateById = new Map(live.map((s) => [s.id, s.date]));
  const liveFeedback = feedback.filter((f) => !f.deletedAt && dateById.has(f.sessionId));

  const feelingBySession = new Map<string, Feeling>();
  for (const f of liveFeedback) {
    if (f.exerciseId === null && f.feeling) feelingBySession.set(f.sessionId, f.feeling);
  }

  const records: SessionRecord[] = live
    .map((s) => ({
      date: s.date,
      kind: s.kind,
      completed: s.completed,
      feeling: feelingBySession.get(s.id) ?? null,
      variant: s.variant,
    }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const pain: PainReport[] = liveFeedback
    .filter((f) => f.pain !== 'none')
    .map((f) => ({
      date: dateById.get(f.sessionId)!,
      kind: f.pain as PainKind,
      exerciseId: f.exerciseId,
      bodyArea: (f.bodyArea as BodyArea | null) ?? null,
    }));

  const first = records.find((r) => r.completed)?.date ?? null;
  return { sessions: records, pain, firstSessionDate: first };
}
