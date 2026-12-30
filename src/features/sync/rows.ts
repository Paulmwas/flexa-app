/**
 * What the phone sends and how pulled rows are merged (research/F-tech-research.md §3).
 * Pure and tested. Mirrors server/sync/rules.py: if you change one, change both.
 *
 * Never sent: health answers, pain reports, the pain-based avoid list, the catalogue.
 */

export const SYNC_TABLES = ['profile', 'settings', 'goal', 'training_state', 'session', 'set_log', 'feedback'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

export type SyncRow = { table: SyncTable; data: Record<string, unknown> };

const TIMESTAMPS = ['id', 'createdAt', 'updatedAt', 'deletedAt'] as const;

export const ALLOWED_FIELDS: Record<SyncTable, readonly string[]> = {
  profile: [...TIMESTAMPS, 'startingPoint', 'coachStyle', 'ifThenCue', 'onboardedAt'],
  goal: [...TIMESTAMPS, 'type', 'priority'],
  settings: [
    ...TIMESTAMPS,
    'daysOfWeek',
    'trainTime',
    'sessionMinutes',
    'equipment',
    'smallSpace',
    'noJumping',
    'remindersOn',
    'reminderTime',
    'voiceOn',
    'hapticsOn',
  ],
  session: [...TIMESTAMPS, 'startedAt', 'endedAt', 'minutes', 'date', 'kind', 'label', 'variant', 'completed'],
  set_log: [...TIMESTAMPS, 'sessionId', 'exerciseId', 'setNo', 'reps', 'seconds', 'swappedFrom'],
  feedback: [...TIMESTAMPS, 'sessionId', 'feeling'],
  training_state: [...TIMESTAMPS, 'json'],
};

function pick(row: Record<string, unknown>, fields: readonly string[]): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) if (f in row) out[f] = row[f];
  return out;
}

/** The training state without the "avoid" list (it comes from pain reports). */
export function withoutAvoid(json: string): string {
  try {
    const state = JSON.parse(json) as Record<string, unknown>;
    delete state.avoid;
    return JSON.stringify(state);
  } catch {
    return '{}';
  }
}

/** A local row as it may be sent, or null if it must stay on the phone. */
export function toPushRow(table: SyncTable, row: Record<string, unknown>): SyncRow | null {
  const data = pick(row, ALLOWED_FIELDS[table]);
  if (typeof data.id !== 'string' || typeof data.updatedAt !== 'string') return null;
  if (table === 'feedback' && (data.feeling === null || data.feeling === undefined)) return null; // pain-only report
  if (table === 'training_state') data.json = withoutAvoid(String(data.json ?? '{}'));
  return { table, data };
}

/** Last write wins: take the remote row only if it is newer than what the phone has. */
export function remoteWins(localUpdatedAt: string | null | undefined, remoteUpdatedAt: string): boolean {
  return !localUpdatedAt || remoteUpdatedAt > localUpdatedAt;
}

/** Remote levels and targets, but the phone keeps its own avoid list (pain stays local). */
export function mergeTrainingState(localJson: string | null, remoteJson: string): string {
  let avoid: unknown = {};
  try {
    if (localJson) avoid = (JSON.parse(localJson) as { avoid?: unknown }).avoid ?? {};
  } catch {
    avoid = {};
  }
  try {
    const remote = JSON.parse(remoteJson) as Record<string, unknown>;
    return JSON.stringify({ ...remote, avoid });
  } catch {
    return localJson ?? remoteJson;
  }
}

/** Parents before children, so foreign keys hold when pulled rows are written. */
export function inApplyOrder(rows: SyncRow[]): SyncRow[] {
  const rank = (t: SyncTable) => SYNC_TABLES.indexOf(t);
  return [...rows].sort((a, b) => rank(a.table) - rank(b.table));
}
