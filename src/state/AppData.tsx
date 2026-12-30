/**
 * App-wide data: what the engine needs, loaded from SQLite, plus the session in progress.
 * Screens call `refresh()` after writing to the database.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';

import { catalogue } from '@/content/catalogue';
import type { CoachStyle } from '@/content/coach';
import { getProfileRow, getSettingsRow, loadEngineData, seedCatalogue } from '@/db/repo';
import { alreadyTrainedToday } from '@/engine';
import type { History, Profile, Session, Settings, TodayFlags, TrainingState } from '@/engine/types';
import { planReminders, type ReminderSettings } from '@/features/reminders/planReminders';
import type { LoggedSet } from '@/features/session/results';
import { localToday } from '@/services/clock';
import { getChosenRechargeWeek, getExtras, getReminderPause, type Extras } from '@/services/preferences';
import { configureNotifications, syncReminders } from '@/services/reminders';
import { backupNow } from '@/features/sync/useBackup';

export type ActiveSession = {
  /** Database row ID. */
  id: string;
  session: Session;
  startedAtMs: number;
};

type AppData = {
  onboarded: boolean;
  profile: Profile;
  settings: Settings;
  state: TrainingState;
  history: History;
  reminders: ReminderSettings;
  coachStyle: CoachStyle;
  voiceOn: boolean;
  hapticsOn: boolean;
  extras: Extras;
  /** Monday of a recharge week the user chose, or null. */
  rechargeWeekOf: string | null;
  /** Date the user picked "easier today" (rule A29). Kept in memory only. */
  easierOn: string | null;
  setEasierOn: (d: string | null) => void;
  flags: TodayFlags;
  setFlags: (f: TodayFlags) => void;
  active: ActiveSession | null;
  setActive: (a: ActiveSession | null) => void;
  /** The session that just finished, for the finish screen. */
  lastFinished: FinishedSession | null;
  setLastFinished: (v: AppData['lastFinished']) => void;
  refresh: () => void;
};

export type FinishedSession = {
  id: string;
  session: Session;
  minutes: number;
  completed: boolean;
  logs: LoggedSet[];
};

const Ctx = createContext<AppData | null>(null);

const NO_FLAGS: TodayFlags = { sore: false, sleptBadly: false, unwell: false };

function load() {
  seedCatalogue(catalogue);
  const engine = loadEngineData();
  const row = getSettingsRow();
  const reminders: ReminderSettings = {
    enabled: row?.remindersOn ?? false,
    time: row?.reminderTime ?? '05:45',
    daysOfWeek: engine.settings.daysOfWeek,
    pausedUntil: getReminderPause(),
  };
  const profileRow = getProfileRow();
  return {
    onboarded: !!profileRow?.onboardedAt,
    ...engine,
    reminders,
    coachStyle: (profileRow?.coachStyle ?? 'neutral') as CoachStyle,
    voiceOn: row?.voiceOn ?? false,
    hapticsOn: row?.hapticsOn ?? true,
    extras: getExtras(),
    rechargeWeekOf: getChosenRechargeWeek(),
  };
}

configureNotifications();

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState(load);
  const [flags, setFlags] = useState<TodayFlags>(NO_FLAGS);
  const [active, setActive] = useState<ActiveSession | null>(null);
  const [lastFinished, setLastFinished] = useState<AppData['lastFinished']>(null);
  const [easierOn, setEasierOn] = useState<string | null>(null);

  const refresh = useCallback(() => setData(load()), []);

  // Coming back to the app: reload (the date may have changed). This also rebuilds reminders.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') return;
      refresh();
      // Opt-in backup, in the background. Offline or signed out: nothing happens, nothing waits.
      backupNow()
        .then((r) => {
          if (r && r.changedHere > 0) refresh();
        })
        .catch(() => {});
    });
    return () => sub.remove();
  }, [refresh]);

  // Rebuild the reminder schedule from the database whenever it may have changed (F-tech-research §4).
  useEffect(() => {
    const now = new Date();
    const today = localToday(now);
    const planned = planReminders({
      settings: data.reminders,
      today,
      nowMinutes: now.getHours() * 60 + now.getMinutes(),
      doneToday: alreadyTrainedToday(data.history, today),
    });
    syncReminders(planned, data.settings.sessionMinutes).catch(() => {});
  }, [data.reminders, data.history, data.settings.sessionMinutes]);

  const value = useMemo<AppData>(
    () => ({ ...data, flags, setFlags, easierOn, setEasierOn, active, setActive, lastFinished, setLastFinished, refresh }),
    [data, flags, easierOn, active, lastFinished, refresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppData {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppData must be used inside <AppDataProvider>');
  return v;
}
