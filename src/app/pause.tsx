import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { strings } from '@/content/strings.en';
import { SupportCard } from '@/features/support/SupportCard';
import { setExtra } from '@/services/preferences';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Chip, Screen } from '@/ui/components';
import { space } from '@/ui/tokens';

const p = strings.pause;

/**
 * The Pause card (research/B-habits-food.md rules 24–27): breathe, name the feeling,
 * pick a small next step. Nothing is stored unless the user asks to keep the support card.
 * No link to exercise or "making up" for food, ever.
 */
export default function PauseScreen() {
  const router = useRouter();
  const data = useAppData();
  const [feeling, setFeeling] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const [food, setFood] = useState<null | 'comfort' | 'struggling'>(null);
  const [kept, setKept] = useState(data.extras.supportVisible);

  const keep = () => {
    setExtra('supportVisible', true);
    setKept(true);
    data.refresh();
  };

  return (
    <Screen>
      <Button label={p.close} variant="quiet" onPress={() => router.back()} />
      <AppText variant="display">{p.title}</AppText>

      <Card>
        <AppText variant="headline">{p.breatheTitle}</AppText>
        <AppText muted>{p.breatheBody}</AppText>
      </Card>

      <Card>
        <AppText variant="headline">{p.nameTitle}</AppText>
        <AppText muted>{p.nameBody}</AppText>
        <View style={styles.wrap}>
          {p.feelings.map((f) => (
            <Chip key={f} label={f} selected={feeling === f} onPress={() => setFeeling(feeling === f ? null : f)} />
          ))}
        </View>
      </Card>

      <Card>
        <AppText variant="headline">{p.nextTitle}</AppText>
        <View style={{ gap: space.xs }}>
          {p.nextSteps.map((n) => (
            <Chip key={n} label={n} selected={step === n} onPress={() => setStep(step === n ? null : n)} />
          ))}
        </View>
        {step ? <AppText>{p.nextDone}</AppText> : null}
      </Card>

      <Card>
        <AppText variant="headline">{p.foodTitle}</AppText>
        <Chip label={p.comfortEating} selected={food === 'comfort'} onPress={() => setFood(food === 'comfort' ? null : 'comfort')} />
        {food === 'comfort' ? <AppText>{p.comfortBody}</AppText> : null}
        <Chip
          label={p.struggling}
          selected={food === 'struggling'}
          onPress={() => setFood(food === 'struggling' ? null : 'struggling')}
          testID="pause-struggling"
        />
      </Card>

      {food === 'struggling' ? (
        <SupportCard>
          {kept ? (
            <AppText variant="caption" muted>
              {strings.support.kept}
            </AppText>
          ) : (
            <Button label={strings.support.keep} variant="secondary" onPress={keep} />
          )}
        </SupportCard>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
