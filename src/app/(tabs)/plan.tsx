import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { strings } from '@/content/strings.en';
import { isRechargeWeek, mondayOf } from '@/engine';
import { weekPlan } from '@/features/progress/summary';
import { localToday } from '@/services/clock';
import { setChosenRechargeWeek } from '@/services/preferences';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Screen } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const p = strings.plan;

export default function PlanScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const data = useAppData();
  const today = localToday();
  const days = weekPlan(data.history, data.settings, today);
  const monday = mondayOf(today);
  const auto = isRechargeWeek(data.history, data.settings, today);
  const chosen = data.rechargeWeekOf === monday;
  const setRecharge = (on: boolean) => {
    setChosenRechargeWeek(on ? monday : null);
    data.refresh();
  };

  return (
    <Screen>
      <AppText variant="display">{strings.tabs.plan}</AppText>
      <Card>
        <AppText variant="headline">{p.thisWeek}</AppText>
        <AppText variant="label" muted>
          {p.goal(data.settings.daysOfWeek.length)}
        </AppText>
        {days.map((d) => (
          <View key={d.date} style={styles.row} accessible accessibilityLabel={`${strings.onboarding.weekdaysShort[d.weekday - 1]}: ${label(d.status, data.settings.sessionMinutes)}`}>
            <AppText variant="headline" style={styles.day} color={d.status === 'today' ? colors.primary : colors.text}>
              {strings.onboarding.weekdaysShort[d.weekday - 1]}
            </AppText>
            <AppText style={{ flex: 1 }} muted={d.status === 'rest'}>
              {label(d.status, data.settings.sessionMinutes)}
            </AppText>
            {d.status === 'done' ? <Icon name="done" color={colors.success} /> : null}
            {d.status === 'today' ? <Icon name="today" color={colors.primary} /> : null}
          </View>
        ))}
        <Button label={p.changeSchedule} icon="settings" variant="secondary" onPress={() => router.push('/settings')} />
      </Card>
      <Card>
        <AppText variant="headline">{p.rechargeHeading}</AppText>
        {auto ? (
          <AppText muted>{p.rechargeAuto}</AppText>
        ) : chosen ? (
          <>
            <AppText muted>{p.rechargeChosen}</AppText>
            <Button label={p.rechargeUndo} variant="secondary" onPress={() => setRecharge(false)} />
          </>
        ) : (
          <>
            <AppText muted>{p.rechargeBody}</AppText>
            <Button label={p.rechargeTake} icon="easier" variant="secondary" onPress={() => setRecharge(true)} testID="plan-recharge" />
          </>
        )}
      </Card>
      <Card>
        <AppText variant="headline">{p.howItWorks}</AppText>
        <AppText muted>{p.howBody}</AppText>
      </Card>
    </Screen>
  );
}

function label(status: string, minutes: number): string {
  if (status === 'done') return p.done;
  if (status === 'today') return `${p.today}, ${p.planned(minutes).toLowerCase()}`;
  if (status === 'planned') return p.planned(minutes);
  return p.rest;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 },
  day: { width: 48 },
});
