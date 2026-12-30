import { useRouter } from 'expo-router';
import { useCallback } from 'react';

import { startSessionRow } from '@/db/repo';
import type { Session } from '@/engine/types';
import { useAppData } from '@/state/AppData';

/** Creates the session row (so logged sets are safe even if the app closes) and opens the player. */
export function useStartSession() {
  const router = useRouter();
  const { setActive } = useAppData();
  return useCallback(
    (session: Session) => {
      const id = startSessionRow({
        date: session.date,
        kind: session.kind,
        label: session.label,
        variant: session.variant,
      });
      setActive({ id, session, startedAtMs: Date.now() });
      router.push('/player');
    },
    [router, setActive],
  );
}
