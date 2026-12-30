import { toEngineProfile, toEngineSettings, toHistory, type FeedbackRow, type SessionRow } from '@/db/mappers';
import { localToday } from '@/services/clock';

const s = (id: string, date: string, over: Partial<SessionRow> = {}): SessionRow => ({
  id,
  date,
  kind: 'planned',
  completed: true,
  variant: 'A',
  deletedAt: null,
  ...over,
});
const fb = (sessionId: string, over: Partial<FeedbackRow> = {}): FeedbackRow => ({
  sessionId,
  feeling: null,
  pain: 'none',
  exerciseId: null,
  bodyArea: null,
  deletedAt: null,
  ...over,
});

describe('toEngineProfile', () => {
  it('defaults to an unanswered health check', () => {
    expect(toEngineProfile(null)).toEqual({ healthStatus: 'unanswered', clearedByClinician: false, healthCheckedAt: null });
  });
  it('keeps only the date part of the check time', () => {
    expect(
      toEngineProfile({ healthStatus: 'clear', clearedByClinician: false, healthCheckedAt: '2027-01-05T06:00:00.000Z' })
        .healthCheckedAt,
    ).toBe('2027-01-05');
  });
});

describe('toEngineSettings', () => {
  it('parses JSON columns and drops unknown kit', () => {
    const st = toEngineSettings({
      daysOfWeek: '[1,3,5]',
      sessionMinutes: 25,
      equipment: '["band","rocket","door"]',
      smallSpace: false,
      noJumping: true,
    });
    expect(st).toEqual({ daysOfWeek: [1, 3, 5], sessionMinutes: 25, available: ['band', 'door'], noJumping: true, smallSpace: false });
  });
  it('survives broken JSON and odd lengths', () => {
    const st = toEngineSettings({ daysOfWeek: 'oops', sessionMinutes: 12, equipment: '{}', smallSpace: true, noJumping: true });
    expect(st.daysOfWeek).toEqual([]);
    expect(st.sessionMinutes).toBe(15);
    expect(st.available).toEqual([]);
  });
});

describe('toHistory', () => {
  it('sorts sessions, attaches the session feeling, and skips deleted rows', () => {
    const h = toHistory(
      [s('b', '2027-01-08'), s('a', '2027-01-06'), s('x', '2027-01-07', { deletedAt: '2027-01-07T00:00:00Z' })],
      [fb('a', { feeling: 'easy' }), fb('b', { feeling: 'hard', exerciseId: 'plank' })],
    );
    expect(h.sessions.map((r) => r.date)).toEqual(['2027-01-06', '2027-01-08']);
    expect(h.sessions[0].feeling).toBe('easy');
    expect(h.sessions[1].feeling).toBeNull(); // exercise-level feedback is not the session feeling
    expect(h.firstSessionDate).toBe('2027-01-06');
  });

  it('turns pain feedback into dated pain reports', () => {
    const h = toHistory([s('a', '2027-01-06', { completed: false })], [fb('a', { pain: 'sharp', exerciseId: 'push_up', bodyArea: 'shoulder' })]);
    expect(h.pain).toEqual([{ date: '2027-01-06', kind: 'sharp', exerciseId: 'push_up', bodyArea: 'shoulder' }]);
    expect(h.firstSessionDate).toBeNull();
  });
});

describe('localToday', () => {
  it('uses local calendar fields', () => {
    expect(localToday(new Date(2027, 0, 5, 23, 59))).toBe('2027-01-05');
  });
});
