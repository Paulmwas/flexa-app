import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { strings } from '@/content/strings.en';
import type { HealthStatus } from '@/engine/types';
import { AppText, Button, Card, Chip } from '@/ui/components';
import { space } from '@/ui/tokens';

import { healthStatusFrom, type PregnancyAnswer } from './healthStatus';

type Props = {
  /** Called with the result, or 'unanswered' when the user taps "Answer later". */
  onDone: (status: HealthStatus) => void;
};

/**
 * Flexa's own short health screen, on the PAR-Q+ topics, with a pointer to the official form
 * (docs/DECISIONS.md D16). "Answer later" is the same size as Continue.
 */
export function HealthCheckForm({ onDone }: Props) {
  const h = strings.health;
  const [answers, setAnswers] = useState<(boolean | null)[]>(h.questions.map(() => null));
  const [pregnancy, setPregnancy] = useState<PregnancyAnswer | null>(null);
  const result = healthStatusFrom(answers, pregnancy);

  const set = (i: number, v: boolean) => setAnswers((a) => a.map((x, j) => (j === i ? v : x)));

  return (
    <View style={{ gap: space.md }}>
      <AppText muted>{h.intro}</AppText>
      {h.questions.map((q, i) => (
        <Card key={q}>
          <AppText>{q}</AppText>
          <View style={styles.row}>
            <Chip label={h.no} selected={answers[i] === false} onPress={() => set(i, false)} testID={`hq-${i}-no`} />
            <Chip label={h.yes} selected={answers[i] === true} onPress={() => set(i, true)} testID={`hq-${i}-yes`} />
          </View>
        </Card>
      ))}
      <Card>
        <AppText>{h.pregnancyQuestion}</AppText>
        <View style={styles.row}>
          {(['no', 'pregnant', 'postnatal'] as const).map((p) => (
            <Chip key={p} label={h.pregnancyOptions[p]} selected={pregnancy === p} onPress={() => setPregnancy(p)} />
          ))}
        </View>
      </Card>
      <AppText variant="caption" muted>
        {h.officialForm}
      </AppText>
      <View style={styles.buttons}>
        <View style={{ flex: 1 }}>
          <Button label={h.answerLater} variant="secondary" onPress={() => onDone('unanswered')} />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            label={strings.common.continue}
            disabled={result === null}
            onPress={() => result && onDone(result)}
            testID="health-continue"
          />
        </View>
      </View>
    </View>
  );
}

export function healthResultText(status: HealthStatus): string {
  const h = strings.health;
  switch (status) {
    case 'clear':
      return h.resultClear;
    case 'see_clinician':
      return h.resultYes;
    case 'pregnant':
      return h.resultPregnant;
    case 'postnatal':
      return h.resultPostnatal;
    default:
      return strings.today.healthCard;
  }
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.sm },
});
