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
import { AppText, Button, Chip, Notice, Screen, Sheet, WeekDots } from '@/ui/components';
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
    ? `${strings.onboarding.weekdaysShort[isoWeekday(next) - 1]}, ${data.settings.sessionMinutes} ${strings.common.min}`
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
      <View style={styles.block}>
        <AppText variant="title">{t.stoppedTitle}</AppText>
        <AppText muted>{t.stoppedBody}</AppText>
      </View>
    );
  } else if (doneToday || build.status === 'blocked') {
    main = (
      <View style={styles.block}>
        <AppText variant="title" color={colors.success}>
          {t.doneTitle}
        </AppText>
        <AppText muted>{t.doneBody}</AppText>
        {nextLabel ? <AppText>{t.tomorrow(nextLabel)}</AppText> : null}
        <View style={styles.left}>
          <Button label={t.doAnother} icon="shortSession" variant="quiet" onPress={seven} />
        </View>
      </View>
    );
  } else if (restingToday || (!isTrainingDay && build.session.kind !== 'mobility')) {
    main = (
      <View style={styles.block}>
        <AppText variant="title">{t.restDayTitle}</AppText>
        <AppText muted>{restingToday ? t.notTodayBody : t.restDayBody}</AppText>
        {!restingToday && build.status === 'ready' && build.session.offers.includes('extra_session') ? (
          <AppText>{t.offers.extra}</AppText>
        ) : null}
        <Button label={t.restDayOption} icon="shortSession" variant="secondary" onPress={seven} />
        {!restingToday ? (
          <Button label={t.start} icon="start" variant="quiet" onPress={() => startSession(build.session)} />
        ) : null}
      </View>
    );
  } else {
    const s = build.session;
    const names = s.items.filter((i) => i.block === 'main' || s.kind === 'mobility').map((i) => exerciseName(i.exerciseId));
    main = (
      <View style={styles.block}>
        {s.kind === 'gentle' || s.kind === 'mobility' ? (
          <AppText variant="label" color={colors.warning}>
            {t.gentleBadge}
          </AppText>
        ) : null}
        <AppText variant="display">{sessionTitle(s)}</AppText>
        {/* The order really is the order you'll do them in, so the numbers carry meaning. */}
        <View style={styles.list} accessibilityRole="list">
          {names.map((name, n) => (
            <View key={`${name}-${n}`} style={styles.listRow}>
              <AppText variant="label" muted style={styles.listNo}>
                {n + 1}
              </AppText>
              <AppText style={{ flex: 1 }}>{name}</AppText>
            </View>
          ))}
        </View>
        <View style={styles.links}>
          <Button label={t.preview} variant="quiet" onPress={() => router.push('/preview')} />
          <Button label={t.why} variant="quiet" onPress={() => setWhyOpen(true)} testID="today-why" />
        </View>
        <Button label={t.start} icon="start" size="start" onPress={() => startSession(s)} testID="today-start" />
        <View style={styles.pair}>
          {s.kind !== 'mobility' ? (
            <View style={styles.cell}>
              <Button label={t.shortOnTime} icon="shortSession" variant="quiet" onPress={seven} testID="today-seven" />
            </View>
          ) : null}
          <View style={styles.cell}>
            <Button label={t.notToday} variant="quiet" onPress={() => setNotTodayOpen(true)} />
          </View>
        </View>
      </View>
    );
  }

  const messages = build.status === 'ready' ? build.session.messages : build.messages;
  const offers = build.status === 'ready' && !doneToday ? build.session.offers : [];
  const easierChosen = data.easierOn === today;
  const showRest = restingToday || (build.status === 'ready' && !isTrainingDay && build.session.kind !== 'mobility');

  const offerCards = showRest ? null : (
    <>
      {offers.includes('easier') ? (
        <Notice>
          <AppText>{t.offers.sleptBadly}</AppText>
          <View style={styles.wrap}>
            <View style={{ flex: 1 }}>
              <Button label={t.offers.shorter} icon="shortSession" variant="secondary" onPress={seven} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t.offers.easier} icon="easier" variant="secondary" onPress={() => data.setEasierOn(today)} testID="offer-easier" />
            </View>
          </View>
        </Notice>
      ) : null}
      {easierChosen && !doneToday ? (
        <Notice>
          <AppText>{t.offers.easierOn}</AppText>
          <Button label={t.offers.undoEasier} variant="quiet" onPress={() => data.setEasierOn(null)} />
        </Notice>
      ) : null}
      {offers.includes('recharge_week') && !rechargeDismissed ? (
        <Notice>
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
        </Notice>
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
          <Notice key={m}>
            <AppText>{m === 'welcome_back' ? lines.welcomeBack : messageText[m]}</AppText>
            {m === 'health_changed_question' || m === 'health_check_due' ? (
              <Button label={strings.settings.healthUpdate} icon="health" variant="secondary" onPress={() => router.push('/health')} />
            ) : null}
          </Notice>
        ))}
      {offerCards}
      {main}
      {!doneToday ? flagChips : null}
      {data.extras.pauseCard ? (
        <Button label={t.pauseCard} icon="pause" variant="quiet" onPress={() => router.push('/pause')} testID="today-pause" />
      ) : null}
      {data.profile.healthStatus === 'unanswered' ? (
        <Notice>
          <AppText>{t.healthCard}</AppText>
          <Button label={t.healthCardButton} icon="health" variant="secondary" onPress={() => router.push('/health')} />
        </Notice>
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
  block: { gap: space.md },
  left: { alignItems: 'flex-start' },
  list: { gap: space.xs },
  listRow: { flexDirection: 'row', alignItems: 'baseline', gap: space.sm },
  listNo: { width: 20, fontVariant: ['tabular-nums'] },
  links: { flexDirection: 'row', gap: space.md, marginLeft: -space.lg },
  pair: { flexDirection: 'row', gap: space.xs },
  cell: { flex: 1 },
});
