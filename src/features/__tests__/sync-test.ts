/**
 * Phase 5 backup: what leaves the phone, last write wins, cursors, and the network client.
 */
import { ALLOWED_FIELDS, inApplyOrder, mergeTrainingState, remoteWins, toPushRow, withoutAvoid, type SyncRow, type SyncTable } from '@/features/sync/rows';
import { PUSH_BATCH, runSync, type PullResult, type SyncDeps } from '@/features/sync/runSync';

const T0 = '2027-01-13T06:00:00.000Z';
const T1 = '2027-01-13T07:00:00.000Z';
const T2 = '2027-01-13T08:00:00.000Z';

describe('what may leave the phone', () => {
  it('never sends health answers from the profile', () => {
    const r = toPushRow('profile', {
      id: 'me',
      createdAt: T0,
      updatedAt: T1,
      deletedAt: null,
      startingPoint: 'returning',
      coachStyle: 'neutral',
      healthStatus: 'see_clinician',
      healthCheckedAt: T0,
      clearedByClinician: true,
      ifThenCue: null,
      onboardedAt: T0,
    });
    expect(r).not.toBeNull();
    expect(Object.keys(r!.data).sort()).toEqual(['coachStyle', 'createdAt', 'deletedAt', 'id', 'ifThenCue', 'onboardedAt', 'startingPoint', 'updatedAt']);
  });

  it('never sends pain reports', () => {
    const withFeeling = toPushRow('feedback', { id: 'f1', updatedAt: T1, sessionId: 's1', feeling: 'hard', pain: 'sharp', bodyArea: 'knee', exerciseId: 'squat.chair' });
    expect(withFeeling!.data).toEqual({ id: 'f1', updatedAt: T1, sessionId: 's1', feeling: 'hard' });
    expect(toPushRow('feedback', { id: 'f2', updatedAt: T1, sessionId: 's1', feeling: null, pain: 'cardiac' })).toBeNull();
  });

  it('drops the pain-based avoid list from the training state', () => {
    const json = JSON.stringify({ slots: { push: { level: 2 } }, avoid: { 'squat.chair': 2 } });
    expect(JSON.parse(withoutAvoid(json))).toEqual({ slots: { push: { level: 2 } } });
    expect(JSON.parse(String(toPushRow('training_state', { id: 'me', updatedAt: T1, json })!.data.json))).not.toHaveProperty('avoid');
  });

  it('skips rows without an id or timestamp', () => {
    expect(toPushRow('session', { updatedAt: T1 })).toBeNull();
    expect(toPushRow('session', { id: 's1' })).toBeNull();
  });

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as { readFileSync: (p: string, e: string) => string; existsSync: (p: string) => boolean };
  // The server lives in its own repo (flexa-server). Checked out next to this one as ../server, the lists are compared.
  const rulesPath = `${process.cwd()}/../server/sync/rules.py`;
  const withServer = fs.existsSync(rulesPath) ? it : it.skip;

  withServer('matches the server allow-list field for field (server/sync/rules.py)', () => {
    const rules = fs.readFileSync(rulesPath, 'utf8');
    for (const table of Object.keys(ALLOWED_FIELDS) as SyncTable[]) {
      const start = rules.indexOf(`"${table}":`);
      expect(start).toBeGreaterThan(-1);
      const block = rules.slice(start, rules.indexOf('),\n', start) + 2);
      const serverFields = new Set([...block.matchAll(/"([A-Za-z]+)"/g)].map((m) => m[1]).filter((f) => f !== table));
      for (const f of ['id', 'createdAt', 'updatedAt', 'deletedAt']) serverFields.add(f);
      expect([...serverFields].sort()).toEqual([...ALLOWED_FIELDS[table]].sort());
    }
  });
});

describe('merging pulled rows', () => {
  it('takes the remote row only when it is newer', () => {
    expect(remoteWins(null, T1)).toBe(true);
    expect(remoteWins(T0, T1)).toBe(true);
    expect(remoteWins(T1, T1)).toBe(false);
    expect(remoteWins(T2, T1)).toBe(false);
  });

  it('keeps the phone’s own avoid list when levels come from the server', () => {
    const local = JSON.stringify({ slots: { push: { level: 1 } }, avoid: { 'push.wall': 1 } });
    const remote = JSON.stringify({ slots: { push: { level: 3 } } });
    expect(JSON.parse(mergeTrainingState(local, remote))).toEqual({ slots: { push: { level: 3 } }, avoid: { 'push.wall': 1 } });
    expect(JSON.parse(mergeTrainingState(null, remote))).toEqual({ slots: { push: { level: 3 } }, avoid: {} });
  });

  it('writes parents before children', () => {
    const rows: SyncRow[] = [
      { table: 'set_log', data: { id: 'l1' } },
      { table: 'feedback', data: { id: 'f1' } },
      { table: 'session', data: { id: 's1' } },
      { table: 'profile', data: { id: 'me' } },
    ];
    expect(inApplyOrder(rows).map((r) => r.table)).toEqual(['profile', 'session', 'set_log', 'feedback']);
  });
});

function fakeDeps(over: Partial<SyncDeps> = {}, local: Partial<Record<SyncTable, Record<string, unknown>[]>> = {}) {
  const pushed: SyncRow[][] = [];
  const applied: SyncRow[][] = [];
  const saved: { lastPushedAt: string | null; cursor: number }[] = [];
  const pages: PullResult[] = [{ rows: [], cursor: 0, more: false }];
  const deps: SyncDeps = {
    api: {
      push: async (rows) => {
        pushed.push(rows);
        return { accepted: rows.length, skipped: 0, rejected: [], cursor: rows.length };
      },
      pull: async () => pages.shift() ?? { rows: [], cursor: 0, more: false },
    },
    local: {
      changedSince: (table, mark) => (local[table] ?? []).filter((r) => !mark || String(r.updatedAt) >= mark),
      apply: (rows) => {
        applied.push(rows);
        return rows.length;
      },
    },
    state: { lastPushedAt: null, cursor: 0 },
    saveState: (s) => void saved.push(s),
    now: () => T2,
    ...over,
  };
  return { deps, pushed, applied, saved, pages };
}

describe('a backup round', () => {
  it('pushes changed rows, minus what must stay on the phone, and moves the push mark', async () => {
    const { deps, pushed, saved } = fakeDeps({}, {
      session: [{ id: 's1', updatedAt: T1, date: '2027-01-13', kind: 'planned', completed: true }],
      feedback: [
        { id: 'f1', updatedAt: T1, sessionId: 's1', feeling: 'good', pain: 'none' },
        { id: 'f2', updatedAt: T1, sessionId: 's1', feeling: null, pain: 'sharp' },
      ],
    });
    const r = await runSync(deps);
    expect(pushed.flat().map((x) => x.data.id)).toEqual(['s1', 'f1']);
    expect(r.pushed).toBe(2);
    expect(saved.at(-1)).toEqual({ lastPushedAt: T2, cursor: 0 });
  });

  it('only sends rows changed since the last push', async () => {
    const { deps, pushed } = fakeDeps({ state: { lastPushedAt: T1, cursor: 0 } }, {
      session: [
        { id: 'old', updatedAt: T0 },
        { id: 'new', updatedAt: T2 },
      ],
    });
    await runSync(deps);
    expect(pushed.flat().map((x) => x.data.id)).toEqual(['new']);
  });

  it('sends big backlogs in batches', async () => {
    const many = Array.from({ length: PUSH_BATCH * 2 + 3 }, (_, i) => ({ id: `l${i}`, updatedAt: T1, sessionId: 's1', exerciseId: 'push.wall', setNo: 1 }));
    const { deps, pushed } = fakeDeps({}, { set_log: many });
    await runSync(deps);
    expect(pushed.map((b) => b.length)).toEqual([PUSH_BATCH, PUSH_BATCH, 3]);
  });

  it('pulls every page, then writes once in parent-first order, and keeps the server cursor', async () => {
    const { deps, applied, saved, pages } = fakeDeps({ state: { lastPushedAt: T2, cursor: 4 } });
    pages.length = 0;
    pages.push(
      { rows: [{ table: 'set_log', data: { id: 'l1', updatedAt: T1 }, seq: 5 }], cursor: 5, more: true },
      { rows: [{ table: 'session', data: { id: 's1', updatedAt: T1 }, seq: 6 }, { table: 'exercise', data: { id: 'x' }, seq: 7 }], cursor: 7, more: false },
    );
    const r = await runSync(deps);
    expect(applied).toHaveLength(1);
    expect(applied[0].map((x) => x.table)).toEqual(['session', 'set_log']); // unknown tables ignored
    expect(r.pulled).toBe(2);
    expect(saved.at(-1)).toEqual({ lastPushedAt: T2, cursor: 7 });
  });

  it('stops paging if the server cursor stops moving', async () => {
    const { deps, pages } = fakeDeps();
    pages.length = 0;
    pages.push({ rows: [], cursor: 0, more: true }, { rows: [], cursor: 0, more: true });
    await expect(runSync(deps)).resolves.toBeTruthy();
  });

  it('keeps the old mark when a push fails, so nothing is lost', async () => {
    const { deps, saved } = fakeDeps(
      {
        api: {
          push: async () => {
            throw new Error('offline');
          },
          pull: async () => ({ rows: [], cursor: 0, more: false }),
        },
        state: { lastPushedAt: T0, cursor: 3 },
      },
      { session: [{ id: 's1', updatedAt: T1 }] },
    );
    await expect(runSync(deps)).rejects.toThrow('offline');
    expect(saved).toEqual([]);
  });
});

describe('the network client', () => {
  const realFetch = globalThis.fetch;
  let calls: { url: string; init: RequestInit }[] = [];

  function respond(...responses: { status: number; body: unknown }[]) {
    calls = [];
    globalThis.fetch = jest.fn(async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const r = responses.shift() ?? { status: 500, body: {} };
      return { status: r.status, json: async () => r.body } as Response;
    }) as unknown as typeof fetch;
  }

  function load() {
    let mod: typeof import('@/services/syncApi') | undefined;
    jest.isolateModules(() => {
      process.env.EXPO_PUBLIC_SYNC_URL = 'https://sync.example.test/';
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      mod = require('@/services/syncApi');
    });
    return mod!;
  }

  afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.EXPO_PUBLIC_SYNC_URL;
  });

  it('asks for a code: makes sure the account exists, then requests the code', async () => {
    const api = load();
    respond({ status: 200, body: { ok: true } }, { status: 401, body: { meta: { session_token: 'pending' } } });
    await expect(api.requestCode('me@example.com')).resolves.toBe('pending');
    expect(calls.map((c) => c.url)).toEqual([
      'https://sync.example.test/api/auth/start',
      'https://sync.example.test/_allauth/app/v1/auth/code/request',
    ]);
  });

  it('confirms the code with the pending token and returns the session token', async () => {
    const api = load();
    respond({ status: 200, body: { meta: { is_authenticated: true, session_token: 'session' } } });
    await expect(api.confirmCode('pending', 'abcd-efgh ')).resolves.toBe('session');
    expect((calls[0].init.headers as Record<string, string>)['X-Session-Token']).toBe('pending');
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ code: 'ABCD-EFGH' });
  });

  it('turns a wrong code, a dead token and no network into plain error kinds', async () => {
    const api = load();
    respond({ status: 400, body: {} });
    await expect(api.confirmCode('pending', 'AAAA-AAAA')).rejects.toMatchObject({ kind: 'bad_code' });
    respond({ status: 401, body: {} });
    await expect(api.makeSyncApi('dead').pull(0)).rejects.toMatchObject({ kind: 'signed_out' });
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    await expect(api.makeSyncApi('t').push([])).rejects.toMatchObject({ kind: 'offline' });
  });

  it('sends the session token on sync and delete calls', async () => {
    const api = load();
    respond({ status: 200, body: { rows: [], cursor: 0, more: false } }, { status: 200, body: { ok: true } });
    await api.makeSyncApi('tok').pull(12);
    await api.deleteServerAccount('tok');
    expect(calls[0].url).toBe('https://sync.example.test/api/sync/pull?since=12&limit=500');
    expect(calls[1].init.method).toBe('DELETE');
    expect(calls.every((c) => (c.init.headers as Record<string, string>)['X-Session-Token'] === 'tok')).toBe(true);
  });
});

describe('backup sign-in on this phone', () => {
  it('a new sign-in starts from scratch; signing out forgets everything', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const acc = require('@/services/syncAccount') as typeof import('@/services/syncAccount');
    acc.saveSyncAccount('a@example.com', 't1');
    acc.saveSyncState({ lastPushedAt: T1, cursor: 9 });
    acc.saveSyncAccount('a@example.com', 't2');
    expect(acc.getSyncState()).toEqual({ lastPushedAt: null, cursor: 0 });
    expect(acc.getSyncAccount()).toEqual({ email: 'a@example.com', token: 't2' });
    acc.clearSyncAccount();
    expect(acc.getSyncAccount()).toBeNull();
  });

  it('keeps the token in secure storage, not the plain key-value store', () => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const acc = require('@/services/syncAccount') as typeof import('@/services/syncAccount');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const kv = require('expo-sqlite/kv-store').default as { getItemSync: (k: string) => string | null; setItemSync: (k: string, v: string) => void };
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const secure = require('expo-secure-store') as { getItem: (k: string) => string | null };
    acc.saveSyncAccount('b@example.com', 'secret-token');
    expect(kv.getItemSync('sync.token')).toBeNull();
    expect(secure.getItem('flexa.syncToken')).toBe('secret-token');
    // A token saved by the earlier build is moved across on first read.
    kv.setItemSync('sync.token', 'old-token');
    expect(acc.getSyncAccount()?.token).toBe('old-token');
    expect(kv.getItemSync('sync.token')).toBeNull();
    acc.clearSyncAccount();
  });
});
