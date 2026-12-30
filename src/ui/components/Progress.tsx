import { StyleSheet, View } from 'react-native';

import { strings } from '@/content/strings.en';
import { useTheme } from '@/ui/theme';
import { palettes, radius, space } from '@/ui/tokens';

import { AppText } from './AppText';

/**
 * The week as a horizon: seven days sitting on one line, Monday to Sunday.
 * Done = a filled green disc. Today = a ring. Never red, never crosses, missed days look like
 * any other day (kindness rules).
 */
export function WeekDots({ doneDays, todayIndex, done, goal }: { doneDays: boolean[]; todayIndex: number; done: number; goal: number }) {
  const { colors } = useTheme();
  return (
    <View accessible accessibilityLabel={strings.today.weekProgress(done, goal)} style={{ gap: space.sm }}>
      <View style={styles.dots}>
        <View style={[styles.horizon, { backgroundColor: colors.divider }]} />
        {doneDays.map((d, i) => {
          const isToday = i === todayIndex;
          return (
            <View key={i} style={styles.day}>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: d ? colors.success : colors.bg,
                    borderColor: d ? colors.success : isToday ? colors.text : colors.divider,
                  },
                ]}
              />
              <AppText variant="caption" color={isToday ? colors.text : colors.textMuted}>
                {strings.onboarding.weekdaysShort[i].slice(0, 1)}
              </AppText>
            </View>
          );
        })}
      </View>
      <AppText variant="label" muted>
        {strings.today.weekProgress(done, goal)}
      </AppText>
    </View>
  );
}

/** Segmented progress: done = green, current = orange, upcoming = grey. Player uses the dark palette. */
export function Segments({ total, current, dark }: { total: number; current: number; dark?: boolean }) {
  const theme = useTheme();
  const c = dark ? palettes.dark : theme.colors;
  return (
    <View style={styles.segments} accessibilityLabel={strings.player.of(current + 1, total)}>
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            { backgroundColor: i < current ? c.success : i === current ? c.primary : c.divider },
          ]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  dots: { flexDirection: 'row', justifyContent: 'space-between' },
  /** Runs through the centre of the 22 dp discs (each centred in a 28 dp column). */
  horizon: { position: 'absolute', left: 14, right: 14, top: 10, height: 2, borderRadius: 1 },
  day: { alignItems: 'center', gap: 6, width: 28 },
  dot: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 2 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
});
