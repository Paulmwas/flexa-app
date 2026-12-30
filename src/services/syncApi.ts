/**
 * Talks to the Flexa sync server (server/README.md). Plain fetch, 90-second timeout.
 * The server address comes from EXPO_PUBLIC_SYNC_URL at build time; without it, backup is hidden.
 */
import type { PullResult, PushResult } from '@/features/sync/runSync';
import type { SyncRow } from '@/features/sync/rows';

export const SYNC_URL = (process.env.EXPO_PUBLIC_SYNC_URL ?? '').replace(/\/+$/, '');

export type SyncErrorKind = 'offline' | 'signed_out' | 'bad_code' | 'bad_email' | 'server';

export class SyncError extends Error {
  constructor(
    public kind: SyncErrorKind,
    message: string = kind,
  ) {
    super(message);
  }
}

/** Long enough for a sleeping free-plan server to wake up (Render Free: about a minute after 15 idle minutes). */
const TIMEOUT_MS = 90_000;

async function call<T>(path: string, init: RequestInit & { token?: string } = {}): Promise<{ status: number; body: T }> {
  if (!SYNC_URL) throw new SyncError('offline', 'No sync server set');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SYNC_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        ...(init.token ? { 'X-Session-Token': init.token } : {}),
        ...(init.headers ?? {}),
      },
    });
    const body = (await res.json().catch(() => ({}))) as T;
    return { status: res.status, body };
  } catch {
    throw new SyncError('offline');
  } finally {
    clearTimeout(timer);
  }
}

type AllauthBody = { meta?: { session_token?: string; is_authenticated?: boolean } };

/** Step 1: ask for a code. Returns the pending token needed to confirm it. */
export async function requestCode(email: string): Promise<string> {
  const start = await call<unknown>('/api/auth/start', { method: 'POST', body: JSON.stringify({ email }) });
  if (start.status === 400) throw new SyncError('bad_email');
  if (start.status !== 200) throw new SyncError('server');
  const r = await call<AllauthBody>('/_allauth/app/v1/auth/code/request', { method: 'POST', body: JSON.stringify({ email }) });
  const pending = r.body.meta?.session_token;
  if (r.status === 400) throw new SyncError('bad_email');
  if (r.status !== 401 || !pending) throw new SyncError('server');
  return pending;
}

/** Step 2: confirm the emailed code. Returns the session token. */
export async function confirmCode(pendingToken: string, code: string): Promise<string> {
  const r = await call<AllauthBody>('/_allauth/app/v1/auth/code/confirm', {
    method: 'POST',
    token: pendingToken,
    body: JSON.stringify({ code: code.trim().toUpperCase() }),
  });
  const token = r.body.meta?.session_token;
  if (r.status === 200 && r.body.meta?.is_authenticated && token) return token;
  if (r.status === 400 || r.status === 401 || r.status === 409) throw new SyncError('bad_code');
  throw new SyncError('server');
}

function check<T>(r: { status: number; body: T }): T {
  if (r.status === 401) throw new SyncError('signed_out');
  if (r.status !== 200) throw new SyncError('server');
  return r.body;
}

export function makeSyncApi(token: string) {
  return {
    push: async (rows: SyncRow[]) => check(await call<PushResult>('/api/sync/push', { method: 'POST', token, body: JSON.stringify({ rows }) })),
    pull: async (since: number) => check(await call<PullResult>(`/api/sync/pull?since=${since}&limit=500`, { token })),
  };
}

/** Deletes the account and all backed-up data on the server. */
export async function deleteServerAccount(token: string): Promise<void> {
  check(await call<unknown>('/api/account', { method: 'DELETE', token }));
}

/** Sign out on the server too (best effort). */
export async function signOutServer(token: string): Promise<void> {
  await call<unknown>('/_allauth/app/v1/auth/session', { method: 'DELETE', token }).catch(() => undefined);
}
