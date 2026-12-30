/**
 * Backup sign-in state on this phone.
 * - The session token lives in expo-secure-store (Android Keystore / iOS Keychain), which
 *   also keeps it out of Android's cloud backups.
 * - The email, cursor and timestamps are not secret and live in expo-sqlite's key-value store.
 */
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

const TOKEN_KEY = 'flexa.syncToken';

const K = {
  /** Old, pre-secure-store location of the token; moved on first read. */
  legacyToken: 'sync.token',
  email: 'sync.email',
  lastPushedAt: 'sync.lastPushedAt',
  cursor: 'sync.cursor',
  lastSyncAt: 'sync.lastSyncAt',
} as const;

export type SyncAccount = { email: string; token: string } | null;

function readToken(): string | null {
  try {
    const legacy = Storage.getItemSync(K.legacyToken);
    if (legacy) {
      SecureStore.setItem(TOKEN_KEY, legacy);
      Storage.removeItemSync(K.legacyToken);
    }
    return SecureStore.getItem(TOKEN_KEY);
  } catch {
    return null; // Keystore unavailable: treat as signed out; the phone keeps working.
  }
}

export function getSyncAccount(): SyncAccount {
  const token = readToken();
  const email = Storage.getItemSync(K.email);
  return token && email ? { token, email } : null;
}

export function saveSyncAccount(email: string, token: string): void {
  Storage.setItemSync(K.email, email);
  SecureStore.setItem(TOKEN_KEY, token);
  // A fresh sign-in sends everything and fetches everything once.
  Storage.removeItemSync(K.lastPushedAt);
  Storage.removeItemSync(K.cursor);
  Storage.removeItemSync(K.lastSyncAt);
}

/** Forget the account on this phone. Workouts on the phone are untouched. */
export function clearSyncAccount(): void {
  for (const k of Object.values(K)) Storage.removeItemSync(k);
  SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
}

export function getSyncState(): { lastPushedAt: string | null; cursor: number } {
  return {
    lastPushedAt: Storage.getItemSync(K.lastPushedAt) || null,
    cursor: Number(Storage.getItemSync(K.cursor) || 0) || 0,
  };
}

export function saveSyncState(s: { lastPushedAt: string | null; cursor: number }): void {
  if (s.lastPushedAt) Storage.setItemSync(K.lastPushedAt, s.lastPushedAt);
  Storage.setItemSync(K.cursor, String(s.cursor));
}

export function getLastSyncAt(): string | null {
  return Storage.getItemSync(K.lastSyncAt) || null;
}

export function setLastSyncAt(iso: string): void {
  Storage.setItemSync(K.lastSyncAt, iso);
}
