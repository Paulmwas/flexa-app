import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { catalogue } from '@/content/catalogue';
import { strings } from '@/content/strings.en';
import { allSetLogs } from '@/db/repo';
import { progressSummary } from '@/features/progress/summary';
import { shortDate } from '@/features/progress/dates';
import { exerciseName } from '@/features/session/useTodaySession';
import { useAppData } from '@/state/AppData';
import { AppText, Card, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { radius, space } from '@/ui/tokens';

const p = strings.progress;

export default function ProgressScreen() {
  const { colors } = useTheme();
  const data = useAppData();
  const summary = useMemo(
    () => progressSummary(data.history, allSetLogs(), catalogue, data.state),
    [data.history, data.state],
  );

  if (summary.sessions === 0 && summary.recent.length === 0) {
    return (
      <Screen>
        <AppText variant="display">{strings.tabs.progress}</AppText>
        <Card>
          <AppText variant="headline">{p.emptyTitle}</AppText>
          <AppText muted>{p.emptyBody}</AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <AppText variant="display">{strings.tabs.progress}</AppText>
      <View style={[styles.stats, { borderColor: colors.divider }]}>
        <Stat label={p.weeksActive} value={summary.weeksActive} />
        <View style={[styles.rule, { backgroundColor: colors.divider }]} />
        <Stat label={p.sessions} value={summary.sessions} />
      </View>

      <Card>
        <AppText variant="headline">{p.levels}</AppText>
        {summary.levels.map((l) => (
          <View key={l.slot} style={styles.levelRow} accessible accessibilityLabel={`${p.slots[l.slot]}: ${p.levelOf(l.level)}`}>
            <AppText style={{ width: 130 }}>{p.slots[l.slot]}</AppText>
            <View style={styles.bars}>
              {[1, 2, 3, 4].map((n) => (
                <View key={n} style={[styles.bar, { backgroundColor: n <= l.level ? colors.primary : colors.divider }]} />
              ))}
            </View>
          </View>
        ))}
      </Card>

      {summary.best.length ? (
        <Card>
          <AppText variant="headline">{p.best}</AppText>
          {summary.best.map((b) => (
            <View key={b.exerciseId} style={styles.row}>
              <AppText style={{ flex: 1 }}>{exerciseName(b.exerciseId)}</AppText>
              <AppText variant="label" color={colors.primary}>
                {b.isHold ? p.bestHold(b.value) : p.bestReps(b.value)}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <AppText variant="headline">{p.recent}</AppText>
        {summary.recent.map((s, i) => (
          <View key={`${s.date}-${i}`} style={styles.row}>
            <AppText style={{ flex: 1 }}>{shortDate(s.date)}</AppText>
            <AppText variant="label" muted>
              {s.kind === 'seven' ? strings.focus.seven : s.kind === 'mobility' ? strings.focus.mobility : strings.focus[s.variant ?? 'A']}
            </AppText>
            <AppText variant="label" color={s.completed ? colors.success : colors.textMuted}>
              {s.completed ? p.complete : p.partial}
            </AppText>
          </View>
        ))}
      </Card>
    </Screen>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1, gap: 2 }} accessible accessibilityLabel={`${label}: ${value}`}>
      <AppText variant="display">{value}</AppText>
      <AppText variant="label" muted>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.lg, paddingVertical: space.md, borderTopWidth: 2, borderBottomWidth: 2 },
  rule: { width: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 40 },
  levelRow: { flexDirection: 'row', alignItems: 'center', minHeight: 36 },
  bars: { flex: 1, flexDirection: 'row', gap: 4 },
  bar: { flex: 1, height: 10, borderRadius: radius.sm },
});
