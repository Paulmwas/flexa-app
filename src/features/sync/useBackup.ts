/**
 * Runs a backup round against the real database and server, and keeps the result for Settings.
 * Called from Settings ("Back up now"), when the app comes back to the foreground, and after a session.
 */
import { applyPulled, changedSince } from '@/db/syncRepo';
import { nowIso } from '@/services/clock';
import { makeSyncApi, SYNC_URL, SyncError } from '@/services/syncApi';
import { clearSyncAccount, getSyncAccount, getSyncState, saveSyncState, setLastSyncAt } from '@/services/syncAccount';

import { runSync, type SyncSummary } from './runSync';

let running: Promise<SyncSummary | null> | null = null;

/** One round if signed in. Never throws for "offline"; returns null when nothing ran. */
export function backupNow(): Promise<SyncSummary | null> {
  if (running) return running;
  const account = getSyncAccount();
  if (!SYNC_URL || !account) return Promise.resolve(null);
  running = runSync({
    api: makeSyncApi(account.token),
    local: { changedSince, apply: applyPulled },
    state: getSyncState(),
    saveState: saveSyncState,
    now: nowIso,
  })
    .then((summary) => {
      setLastSyncAt(nowIso());
      return summary;
    })
    .catch((e: unknown) => {
      if (e instanceof SyncError && e.kind === 'signed_out') clearSyncAccount();
      throw e;
    })
    .finally(() => {
      running = null;
    });
  return running;
}
