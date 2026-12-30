/**
 * One backup round: push what changed, then pull what's new (research/F-tech-research.md §3).
 * Dependencies are passed in, so this is tested without a network or a database.
 * The app never waits on this: screens keep working from SQLite whatever happens here.
 */
import { inApplyOrder, toPushRow, type SyncRow, type SyncTable } from './rows';

export type PushResult = { accepted: number; skipped: number; rejected: { table: string; id: string | null; reason: string }[]; cursor: number };
export type PullResult = { rows: { table: string; data: Record<string, unknown>; seq: number }[]; cursor: number; more: boolean };

export type SyncDeps = {
  api: { push: (rows: SyncRow[]) => Promise<PushResult>; pull: (since: number) => Promise<PullResult> };
  local: {
    /** Rows of a table with updatedAt at or after `mark` (all rows when mark is null). */
    changedSince: (table: SyncTable, mark: string | null) => Record<string, unknown>[];
    /** Write pulled rows (already in parent-first order). Returns how many changed the phone. */
    apply: (rows: SyncRow[]) => number;
  };
  state: { lastPushedAt: string | null; cursor: number };
  saveState: (s: { lastPushedAt: string | null; cursor: number }) => void;
  now: () => string;
};

export type SyncSummary = { pushed: number; pulled: number; changedHere: number; rejected: number };

export const PUSH_BATCH = 500;

const KNOWN = new Set<string>(['profile', 'settings', 'goal', 'training_state', 'session', 'set_log', 'feedback']);

export async function runSync(deps: SyncDeps): Promise<SyncSummary> {
  const { api, local, saveState } = deps;
  let { lastPushedAt, cursor } = deps.state;

  // 1. Push. The mark is taken before reading, so a row edited mid-push goes next time.
  const mark = deps.now();
  const outgoing: SyncRow[] = [];
  for (const table of ['profile', 'settings', 'goal', 'training_state', 'session', 'set_log', 'feedback'] as SyncTable[]) {
    for (const row of local.changedSince(table, lastPushedAt)) {
      const r = toPushRow(table, row);
      if (r) outgoing.push(r);
    }
  }
  let pushed = 0;
  let rejected = 0;
  for (let i = 0; i < outgoing.length; i += PUSH_BATCH) {
    const res = await api.push(outgoing.slice(i, i + PUSH_BATCH));
    pushed += res.accepted;
    rejected += res.rejected.length;
  }
  lastPushedAt = mark;
  saveState({ lastPushedAt, cursor });

  // 2. Pull every page first, then write once, parents before children.
  const incoming: SyncRow[] = [];
  let more = true;
  let next = cursor;
  while (more) {
    const page = await api.pull(next);
    for (const r of page.rows) if (KNOWN.has(r.table)) incoming.push({ table: r.table as SyncTable, data: r.data });
    more = page.more && page.cursor > next;
    next = page.cursor;
  }
  const changedHere = incoming.length ? local.apply(inApplyOrder(incoming)) : 0;
  cursor = next;
  saveState({ lastPushedAt, cursor });

  return { pushed, pulled: incoming.length, changedHere, rejected };
}
