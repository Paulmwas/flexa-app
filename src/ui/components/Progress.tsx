import { StyleSheet, View } from 'react-native';

import { strings } from '@/content/strings.en';
import { useTheme } from '@/ui/theme';
import { palettes, radius, space } from '@/ui/tokens';

import { AppText } from './AppText';

/**
 * Seven dots, Monday to Sunday. Done = green. Not done = neutral. Never red, never crosses.
 */
export function WeekDots({ doneDays, todayIndex, done, goal }: { doneDays: boolean[]; todayIndex: number; done: number; goal: number }) {
  const { colors } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={strings.today.weekProgress(done, goal)}
      style={{ gap: space.xs }}>
      <View style={styles.dots}>
        {doneDays.map((d, i) => (
          <View key={i} style={{ alignItems: 'center', gap: 4 }}>
            <View
              style={[
                styles.dot,
                {
                  backgroundColor: d ? colors.success : 'transparent',
                  borderColor: i === todayIndex ? colors.text : d ? colors.success : colors.border,
                },
              ]}
            />
            <AppText variant="caption" muted>
              {strings.onboarding.weekdaysShort[i].slice(0, 1)}
            </AppText>
          </View>
        ))}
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
  dot: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 2 },
  segments: { flexDirection: 'row', gap: 4 },
  segment: { flex: 1, height: 6, borderRadius: 3 },
});
