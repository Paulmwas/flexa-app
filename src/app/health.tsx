import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { strings } from '@/content/strings.en';
import { saveHealthStatus } from '@/db/repo';
import type { HealthStatus } from '@/engine/types';
import { HealthCheckForm, healthResultText } from '@/features/health/HealthCheckForm';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

/** The health check on its own, opened from Today or Settings. */
export default function HealthScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { refresh } = useAppData();
  const [result, setResult] = useState<HealthStatus | null>(null);

  const done = (status: HealthStatus) => {
    if (status === 'unanswered') return router.back();
    saveHealthStatus(status);
    refresh();
    setResult(status);
  };

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <ScrollView contentContainerStyle={styles.content}>
        <AppText variant="title">{strings.health.title}</AppText>
        <AppText muted>{strings.health.why}</AppText>
        {result ? (
          <View style={{ gap: space.md }}>
            <Card>
              <AppText>{healthResultText(result)}</AppText>
            </Card>
            <Button label={strings.common.done} onPress={() => router.back()} />
          </View>
        ) : (
          <HealthCheckForm onDone={done} />
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
});
