import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { catalogue } from '@/content/catalogue';
import { strings } from '@/content/strings.en';
import { completeOnboarding, DEFAULT_ANSWERS, loadEngineData, type OnboardingAnswers } from '@/db/repo';
import { buildSession } from '@/engine';
import { HealthCheckForm, healthResultText } from '@/features/health/HealthCheckForm';
import { useStartSession } from '@/features/session/useStartSession';
import { localToday } from '@/services/clock';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Chip, OptionCard, Segments } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const o = strings.onboarding;
const QUESTION_STEPS = 7; // goal, when, length, kit, start, health, if-then

type Goal = OnboardingAnswers['goals'][number];
type Kit = OnboardingAnswers['equipment'][number];

export default function Onboarding() {
  const { colors } = useTheme();
  const router = useRouter();
  const { refresh } = useAppData();
  const startSession = useStartSession();
  const [step, setStep] = useState(0);
  const [a, setA] = useState<OnboardingAnswers>(DEFAULT_ANSWERS);
  const update = (patch: Partial<OnboardingAnswers>) => setA((x) => ({ ...x, ...patch }));
  const next = () => setStep((s) => s + 1);
  const back = () => setStep((s) => Math.max(0, s - 1));

  const finish = () => {
    completeOnboarding(a);
    refresh();
    router.replace('/');
  };

  /** "Just try 7 minutes": a gentle session right away; setup can happen later. */
  const justTry = () => {
    completeOnboarding({ ...DEFAULT_ANSWERS, healthStatus: 'unanswered' }, false);
    refresh();
    const d = loadEngineData();
    const r = buildSession({
      today: localToday(),
      ...d,
      catalogue,
      flags: { sore: false, sleptBadly: false, unwell: false },
      requestSeven: true,
    });
    if (r.status === 'ready') startSession(r.session);
  };

  const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  let body: React.ReactNode = null;
  let canNext = true;

  switch (step) {
    case 0:
      return (
        <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
          <View style={styles.welcome}>
            <AppText variant="display" style={{ fontSize: 48, lineHeight: 50 }}>
              {o.welcomeTitle}
            </AppText>
            <AppText muted variant="headline">
              {o.welcomeBody}
            </AppText>
            <View style={{ flex: 1 }} />
            <Button label={o.setUp} size="start" onPress={next} testID="onboarding-setup" />
            <Button label={o.justTry} icon="shortSession" variant="quiet" onPress={justTry} testID="onboarding-just-try" />
          </View>
        </SafeAreaView>
      );

    case 1:
      canNext = a.goals.length > 0;
      body = (
        <>
          <Header title={o.goalTitle} why={o.goalWhy} />
          {(['core', 'posture', 'balanced', 'fitness'] as Goal[]).map((g) => (
            <OptionCard
              key={g}
              role="checkbox"
              label={o.goals[g]}
              detail={g === 'core' ? o.goalAbsNote : undefined}
              selected={a.goals.includes(g)}
              onPress={() => update({ goals: toggle(a.goals, g) })}
            />
          ))}
        </>
      );
      break;

    case 2:
      canNext = a.daysOfWeek.length > 0;
      body = (
        <>
          <Header title={o.whenTitle} why={o.whenWhy} />
          <AppText variant="label" muted>
            {o.timeLabel}
          </AppText>
          <View style={styles.wrap}>
            {Object.entries(o.times).map(([value, label]) => (
              <Chip key={value} label={label} selected={a.trainTime === value} onPress={() => update({ trainTime: value })} />
            ))}
          </View>
          <AppText variant="label" muted>
            {o.daysLabel} · {o.daysCount(a.daysOfWeek.length)}
          </AppText>
          <View style={styles.wrap}>
            {o.weekdaysShort.map((label, i) => (
              <Chip
                key={label}
                label={label}
                selected={a.daysOfWeek.includes(i + 1)}
                onPress={() => update({ daysOfWeek: toggle(a.daysOfWeek, i + 1).sort((x, y) => x - y) })}
              />
            ))}
          </View>
        </>
      );
      break;

    case 3:
      body = (
        <>
          <Header title={o.lengthTitle} why={o.lengthWhy} />
          {([7, 15, 25, 40] as const).map((m) => (
            <OptionCard
              key={m}
              label={`${m} ${strings.common.min}`}
              detail={o.lengths[m].split(' · ')[1]}
              selected={a.sessionMinutes === m}
              onPress={() => update({ sessionMinutes: m })}
            />
          ))}
        </>
      );
      break;

    case 4:
      body = (
        <>
          <Header title={o.kitTitle} why={o.kitWhy} />
          <AppText muted>{o.kitNone}</AppText>
          {(['band', 'backpack', 'table', 'door'] as Kit[]).map((k) => (
            <OptionCard
              key={k}
              role="checkbox"
              label={o.kit[k]}
              detail={k === 'table' ? o.tableCheck : k === 'door' ? o.doorCheck : undefined}
              selected={a.equipment.includes(k)}
              onPress={() => update({ equipment: toggle(a.equipment, k) })}
            />
          ))}
          <AppText variant="headline">{o.spaceTitle}</AppText>
          <View style={styles.wrap}>
            <Chip label={o.smallSpace} selected={a.smallSpace} onPress={() => update({ smallSpace: !a.smallSpace })} />
            <Chip label={o.noJumping} selected={a.noJumping} onPress={() => update({ noJumping: !a.noJumping })} />
          </View>
        </>
      );
      break;

    case 5:
      body = (
        <>
          <Header title={o.startTitle} why={o.startWhy} />
          {(['new', 'returning', 'sometimes', 'most_weeks'] as const).map((s) => (
            <OptionCard key={s} label={o.starts[s]} selected={a.startingPoint === s} onPress={() => update({ startingPoint: s })} />
          ))}
        </>
      );
      break;

    case 6:
      return (
        <Frame step={step} onBack={back}>
          <Header title={strings.health.title} why={strings.health.why} />
          <HealthCheckForm
            onDone={(healthStatus) => {
              update({ healthStatus });
              next();
            }}
          />
        </Frame>
      );

    case 7:
      body = (
        <>
          <Header title={o.ifThenTitle} why={o.ifThenWhy} />
          <AppText variant="headline">
            {o.ifThenPrefix} {a.ifThenCue ?? '…'}, {o.ifThenSuffix}
          </AppText>
          <View style={styles.wrap}>
            {o.cues.map((c) => (
              <Chip key={c} label={c} selected={a.ifThenCue === c} onPress={() => update({ ifThenCue: a.ifThenCue === c ? null : c })} />
            ))}
          </View>
          <Card>
            <AppText muted>{o.ifThenBackup}</AppText>
          </Card>
        </>
      );
      break;

    default:
      return (
        <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
          <View style={styles.welcome}>
            <AppText variant="display">{o.readyTitle}</AppText>
            <AppText variant="headline" color={colors.primary}>
              {o.readyWeek}
            </AppText>
            <AppText muted>{o.readyBody}</AppText>
            <Card>
              <AppText>{healthResultText(a.healthStatus)}</AppText>
            </Card>
            <View style={{ flex: 1 }} />
            <Button label={o.goToToday} size="start" onPress={finish} testID="onboarding-finish" />
          </View>
        </SafeAreaView>
      );
  }

  return (
    <Frame step={step} onBack={back}>
      {body}
      <View style={styles.buttons}>
        <View style={{ flex: 1 }}>
          <Button label={strings.common.skip} variant="secondary" onPress={next} />
        </View>
        <View style={{ flex: 1 }}>
          <Button label={strings.common.next} disabled={!canNext} onPress={next} testID="onboarding-next" />
        </View>
      </View>
    </Frame>
  );
}

function Header({ title, why }: { title: string; why: string }) {
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="title">{title}</AppText>
      <AppText muted>{why}</AppText>
    </View>
  );
}

function Frame({ step, onBack, children }: { step: number; onBack: () => void; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.bg }]}>
      <View style={styles.top}>
        <Button label={strings.common.back} variant="quiet" onPress={onBack} />
        <View style={{ flex: 1, gap: 4 }}>
          <Segments total={QUESTION_STEPS} current={step - 1} />
          <AppText variant="caption" muted>
            {o.stepOf(step, QUESTION_STEPS)}
          </AppText>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  welcome: { flex: 1, padding: space.lg, gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md },
  content: { padding: space.md, gap: space.md, paddingBottom: space.xxl },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  buttons: { flexDirection: 'row', gap: space.sm, marginTop: space.sm },
});
