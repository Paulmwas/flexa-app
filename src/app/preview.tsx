import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { catalogue } from '@/content/catalogue';
import { strings } from '@/content/strings.en';
import type { SessionItem } from '@/engine/types';
import { useStartSession } from '@/features/session/useStartSession';
import { exerciseName, sessionTitle, useTodaySession } from '@/features/session/useTodaySession';
import { AppText, Button, Card, Screen } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const p = strings.preview;

function dose(it: SessionItem): string {
  if (it.seconds !== null) return p.setsSecs(it.sets, it.seconds, it.perSide);
  return p.setsReps(it.sets, it.reps ?? 0, it.perSide);
}

/** Read-only list of today's exercises (USER_FLOW §4). Start is always one tap away. */
export default function PreviewScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { build } = useTodaySession();
  const startSession = useStartSession();

  if (build.status !== 'ready') {
    return (
      <Screen>
        <Button label={strings.common.back} variant="quiet" onPress={() => router.back()} />
      </Screen>
    );
  }
  const s = build.session;
  const main = s.items.filter((i) => i.block === 'main');
  const groups = [...new Set(main.map((i) => i.group))].sort((a, b) => a - b);

  const row = (it: SessionItem, key: string) => {
    const ex = catalogue.exercises.find((e) => e.id === it.exerciseId);
    return (
      <View key={key} style={styles.row}>
        <View style={{ flex: 1 }}>
          <AppText variant="headline">{exerciseName(it.exerciseId)}</AppText>
          {ex && it.block === 'main' ? (
            <AppText variant="caption" muted>
              {p.level(ex.level)}
            </AppText>
          ) : null}
        </View>
        <AppText variant="label" color={colors.primary}>
          {it.block === 'main' ? dose(it) : `${it.seconds ?? 60} s`}
        </AppText>
      </View>
    );
  };

  return (
    <Screen>
      <Button label={strings.common.back} variant="quiet" onPress={() => router.back()} />
      <AppText variant="title">{sessionTitle(s)}</AppText>
      {s.items.some((i) => i.block === 'warmup') ? (
        <Card>
          <AppText variant="label" muted>
            {p.warmup}
          </AppText>
          {s.items.filter((i) => i.block === 'warmup').map((it, i) => row(it, `w${i}`))}
        </Card>
      ) : null}
      {groups.map((g, gi) => (
        <Card key={g}>
          <AppText variant="label" muted>
            {groups.length > 1 ? p.round(gi + 1) : p.main}
          </AppText>
          {main.filter((i) => i.group === g).map((it, i) => row(it, `m${g}-${i}`))}
        </Card>
      ))}
      {s.items.some((i) => i.block === 'cooldown') ? (
        <Card>
          <AppText variant="label" muted>
            {p.cooldown}
          </AppText>
          {s.items.filter((i) => i.block === 'cooldown').map((it, i) => row(it, `c${i}`))}
        </Card>
      ) : null}
      <Button label={strings.today.start} icon="start" size="start" onPress={() => startSession(s)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: space.xs },
});
