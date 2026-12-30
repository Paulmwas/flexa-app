import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { catalogue } from '@/content/catalogue';
import { coach } from '@/content/coach';
import { proteinExamples, tipFor } from '@/content/foodTips';
import { strings } from '@/content/strings.en';
import { addFeedback, getSettingsRow, loadHistory, previousSets, saveSettings, saveTrainingState } from '@/db/repo';
import {
  adaptAfterSession,
  isoWeekday,
  nextTrainingDate,
  pickExercise,
  selectionContextFor,
  weeklyProgress,
  type Feeling,
  type PainKind,
  type Slot,
} from '@/engine';
import { reminderTimeFor } from '@/features/reminders/planReminders';
import { itemResults, pickWin, type Win } from '@/features/session/results';
import { exerciseName } from '@/features/session/useTodaySession';
import { localToday } from '@/services/clock';
import {
  getFoodTipShownOn,
  markReminderOffered,
  setFoodTipShownOn,
  wasReminderOffered,
} from '@/services/preferences';
import { requestPermission } from '@/services/reminders';
import { backupNow } from '@/features/sync/useBackup';
import { useAppData, type FinishedSession } from '@/state/AppData';
import { AppText, Button, Card, Chip, Screen } from '@/ui/components';
import { Icon } from '@/ui/Icon';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const f = strings.finish;

export default function FinishRoute() {
  const { lastFinished } = useAppData();
  if (!lastFinished) return <Redirect href="/" />;
  return <Finish done={lastFinished} />;
}

function winText(w: Win): string {
  switch (w.kind) {
    case 'first':
      return f.winFirst;
    case 'reps':
      return f.winReps(exerciseName(w.exerciseId), w.delta);
    case 'hold':
      return f.winHold(exerciseName(w.exerciseId), w.delta);
    case 'level':
      return f.winLevel(exerciseName(w.exerciseId));
    case 'week':
      return f.winWeek(w.done, w.goal);
    default:
      return f.winShowedUp;
  }
}

function Finish({ done }: { done: FinishedSession }) {
  const { colors } = useTheme();
  const router = useRouter();
  const data = useAppData();
  const [win, setWin] = useState<Win | null>(null);
  const [painOpen, setPainOpen] = useState(false);
  // Ask about reminders once, after a finished session, never on first launch (D-ux §5).
  const [offer, setOffer] = useState(() => done.completed && !data.reminders.enabled && !wasReminderOffered());
  const defaultTime = reminderTimeFor(getSettingsRow()?.trainTime ?? '06:00');
  const [remindAt, setRemindAt] = useState(defaultTime);
  const [denied, setDenied] = useState(false);
  const today = localToday();
  // At most one food tip a day, after a finished session, only if turned on (B rules 19–22).
  const [tip] = useState(() =>
    data.extras.foodTips && done.completed && getFoodTipShownOn() !== today
      ? tipFor(today, data.extras.limitProtein)
      : null,
  );
  const [learnMore, setLearnMore] = useState(false);
  const lines = coach({ style: data.coachStyle, address: data.extras.coachAddress });
  const exerciseCount = new Set(done.logs.map((l) => l.exerciseId)).size;

  const rate = (feeling: Feeling) => {
    addFeedback({ sessionId: done.id, feeling });

    // Progression (A22–A25) uses the reps and seconds actually done.
    const ctx = selectionContextFor({
      today,
      profile: data.profile,
      settings: data.settings,
      catalogue,
      state: data.state,
      history: data.history,
      flags: data.flags,
    });
    const before = data.state;
    let newLevelIds: string[] = [];
    if (done.completed && done.session.kind !== 'mobility') {
      const { state } = adaptAfterSession(before, itemResults(done.logs, feeling, catalogue), ctx);
      saveTrainingState(state);
      newLevelIds = (Object.keys(state.slots) as Slot[])
        .filter((s) => state.slots[s].level > (before.slots[s]?.level ?? 0))
        .map((s) => pickExercise(s, state.slots[s].level, ctx)?.id)
        .filter((id): id is string => !!id);
    }

    const history = loadHistory();
    const completedCount = history.sessions.filter((s) => s.completed).length;
    const week = weeklyProgress(history, data.settings, today);
    const weekBefore = weeklyProgress(data.history, data.settings, today);

    const ids = [...new Set(done.logs.map((l) => l.exerciseId))];
    setWin(
      pickWin({
        isFirstSession: done.completed && completedCount === 1,
        comparisons: ids.map((id) => {
          const ex = catalogue.exercises.find((e) => e.id === id);
          const isHold = !!ex?.isHold;
          const now = done.logs.filter((l) => l.exerciseId === id).map((l) => (isHold ? l.seconds ?? 0 : l.reps ?? 0));
          const prev = previousSets(id, done.id).map((l) => (isHold ? l.seconds ?? 0 : l.reps ?? 0));
          return { exerciseId: id, isHold, now, before: prev };
        }),
        newLevelExerciseIds: newLevelIds,
        week: { done: week.done, goal: week.goal, reachedNow: week.done >= week.goal && weekBefore.done < week.goal },
      }),
    );
  };

  const reportPain = (kind: PainKind) => {
    addFeedback({ sessionId: done.id, pain: kind });
    setPainOpen(false);
  };

  const answerOffer = async (turnOn: boolean) => {
    markReminderOffered();
    if (turnOn) {
      const ok = await requestPermission().catch(() => false);
      if (!ok) {
        setDenied(true);
        return;
      }
      saveSettings({ remindersOn: true, reminderTime: remindAt });
    }
    setOffer(false);
  };

  const close = () => {
    if (tip) setFoodTipShownOn(today);
    data.setLastFinished(null);
    data.refresh();
    backupNow().catch(() => {});
    router.replace('/');
  };

  const next = nextTrainingDate(data.settings, today);

  return (
    <Screen>
      <View style={styles.hero}>
        <Icon name="done" size={72} color={colors.success} />
        <AppText variant="display" style={{ textAlign: 'center' }}>
          {done.completed ? lines.finish : f.title}
        </AppText>
        <AppText muted>{f.summary(done.minutes, exerciseCount)}</AppText>
      </View>

      {!win ? (
        <Card>
          <AppText variant="headline">{f.feelingTitle}</AppText>
          <View style={styles.grid}>
            {(['easy', 'good', 'hard', 'very_hard'] as Feeling[]).map((k) => (
              <View key={k} style={styles.cell}>
                <Button label={f.feelings[k]} variant="secondary" onPress={() => rate(k)} testID={`feeling-${k}`} />
              </View>
            ))}
          </View>
          {!painOpen ? (
            <Button label={f.somethingHurt} variant="quiet" onPress={() => setPainOpen(true)} />
          ) : (
            <View style={{ gap: space.xs }}>
              <Button label={strings.pain.sharp} variant="secondary" onPress={() => reportPain('sharp')} />
              <Button label={strings.pain.cardiac} variant="danger" onPress={() => reportPain('cardiac')} />
              <Button label={strings.pain.sore} variant="secondary" onPress={() => reportPain('sore')} />
            </View>
          )}
        </Card>
      ) : (
        <>
          <Card>
            <AppText variant="headline">{winText(win)}</AppText>
          </Card>
          {next ? (
            <AppText muted>
              {f.next(
                `${data.settings.sessionMinutes} ${strings.common.min}`,
                strings.onboarding.weekdaysShort[isoWeekday(next) - 1],
              )}
            </AppText>
          ) : null}
          {offer ? (
            <Card>
              <AppText variant="headline">{strings.reminders.offerTitle}</AppText>
              <AppText muted>{strings.reminders.offerBody}</AppText>
              <View style={[styles.sample, { borderColor: colors.border }]}>
                <Icon name="reminderOn" size={18} color={colors.primary} />
                <AppText variant="label" style={{ flex: 1 }}>
                  {strings.reminders.sample(data.settings.sessionMinutes)}
                </AppText>
              </View>
              <AppText variant="label" muted>
                {strings.reminders.timeLabel}
              </AppText>
              <View style={styles.grid}>
                {[...new Set([defaultTime, '05:30', '06:00', '07:00', '18:00'])].map((t) => (
                  <Chip key={t} label={t} selected={remindAt === t} onPress={() => setRemindAt(t)} />
                ))}
              </View>
              {denied ? <AppText muted>{strings.reminders.deniedNote}</AppText> : null}
              <View style={styles.grid}>
                <View style={styles.cell}>
                  <Button label={strings.reminders.notNow} variant="secondary" onPress={() => answerOffer(false)} />
                </View>
                {!denied ? (
                  <View style={styles.cell}>
                    <Button label={strings.reminders.turnOn} icon="reminderOn" onPress={() => answerOffer(true)} />
                  </View>
                ) : null}
              </View>
            </Card>
          ) : null}
          {tip ? (
            <Card>
              <AppText variant="label" muted>
                {strings.food.tipTitle}
              </AppText>
              <AppText>{tip.text}</AppText>
              {data.extras.limitProtein ? (
                <AppText variant="caption" muted>
                  {strings.food.limitProteinNote}
                </AppText>
              ) : (
                <>
                  <Button
                    label={learnMore ? strings.food.learnLess : strings.food.learnMore}
                    variant="quiet"
                    onPress={() => setLearnMore(!learnMore)}
                  />
                  {learnMore ? (
                    <View style={{ gap: space.xs }}>
                      <AppText variant="caption" muted>
                        {strings.food.learnIntro}
                      </AppText>
                      {proteinExamples.map((e) => (
                        <AppText key={e.food} variant="caption">
                          {strings.food.grams(e.food, e.grams)}
                        </AppText>
                      ))}
                      <AppText variant="caption" muted>
                        {strings.food.source}
                      </AppText>
                    </View>
                  ) : null}
                </>
              )}
            </Card>
          ) : null}
          <Button label={f.backToToday} size="start" onPress={close} testID="finish-done" />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: space.sm, paddingVertical: space.lg },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  cell: { flexBasis: '47%', flexGrow: 1 },
  sample: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderRadius: 12, padding: space.sm },
});
