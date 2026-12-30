import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { COACH_STYLES, coach, coachStyleLabels, type CoachStyle } from '@/content/coach';
import { strings } from '@/content/strings.en';
import { deleteAll, exportAll, getSettingsRow, saveSettings, setClearedByClinician, setCoachStyle } from '@/db/repo';
import { addDays } from '@/engine';
import { healthResultText } from '@/features/health/HealthCheckForm';
import { SupportCard } from '@/features/support/SupportCard';
import { BackupCard } from '@/features/sync/BackupCard';
import { localToday } from '@/services/clock';
import {
  clearPreferences,
  setExtra,
  setReminderPause,
  type Extras,
  type ThemePreference,
} from '@/services/preferences';
import { cancelAllReminders, requestPermission } from '@/services/reminders';
import { clearSyncAccount } from '@/services/syncAccount';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Chip, Screen, Sheet } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { radius, space, touch } from '@/ui/tokens';

const st = strings.settings;
const cs = strings.coachSettings;
const o = strings.onboarding;

const themeOptions: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: st.themeSystem },
  { value: 'dark', label: st.themeDark },
  { value: 'light', label: st.themeLight },
];

type Kit = 'band' | 'backpack' | 'table' | 'door';

export default function SettingsScreen() {
  const { colors, preference, setPreference } = useTheme();
  const router = useRouter();
  const data = useAppData();
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [denied, setDenied] = useState(false);
  const row = getSettingsRow();
  const today = localToday();

  const save = (patch: Parameters<typeof saveSettings>[0]) => {
    saveSettings(patch);
    data.refresh();
  };

  const toggleReminders = async () => {
    if (data.reminders.enabled) return save({ remindersOn: false });
    const ok = await requestPermission().catch(() => false);
    setDenied(!ok);
    if (ok) save({ remindersOn: true });
  };

  const pause = (on: boolean) => {
    setReminderPause(on ? addDays(today, 6) : null);
    data.refresh();
  };

  const extra = (k: keyof Extras, on: boolean) => {
    setExtra(k, on);
    data.refresh();
  };

  const chooseStyle = (style: CoachStyle) => {
    setCoachStyle(style);
    data.refresh();
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const exportData = () => {
    Share.share({ title: 'Flexa data', message: JSON.stringify(exportAll(), null, 2) }).catch(() => {});
  };

  const deleteEverything = async () => {
    deleteAll();
    clearPreferences();
    // Otherwise the next backup would pull everything straight back onto this phone.
    clearSyncAccount();
    await cancelAllReminders().catch(() => {});
    setPreference('system');
    setDeleteOpen(false);
    data.refresh();
    router.replace('/onboarding');
  };

  const paused = data.reminders.pausedUntil !== null && data.reminders.pausedUntil >= today;

  return (
    <Screen>
      <AppText variant="display">{strings.tabs.settings}</AppText>

      <Card>
        <AppText variant="headline">{st.remindersHeading}</AppText>
        <Chip label={st.remindersOn} selected={data.reminders.enabled} onPress={toggleReminders} testID="reminders-toggle" />
        {denied ? <AppText muted>{strings.reminders.deniedNote}</AppText> : null}
        {data.reminders.enabled ? (
          <>
            <AppText variant="label" muted>
              {st.reminderTime}
            </AppText>
            <View style={styles.wrap}>
              {['05:15', '05:45', '06:15', '06:45', '12:15', '17:45', '19:15'].map((t) => (
                <Chip key={t} label={t} selected={data.reminders.time === t} onPress={() => save({ reminderTime: t })} />
              ))}
            </View>
            {paused ? (
              <>
                <AppText muted>{st.pausedUntil(data.reminders.pausedUntil!)}</AppText>
                <Button label={st.resume} icon="reminderOn" variant="secondary" onPress={() => pause(false)} />
              </>
            ) : (
              <Button label={st.pauseWeek} icon="reminderOff" variant="secondary" onPress={() => pause(true)} />
            )}
          </>
        ) : null}
      </Card>

      <Card>
        <AppText variant="headline">{cs.heading}</AppText>
        <AppText variant="label" muted>
          {cs.style}
        </AppText>
        <View style={styles.wrap}>
          {COACH_STYLES.map((k) => (
            <Chip key={k} label={coachStyleLabels[k]} selected={data.coachStyle === k} onPress={() => chooseStyle(k)} testID={`coach-${k}`} />
          ))}
        </View>
        <AppText variant="caption" muted>
          {cs.styleNote}
        </AppText>
        <AppText muted>
          {cs.sample}: “{coach({ style: data.coachStyle, address: data.extras.coachAddress }).finish}”
        </AppText>
        {data.coachStyle !== 'neutral' ? (
          <Chip label={cs.address} selected={data.extras.coachAddress} onPress={() => extra('coachAddress', !data.extras.coachAddress)} />
        ) : null}
        <Chip label={cs.voice} selected={data.voiceOn} onPress={() => save({ voiceOn: !data.voiceOn })} testID="voice-toggle" />
        <AppText variant="caption" muted>
          {cs.voiceNote}
        </AppText>
        <Chip label={cs.beeps} selected={data.extras.beeps} onPress={() => extra('beeps', !data.extras.beeps)} testID="beeps-toggle" />
        <AppText variant="caption" muted>
          {cs.beepsNote}
        </AppText>
        <Chip label={cs.haptics} selected={data.hapticsOn} onPress={() => save({ hapticsOn: !data.hapticsOn })} />
      </Card>

      <Card>
        <AppText variant="headline">{st.scheduleHeading}</AppText>
        <AppText variant="label" muted>
          {o.daysLabel} · {o.daysCount(data.settings.daysOfWeek.length)}
        </AppText>
        <View style={styles.wrap}>
          {o.weekdaysShort.map((label, i) => (
            <Chip
              key={label}
              label={label}
              selected={data.settings.daysOfWeek.includes(i + 1)}
              onPress={() => {
                const next = toggle(data.settings.daysOfWeek, i + 1).sort((a, b) => a - b);
                if (next.length > 0) save({ daysOfWeek: next });
              }}
            />
          ))}
        </View>
        <AppText variant="label" muted>
          {o.timeLabel}
        </AppText>
        <View style={styles.wrap}>
          {Object.entries(o.times).map(([value, label]) => (
            <Chip key={value} label={label} selected={row?.trainTime === value} onPress={() => save({ trainTime: value })} />
          ))}
        </View>
        <AppText variant="label" muted>
          {st.lengthLabel}
        </AppText>
        <View style={styles.wrap}>
          {([7, 15, 25, 40] as const).map((m) => (
            <Chip
              key={m}
              label={`${m} ${strings.common.min}`}
              selected={data.settings.sessionMinutes === m}
              onPress={() => save({ sessionMinutes: m })}
            />
          ))}
        </View>
      </Card>

      <Card>
        <AppText variant="headline">{st.kitHeading}</AppText>
        <AppText muted>{o.kitNone}</AppText>
        <View style={styles.wrap}>
          {(['band', 'backpack', 'table', 'door'] as Kit[]).map((k) => (
            <Chip
              key={k}
              label={o.kit[k]}
              selected={data.settings.available.includes(k)}
              onPress={() => save({ equipment: toggle(data.settings.available, k) })}
            />
          ))}
        </View>
        <AppText variant="caption" muted>
          {o.tableCheck}
        </AppText>
        <AppText variant="caption" muted>
          {o.doorCheck}
        </AppText>
        <View style={styles.wrap}>
          <Chip label={o.smallSpace} selected={data.settings.smallSpace} onPress={() => save({ smallSpace: !data.settings.smallSpace })} />
          <Chip label={o.noJumping} selected={data.settings.noJumping} onPress={() => save({ noJumping: !data.settings.noJumping })} />
        </View>
      </Card>

      <Card>
        <AppText variant="headline">{st.healthHeading}</AppText>
        <AppText muted>{healthResultText(data.profile.healthStatus)}</AppText>
        <AppText variant="caption" muted>
          {st.healthNote}
        </AppText>
        {data.profile.healthStatus === 'see_clinician' ||
        data.profile.healthStatus === 'pregnant' ||
        data.profile.healthStatus === 'postnatal' ? (
          <Chip
            label={st.healthCleared}
            selected={data.profile.clearedByClinician}
            onPress={() => {
              setClearedByClinician(!data.profile.clearedByClinician);
              data.refresh();
            }}
          />
        ) : null}
        <Button label={st.healthUpdate} icon="health" variant="secondary" onPress={() => router.push('/health')} />
      </Card>

      <Card>
        <AppText variant="headline">{strings.food.heading}</AppText>
        <AppText variant="caption" muted>
          {strings.food.note}
        </AppText>
        <Chip label={strings.food.toggle} selected={data.extras.foodTips} onPress={() => extra('foodTips', !data.extras.foodTips)} testID="food-toggle" />
        {data.extras.foodTips ? (
          <Chip
            label={strings.food.limitProtein}
            selected={data.extras.limitProtein}
            onPress={() => extra('limitProtein', !data.extras.limitProtein)}
          />
        ) : null}
      </Card>

      <Card>
        <AppText variant="headline">{strings.pause.heading}</AppText>
        <AppText variant="caption" muted>
          {strings.pause.note}
        </AppText>
        <Chip label={strings.pause.toggle} selected={data.extras.pauseCard} onPress={() => extra('pauseCard', !data.extras.pauseCard)} testID="pause-toggle" />
      </Card>

      {data.extras.supportVisible ? (
        <SupportCard>
          <Button label={strings.support.hide} variant="quiet" onPress={() => extra('supportVisible', false)} />
        </SupportCard>
      ) : null}

      <Card>
        <AppText variant="headline">{st.displayHeading}</AppText>
        <AppText variant="label" muted>
          {st.theme}
        </AppText>
        <View style={styles.segment} accessibilityRole="radiogroup">
          {themeOptions.map((opt) => {
            const selected = opt.value === preference;
            return (
              <Pressable
                key={opt.value}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                accessibilityLabel={`${st.theme}: ${opt.label}`}
                testID={`theme-${opt.value}`}
                onPress={() => setPreference(opt.value)}
                style={[
                  styles.option,
                  {
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected ? colors.primary : 'transparent',
                  },
                ]}>
                <AppText variant="label" color={selected ? colors.onPrimary : colors.text}>
                  {opt.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <BackupCard />

      <Card>
        <AppText variant="headline">{st.dataHeading}</AppText>
        <AppText muted>{st.privacy}</AppText>
        <AppText variant="caption" muted>
          {st.exportNote}
        </AppText>
        <Button label={st.exportData} variant="secondary" onPress={exportData} />
        <Button label={st.deleteData} variant="danger" onPress={() => setDeleteOpen(true)} />
      </Card>

      <Card>
        <AppText variant="headline">{st.aboutHeading}</AppText>
        <AppText muted>{st.disclaimer}</AppText>
        <AppText variant="caption" muted>
          {st.licences}
        </AppText>
      </Card>

      <Sheet visible={deleteOpen} title={st.deleteTitle} onClose={() => setDeleteOpen(false)}>
        <AppText muted>{st.deleteBody}</AppText>
        <Button label={strings.common.cancel} variant="secondary" onPress={() => setDeleteOpen(false)} />
        <Button label={st.deleteConfirm} variant="danger" onPress={deleteEverything} testID="delete-confirm" />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  segment: { flexDirection: 'row', gap: space.xs },
  option: {
    flex: 1,
    minHeight: touch.min,
    borderWidth: 2,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
