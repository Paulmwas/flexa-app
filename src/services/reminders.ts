/**
 * Local reminders with expo-notifications. No push server (F-tech-research §4).
 * The schedule is rebuilt from the database on every app open: cancel all, then reschedule.
 */
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { strings } from '@/content/strings.en';
import type { PlannedReminder } from '@/features/reminders/planReminders';

const CHANNEL = 'reminders';

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: strings.reminders.channelName,
    // The enum is re-exported with `export *` from a .d.ts, which eslint-plugin-import cannot follow; tsc checks it.
    // eslint-disable-next-line import/namespace
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export async function hasPermission(): Promise<boolean> {
  const s = await Notifications.getPermissionsAsync();
  return s.granted;
}

/** Asks the OS. Call only right after the user taps "Turn on" (never on first launch). */
export async function requestPermission(): Promise<boolean> {
  await ensureChannel();
  if (await hasPermission()) return true;
  const s = await Notifications.requestPermissionsAsync();
  return s.granted;
}

export async function cancelAllReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

export async function syncReminders(planned: PlannedReminder[], sessionMinutes: number) {
  await cancelAllReminders();
  if (planned.length === 0 || !(await hasPermission())) return;
  await ensureChannel();
  const now = Date.now();
  for (const r of planned) {
    const [y, m, d] = r.date.split('-').map(Number);
    const when = new Date(y, m - 1, d, r.hour, r.minute);
    if (when.getTime() <= now) continue;
    const text = r.kind === 'daily' ? strings.reminders.daily(sessionMinutes) : strings.reminders.gentle;
    await Notifications.scheduleNotificationAsync({
      content: { title: strings.appName, body: text },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when, channelId: CHANNEL },
    });
  }
}
