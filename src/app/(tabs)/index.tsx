import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { coach } from '@/content/coach';
import { greetingFor } from '@/content/greeting';
import { messageText, strings } from '@/content/strings.en';
import { addDays, alreadyTrainedToday, isoWeekday, mondayOf, nextTrainingDate, weeklyProgress } from '@/engine';
import { exerciseName, sessionTitle, useTodaySession } from '@/features/session/useTodaySession';
import { useStartSession } from '@/features/session/useStartSession';
import { whyReasons } from '@/features/session/why';
import { setChosenRechargeWeek } from '@/services/preferences';
import { useAppData } from '@/state/AppData';
import { AppText, Button, Card, Chip, Screen, Sheet, WeekDots } from '@/ui/components';
import { useTheme } from '@/ui/theme';
import { space } from '@/ui/tokens';

const t = strings.today;

export default function TodayScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const data = useAppData();
  const startSession = useStartSession();
  const [notTodayOpen, setNotTodayOpen] = useState(false);
  const [restingToday, setRestingToday] = useState(false);
  const [whyOpen, setWhyOpen] = useState(false);
  const [rechargeDismissed, setRechargeDismissed] = useState(false);
  const { today, build, buildSeven, coachOpts } = useTodaySession();
  const lines = coach(coachOpts);

  const seven = () => {
    const r = buildSeven();
    if (r.status === 'ready') startSession(r.session);
  };

  if (!data.onboarded) return <Redirect href="/onboarding" />;

  const week = weeklyProgress(data.history, data.settings, today);
  const monday = mondayOf(today);
  const doneDates = new Set(data.history.sessions.filter((s) => s.completed).map((s) => s.date));
  const doneDays = Array.from({ length: 7 }, (_, i) => doneDates.has(addDays(monday, i)));
  const isTrainingDay = data.settings.daysOfWeek.includes(isoWeekday(today));
  const doneToday = alreadyTrainedToday(data.history, today);
  const next = nextTrainingDate(data.settings, today);
  const nextLabel = next
    ? `${data.settings.sessionMinutes} ${strings.common.min} · ${strings.onboarding.weekdaysShort[isoWeekday(next) - 1]}`
    : null;

  const flagChips = (
    <View style={{ gap: space.xs }}>
      <AppText variant="label" muted>
        {t.chipsLabel}
      </AppText>
      <View style={styles.wrap}>
        {(['sore', 'sleptBadly', 'unwell'] as const).map((k) => (
          <Chip key={k} label={t.chips[k]} selected={data.flags[k]} onPress={() => data.setFlags({ ...data.flags, [k]: !data.flags[k] })} />
        ))}
      </View>
    </View>
  );

  let main: React.ReactNode;
  if (build.status === 'blocked' && build.reason === 'cardiac_today') {
    main = (
      <Card>
        <AppText variant="headline">{t.stoppedTitle}</AppText>
        <AppText muted>{t.stoppedBody}</AppText>
      </Card>
    );
  } else if (doneToday || build.status === 'blocked') {
    main = (
      <Card>
        <AppText variant="headline" color={colors.success}>
          {t.doneTitle}
        </AppText>
        <AppText muted>{t.doneBody}</AppText>
        {nextLabel ? <AppText>{t.tomorrow(nextLabel)}</AppText> : null}
        <Button label={t.doAnother} icon="shortSession" variant="quiet" onPress={seven} />
      </Card>
    );
  } else if (restingToday || (!isTrainingDay && build.session.kind !== 'mobility')) {
    main = (
      <Card>
        <AppText variant="headline">{t.restDayTitle}</AppText>
        <AppText muted>{restingToday ? t.notTodayBody : t.restDayBody}</AppText>
        {!restingToday && build.status === 'ready' && build.session.offers.includes('extra_session') ? (
          <AppText>{t.offers.extra}</AppText>
        ) : null}
        <Button label={t.restDayOption} icon="shortSession" variant="secondary" onPress={seven} />
        {!restingToday ? (
          <Button label={t.start} icon="start" variant="quiet" onPress={() => startSession(build.session)} />
        ) : null}
      </Card>
    );
  } else {
    const s = build.session;
    main = (
      <Card>
        {s.kind === 'gentle' || s.kind === 'mobility' ? (
          <AppText variant="label" color={colors.warning}>
            {t.gentleBadge}
          </AppText>
        ) : null}
        <AppText variant="headline">{sessionTitle(s)}</AppText>
        <AppText variant="label" muted>
          {s.items
            .filter((i) => i.block === 'main' || s.kind === 'mobility')
            .slice(0, 4)
            .map((i) => exerciseName(i.exerciseId))
            .join(' · ')}
        </AppText>
        <View style={styles.wrap}>
          <View style={{ flex: 1 }}>
            <Button label={t.preview} variant="quiet" onPress={() => router.push('/preview')} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={t.why} variant="quiet" onPress={() => setWhyOpen(true)} testID="today-why" />
          </View>
        </View>
        <Button label={t.start} icon="start" size="start" onPress={() => startSession(s)} testID="today-start" />
        {s.kind !== 'mobility' ? (
          <Button label={t.shortOnTime} icon="shortSession" variant="quiet" onPress={seven} testID="today-seven" />
        ) : null}
        <Button label={t.notToday} variant="quiet" onPress={() => setNotTodayOpen(true)} />
      </Card>
    );
  }

  const messages = build.status === 'ready' ? build.session.messages : build.messages;
  const offers = build.status === 'ready' && !doneToday ? build.session.offers : [];
  const easierChosen = data.easierOn === today;
  const showRest = restingToday || (build.status === 'ready' && !isTrainingDay && build.session.kind !== 'mobility');

  const offerCards = showRest ? null : (
    <>
      {offers.includes('easier') ? (
        <Card style={{ backgroundColor: colors.surfaceRaised }}>
          <AppText>{t.offers.sleptBadly}</AppText>
          <View style={styles.wrap}>
            <View style={{ flex: 1 }}>
              <Button label={t.offers.shorter} icon="shortSession" variant="secondary" onPress={seven} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t.offers.easier} icon="easier" variant="secondary" onPress={() => data.setEasierOn(today)} testID="offer-easier" />
            </View>
          </View>
        </Card>
      ) : null}
      {easierChosen && !doneToday ? (
        <Card style={{ backgroundColor: colors.surfaceRaised }}>
          <AppText>{t.offers.easierOn}</AppText>
          <Button label={t.offers.undoEasier} variant="quiet" onPress={() => data.setEasierOn(null)} />
        </Card>
      ) : null}
      {offers.includes('recharge_week') && !rechargeDismissed ? (
        <Card style={{ backgroundColor: colors.surfaceRaised }}>
          <AppText variant="headline">{t.offers.rechargeTitle}</AppText>
          <AppText muted>{t.offers.rechargeBody}</AppText>
          <View style={styles.wrap}>
            <View style={{ flex: 1 }}>
              <Button label={t.offers.rechargeNo} variant="secondary" onPress={() => setRechargeDismissed(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t.offers.rechargeYes}
                variant="secondary"
                onPress={() => {
                  setChosenRechargeWeek(mondayOf(today));
                  data.refresh();
                }}
                testID="offer-recharge"
              />
            </View>
          </View>
        </Card>
      ) : null}
    </>
  );

  return (
    <Screen>
      <AppText variant="display">{greetingFor(new Date().getHours())}</AppText>
      <WeekDots doneDays={doneDays} todayIndex={isoWeekday(today) - 1} done={week.done} goal={week.goal} />
      {messages
        .filter((m) => m !== 'finish_health_check' && m !== 'stop_today')
        .map((m) => (
          <Card key={m} style={{ backgroundColor: colors.surfaceRaised }}>
            <AppText>{m === 'welcome_back' ? lines.welcomeBack : messageText[m]}</AppText>
            {m === 'health_changed_question' || m === 'health_check_due' ? (
              <Button label={strings.settings.healthUpdate} icon="health" variant="secondary" onPress={() => router.push('/health')} />
            ) : null}
          </Card>
        ))}
      {offerCards}
      {main}
      {!doneToday ? flagChips : null}
      {data.extras.pauseCard ? (
        <Button label={t.pauseCard} icon="pause" variant="quiet" onPress={() => router.push('/pause')} testID="today-pause" />
      ) : null}
      {data.profile.healthStatus === 'unanswered' ? (
        <Card>
          <AppText>{t.healthCard}</AppText>
          <Button label={t.healthCardButton} icon="health" variant="secondary" onPress={() => router.push('/health')} />
        </Card>
      ) : null}

      <Sheet visible={notTodayOpen} title={t.notTodayTitle} onClose={() => setNotTodayOpen(false)}>
        <AppText muted>{t.notTodayBody}</AppText>
        <AppText>{lines.badDay}</AppText>
        <Button
          label={t.notTodayOptions.seven}
          icon="shortSession"
          variant="secondary"
          onPress={() => {
            setNotTodayOpen(false);
            seven();
          }}
        />
        <Button
          label={t.notTodayOptions.rest}
          variant="secondary"
          onPress={() => {
            setNotTodayOpen(false);
            setRestingToday(true);
          }}
        />
      </Sheet>

      <Sheet visible={whyOpen} title={strings.why.title} onClose={() => setWhyOpen(false)}>
        {build.status === 'ready'
          ? whyReasons(build.session).map((r) => (
              <AppText key={r} muted>
                {'\u2022 '}
                {r}
              </AppText>
            ))
          : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
});
