/**
 * Database side of backup: read changed rows, write pulled rows.
 * The rules (what's allowed, who wins, merge of training state) live in features/sync/rows.ts.
 */
import { eq, gte } from 'drizzle-orm';

import { ALLOWED_FIELDS, mergeTrainingState, remoteWins, type SyncRow, type SyncTable } from '@/features/sync/rows';

import { db } from './client';
import { feedback, goal, profile, session, setLog, settings, trainingState } from './schema';

const TABLES = {
  profile,
  settings,
  goal,
  training_state: trainingState,
  session,
  set_log: setLog,
  feedback,
} as const;

export function changedSince(table: SyncTable, mark: string | null): Record<string, unknown>[] {
  const t = TABLES[table];
  const q = db.select().from(t);
  return (mark ? q.where(gte(t.updatedAt, mark)).all() : q.all()) as Record<string, unknown>[];
}

function only(table: SyncTable, data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of ALLOWED_FIELDS[table]) if (f in data) out[f] = data[f];
  return out;
}

/** Writes pulled rows (parents first). A row the phone can't take (e.g. unknown exercise) is skipped. */
export function applyPulled(rows: SyncRow[]): number {
  let changed = 0;
  db.transaction((tx) => {
    for (const { table, data } of rows) {
      const t = TABLES[table];
      const id = String(data.id ?? '');
      const remoteUpdated = String(data.updatedAt ?? '');
      if (!id || !remoteUpdated) continue;
      const local = tx.select().from(t).where(eq(t.id, id)).get() as Record<string, unknown> | undefined;
      if (!remoteWins(local?.updatedAt as string | undefined, remoteUpdated)) continue;

      const values = only(table, data);
      if (table === 'training_state') {
        values.json = mergeTrainingState((local?.json as string | undefined) ?? null, String(data.json ?? '{}'));
      }
      try {
        if (local) {
          // Only synced fields change: health answers and pain notes on this phone are left alone.
          const { id: _id, ...set } = values;
          tx.update(t).set(set).where(eq(t.id, id)).run();
        } else {
          tx.insert(t).values(values as never).run();
        }
        changed += 1;
      } catch {
        // e.g. a set for an exercise this app version doesn't know. Skip it; the rest still syncs.
      }
    }
  });
  return changed;
}
