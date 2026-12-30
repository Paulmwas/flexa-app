/**
 * Small device-only preferences, stored in expo-sqlite's key-value store.
 * Larger data (plans, sessions, logs) lives in the Drizzle database (src/db).
 */
import Storage from 'expo-sqlite/kv-store';

export type ThemePreference = 'system' | 'dark' | 'light';

const THEME_KEY = 'pref.theme';

export function getThemePreference(): ThemePreference {
  const v = Storage.getItemSync(THEME_KEY);
  return v === 'dark' || v === 'light' ? v : 'system';
}

export function setThemePreference(value: ThemePreference): void {
  Storage.setItemSync(THEME_KEY, value);
}

const PAUSE_KEY = 'pref.reminderPausedUntil';
const ASKED_KEY = 'pref.reminderAsked';

/** Reminders paused until the end of this local date, or null. */
export function getReminderPause(): string | null {
  return Storage.getItemSync(PAUSE_KEY) || null;
}

export function setReminderPause(date: string | null): void {
  if (date) Storage.setItemSync(PAUSE_KEY, date);
  else Storage.removeItemSync(PAUSE_KEY);
}

/** True once the after-first-session reminder offer has been shown (it is shown once). */
export function wasReminderOffered(): boolean {
  return Storage.getItemSync(ASKED_KEY) === '1';
}

export function markReminderOffered(): void {
  Storage.setItemSync(ASKED_KEY, '1');
}

// ---------- Phase 4: coach, extras (all off by default except the coach address) ----------

function getFlag(key: string, fallback: boolean): boolean {
  const v = Storage.getItemSync(key);
  return v === null || v === undefined ? fallback : v === '1';
}

function setFlag(key: string, on: boolean): void {
  Storage.setItemSync(key, on ? '1' : '0');
}

export type Extras = {
  /** Say "brother" / "sister" in the masculine and feminine coach styles. */
  coachAddress: boolean;
  /** One food tip after a session, at most once a day (B rules 19–22). Off by default. */
  foodTips: boolean;
  /** Told by a clinician to limit protein (or kidney disease): hide protein tips (B rule 22). */
  limitProtein: boolean;
  /** Show the Pause card entry on Today (B rule 26). Off by default. */
  pauseCard: boolean;
  /** Keep the support card visible in Settings after the user asked for help (B rule 27). */
  supportVisible: boolean;
  /** Short beeps on the last 3 seconds of every timer, and a "go" beep. On by default. */
  beeps: boolean;
};

const EXTRA_KEYS: Record<keyof Extras, [string, boolean]> = {
  coachAddress: ['pref.coachAddress', true],
  foodTips: ['pref.foodTips', false],
  limitProtein: ['pref.limitProtein', false],
  pauseCard: ['pref.pauseCard', false],
  supportVisible: ['pref.supportVisible', false],
  beeps: ['pref.beeps', true],
};

export function getExtras(): Extras {
  const out = {} as Extras;
  for (const k of Object.keys(EXTRA_KEYS) as (keyof Extras)[]) {
    const [key, fallback] = EXTRA_KEYS[k];
    out[k] = getFlag(key, fallback);
  }
  return out;
}

export function setExtra(k: keyof Extras, on: boolean): void {
  setFlag(EXTRA_KEYS[k][0], on);
}

const FOOD_TIP_KEY = 'pref.foodTipShownOn';

/** The local date the last food tip was shown (at most one a day, B rule 20). */
export function getFoodTipShownOn(): string | null {
  return Storage.getItemSync(FOOD_TIP_KEY) || null;
}

export function setFoodTipShownOn(date: string): void {
  Storage.setItemSync(FOOD_TIP_KEY, date);
}

const RECHARGE_KEY = 'pref.rechargeWeekOf';

/** Monday of a recharge week the user chose (rule A28 offers it; it is never forced). */
export function getChosenRechargeWeek(): string | null {
  return Storage.getItemSync(RECHARGE_KEY) || null;
}

export function setChosenRechargeWeek(monday: string | null): void {
  if (monday) Storage.setItemSync(RECHARGE_KEY, monday);
  else Storage.removeItemSync(RECHARGE_KEY);
}

/** Used by "Delete my data". */
export function clearPreferences(): void {
  Storage.clearSync();
}
