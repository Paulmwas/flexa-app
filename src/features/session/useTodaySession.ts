import { useCallback, useMemo } from 'react';

import { catalogue } from '@/content/catalogue';
import { strings } from '@/content/strings.en';
import { buildSession, mondayOf, type Session } from '@/engine';
import { localToday } from '@/services/clock';
import { useAppData } from '@/state/AppData';

import { focusKey } from './results';

/** Today's session from the plan engine, plus a builder for the 7-minute version. */
export function useTodaySession() {
  const data = useAppData();
  const today = localToday();

  const base = useMemo(
    () => ({
      today,
      profile: data.profile,
      settings: data.settings,
      catalogue,
      state: data.state,
      history: data.history,
      flags: data.flags,
      chooseRecharge: data.rechargeWeekOf === mondayOf(today),
      requestEasier: data.easierOn === today,
    }),
    [today, data.profile, data.settings, data.state, data.history, data.flags, data.rechargeWeekOf, data.easierOn],
  );

  const build = useMemo(() => buildSession(base), [base]);
  const buildSeven = useCallback(() => buildSession({ ...base, requestSeven: true }), [base]);
  const coachOpts = { style: data.coachStyle, address: data.extras.coachAddress };

  return { today, build, buildSeven, coachOpts };
}

export function sessionTitle(s: Session): string {
  const usesKit = s.items.some((i) => catalogue.exercises.find((e) => e.id === i.exerciseId)?.requires.length);
  return `${strings.focus[focusKey(s)]} · ${s.minutes} ${strings.common.min} · ${
    usesKit ? strings.today.withKit : strings.today.noKit
  }`;
}

export function exerciseName(id: string): string {
  return catalogue.exercises.find((e) => e.id === id)?.name ?? id;
}
