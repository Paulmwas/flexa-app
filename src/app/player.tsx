import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Redirect, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { catalogue } from '@/content/catalogue';
import { coach } from '@/content/coach';
import { strings } from '@/content/strings.en';
import { addFeedback, finishSessionRow, logSet, saveSettings, saveTrainingState } from '@/db/repo';
import {
  easierAlternatives,
  respondToPain,
  selectionContextFor,
  type Exercise,
  type PainKind,
} from '@/engine';
import type { LoggedSet } from '@/features/session/results';
import { exerciseOrder, isFinalExercise, type Step } from '@/features/session/steps';
import { useSessionRunner } from '@/features/session/useSessionRunner';
import { beepGo, beepTick, entryCue, tickCue } from '@/features/session/voiceCues';
import { beep, preloadBeeps } from '@/services/beeps';
import { localToday } from '@/services/clock';
import { say, stopVoice } from '@/services/voice';
import { useAppData, type ActiveSession } from '@/state/AppData';
import { AppText, Button, Segments, Sheet } from '@/ui/components';
import { Icon, type IconName } from '@/ui/Icon';
import { DarkTheme } from '@/ui/theme';
import { fonts, palettes, radius, space, touch, type as typeScale } from '@/ui/tokens';

const pl = strings.player;
const c = palettes.dark;

export default function PlayerRoute() {
  const { active } = useAppData();
  if (!active) return <Redirect href="/" />;
  return (
    <DarkTheme>
      <Player active={active} />
    </DarkTheme>
  );
}

type SheetMode = null | 'more' | 'swap' | 'easier' | 'howto' | 'pain' | 'end';
type PainView = null | { kind: PainKind; alternatives: Exercise[]; areaWarning: boolean };

function Player({ active }: { active: ActiveSession }) {
  useKeepAwake();
  const router = useRouter();
  const data = useAppData();
  const logs = useRef<LoggedSet[]>([]);
  const [sheet, setSheet] = useState<SheetMode>(null);
  const [pain, setPain] = useState<PainView>(null);
  const [voiceOn, setVoiceOn] = useState(data.voiceOn);
  const beepsOn = data.extras.beeps;
  useEffect(() => {
    if (beepsOn) preloadBeeps();
  }, [beepsOn]);
  const finished = useRef(false);
  const lines = useMemo(
    () => coach({ style: data.coachStyle, address: data.extras.coachAddress }),
    [data.coachStyle, data.extras.coachAddress],
  );
  // Filled in after the runner exists; used by cue callbacks to name swapped exercises.
  const exIdFor = useRef((i: number) => active.session.items[i].exerciseId);
  const nameFor = (i: number) => catalogue.exercises.find((e) => e.id === exIdFor.current(i))?.name ?? '';
  const cueFor = (i: number) => catalogue.exercises.find((e) => e.id === exIdFor.current(i))?.cues[0] ?? null;
  const speak = (text: string | null) => {
    if (voiceOn && text) say(text);
  };

  const ctx = useMemo(
    () =>
      selectionContextFor({
        today: localToday(),
        profile: data.profile,
        settings: data.settings,
        catalogue,
        state: data.state,
        history: data.history,
        flags: data.flags,
      }),
    [data.profile, data.settings, data.state, data.history, data.flags],
  );

  const finish = (completed: boolean, goTo: '/finish' | '/' = '/finish') => {
    if (finished.current) return;
    finished.current = true;
    const minutes = Math.max(1, Math.round((Date.now() - active.startedAtMs) / 60000));
    finishSessionRow(active.id, completed, minutes);
    data.setLastFinished({ id: active.id, session: active.session, minutes, completed, logs: logs.current });
    data.setActive(null);
    if (goTo === '/') {
      data.setLastFinished(null);
      data.refresh();
    }
    router.replace(goTo);
  };

  const runner = useSessionRunner(active.session, {
    onSet: (v) => {
      const original = active.session.items[v.itemIndex].exerciseId;
      logSet({
        sessionId: active.id,
        exerciseId: v.exerciseId,
        setNo: v.setNo,
        reps: v.reps,
        seconds: v.seconds,
        swappedFrom: v.exerciseId !== original ? original : null,
      });
      logs.current.push({ exerciseId: v.exerciseId, setNo: v.setNo, reps: v.reps, seconds: v.seconds });
    },
    onStepChange: (step, phase) => {
      if (step && data.hapticsOn) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      if (step && beepsOn && beepGo(step, phase)) beep('go');
      if (step) speak(entryCue({ session: active.session, step, phase, nameFor, cueFor, lines }));
    },
    onComplete: () => {
      if (data.hapticsOn) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      speak(lines.finish);
      finish(true);
    },
  });
  useEffect(() => {
    exIdFor.current = runner.exerciseIdFor;
  });

  // Beeps on 3-2-1, the spoken start countdown, "Ten seconds" and "halfway". Only refs and sound here, no state.
  const lastTick = useRef<{ index: number; phase: string | null; left: number | null }>({ index: -1, phase: null, left: null });
  useEffect(() => {
    const prev = lastTick.current;
    lastTick.current = { index: runner.index, phase: runner.phase, left: runner.secondsLeft };
    if (runner.paused || prev.index !== runner.index || prev.phase !== runner.phase) return;
    if (beepsOn && beepTick(runner.step, runner.phase, prev.left, runner.secondsLeft)) beep('tick');
    if (!voiceOn) return;
    const line = tickCue(runner.step, runner.phase, prev.left, runner.secondsLeft, lines);
    if (line) say(line);
  }, [runner.secondsLeft, runner.index, runner.phase, runner.step, runner.paused, voiceOn, beepsOn, lines]);

  const toggleVoice = () => {
    const next = !voiceOn;
    setVoiceOn(next);
    saveSettings({ voiceOn: next });
    if (!next) stopVoice();
  };

  const { start, pause } = runner;
  useEffect(() => {
    start();
  }, [start]);

  // Android back: pause and ask, never silently lose the session.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      pause();
      setSheet('end');
      return true;
    });
    return () => sub.remove();
  }, [pause]);

  const step = runner.step;
  const order = useMemo(() => exerciseOrder(active.session), [active.session]);
  const itemIndex = step && 'itemIndex' in step ? step.itemIndex : step?.kind === 'rest' ? step.nextItemIndex : null;
  const exId = itemIndex !== null ? runner.exerciseIdFor(itemIndex) : null;
  const ex = exId ? catalogue.exercises.find((e) => e.id === exId) ?? null : null;
  const segIndex = itemIndex !== null ? Math.max(0, order.indexOf(itemIndex)) : 0;

  const openSheet = (m: SheetMode) => {
    runner.pause();
    setSheet(m);
  };
  const closeSheet = () => {
    setSheet(null);
    setPain(null);
    runner.resume();
  };

  const swapTo = (alt: Exercise) => {
    if (itemIndex !== null) runner.swap(itemIndex, alt.id);
    closeSheet();
  };

  const reportPain = (kind: PainKind) => {
    addFeedback({ sessionId: active.id, pain: kind, exerciseId: ex?.id ?? null, bodyArea: ex?.loads[0] ?? null });
    const res = respondToPain(kind, ex, ex?.loads[0] ?? null, localToday(), data.history, data.state, ctx);
    if (kind === 'sharp') {
      saveTrainingState(res.state);
      speak(lines.pain);
    }
    if (kind === 'cardiac') stopVoice();
    setPain({
      kind,
      alternatives: res.alternatives.filter((a) => a.id !== ex?.id),
      areaWarning: res.messages.includes('pain_area_clinician'),
    });
  };

  const sameSlot: Exercise[] = ex
    ? catalogue.exercises.filter(
        (e) =>
          e.slot === ex.slot &&
          e.id !== ex.id &&
          e.level <= ex.level &&
          !e.retired &&
          e.requires.every((r) => ctx.available.includes(r)) &&
          e.level <= ctx.maxLevel &&
          !(ctx.excludeSupine && e.supine) &&
          !(ctx.excludeBalance && e.balance) &&
          !(ctx.avoid[e.id] > 0),
      )
    : [];
  const easier: Exercise[] = ex ? easierAlternatives(ex, ctx) : [];

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: c.bg }]}>
      <View style={styles.top}>
        <RoundButton icon="close" label={pl.endSession} onPress={() => openSheet('end')} />
        <View style={{ flex: 1, gap: 4 }}>
          <Segments total={order.length || 1} current={segIndex} dark />
          <AppText variant="caption" muted>
            {isFinalExercise(runner.steps, runner.index) ? pl.finalExercise : pl.of(segIndex + 1, order.length)}
          </AppText>
        </View>
        <RoundButton
          icon={voiceOn ? 'soundOn' : 'soundOff'}
          label={voiceOn ? pl.voiceOn : pl.voiceOff}
          onPress={toggleVoice}
          testID="player-voice"
        />
      </View>

      <StepView
        step={step}
        phase={runner.phase}
        secondsLeft={runner.secondsLeft}
        paused={runner.paused}
        exercise={ex}
        coachLine={coachCaption(runner.step, active.session, lines)}
        sets={itemIndex !== null ? active.session.items[itemIndex].sets : 0}
        repAdjust={runner.repAdjust}
        setRepAdjust={runner.setRepAdjust}
        onDone={runner.advance}
        onAddRest={() => runner.addRest(15)}
      />

      <View style={styles.bottom}>
        <RoundButton
          icon={runner.paused ? 'resume' : 'pause'}
          label={runner.paused ? pl.resume : pl.pause}
          onPress={runner.paused ? runner.resume : runner.pause}
        />
        <RoundButton icon="stop" label={pl.stop} danger onPress={() => openSheet('pain')} />
        <RoundButton icon="more" label={pl.more} onPress={() => openSheet('more')} disabled={!ex} />
      </View>

      {/* One sheet at a time; "More" switches its own content instead of stacking sheets. */}
      <Sheet visible={sheet === 'more'} title={ex?.name ?? pl.more} onClose={closeSheet}>
        <Button label={pl.swap} icon="swap" variant="secondary" onPress={() => setSheet('swap')} />
        <Button label={pl.easier} icon="easier" variant="secondary" onPress={() => setSheet('easier')} />
        <Button label={pl.howTo} icon="coach" variant="secondary" onPress={() => setSheet('howto')} />
      </Sheet>
      <Sheet visible={sheet === 'swap' || sheet === 'easier'} title={sheet === 'swap' ? pl.swap : pl.easier} onClose={closeSheet}>
        {(sheet === 'swap' ? sameSlot : easier).length === 0 ? <AppText muted>{pl.noAlternatives}</AppText> : null}
        {(sheet === 'swap' ? sameSlot : easier).map((alt) => (
          <Button key={alt.id} label={alt.name} variant="secondary" onPress={() => swapTo(alt)} />
        ))}
      </Sheet>
      <Sheet visible={sheet === 'howto'} title={ex?.name ?? pl.howTo} onClose={closeSheet}>
        {ex?.cues.map((cue, i) => (
          <AppText key={i}>
            {i + 1}. {cue}
          </AppText>
        ))}
      </Sheet>

      <Sheet visible={sheet === 'pain'} title={pain ? painTitle(pain.kind) : strings.pain.title} onClose={closeSheet}>
        {!pain ? (
          <>
            <Button label={strings.pain.sharp} variant="secondary" onPress={() => reportPain('sharp')} />
            <Button label={strings.pain.cardiac} variant="danger" onPress={() => reportPain('cardiac')} />
            <Button label={strings.pain.sore} variant="secondary" onPress={() => reportPain('sore')} />
            <Button label={strings.pain.tired} variant="secondary" onPress={() => reportPain('tired')} />
          </>
        ) : pain.kind === 'cardiac' ? (
          <>
            <AppText>{strings.pain.cardiacBody}</AppText>
            <Button label={strings.common.close} onPress={() => finish(logs.current.length > 0, '/')} />
          </>
        ) : pain.kind === 'sharp' ? (
          <>
            <AppText muted>{strings.pain.sharpBody}</AppText>
            {pain.areaWarning ? <AppText>{strings.pain.areaClinician}</AppText> : null}
            {pain.alternatives.map((alt) => (
              <Button key={alt.id} label={alt.name} variant="secondary" onPress={() => swapTo(alt)} />
            ))}
            <Button label={strings.pain.endHere} variant="quiet" onPress={() => finish(logs.current.length > 0)} />
          </>
        ) : (
          <>
            <AppText muted>{pain.kind === 'sore' ? strings.pain.soreBody : strings.pain.tiredBody}</AppText>
            <Button label={strings.pain.endHere} onPress={() => finish(logs.current.length > 0)} />
            <Button label={strings.pain.keepGently} variant="secondary" onPress={closeSheet} />
          </>
        )}
      </Sheet>

      <Sheet visible={sheet === 'end'} title={pl.endConfirmTitle} onClose={closeSheet}>
        <AppText muted>{pl.endConfirmBody}</AppText>
        <Button label={pl.keepGoing} onPress={closeSheet} />
        <Button label={pl.endSession} variant="secondary" onPress={() => finish(logs.current.length > 0)} />
      </Sheet>
    </SafeAreaView>
  );
}

/** The coach's words for this step, on screen so voice cues are never sound-only. */
function coachCaption(step: Step | null, session: ActiveSession['session'], lines: ReturnType<typeof coach>): string | null {
  if (!step) return null;
  if (step.kind === 'rest') return lines.rest(step.seconds);
  if (step.kind === 'reps' || step.kind === 'hold') {
    const sets = session.items[step.itemIndex]?.sets ?? 1;
    const last = sets > 1 && step.setNo === sets && (step.kind === 'reps' || step.side !== 'left');
    return last ? lines.lastSet : null;
  }
  return null;
}

function painTitle(kind: PainKind): string {
  if (kind === 'sharp') return strings.pain.sharpTitle;
  if (kind === 'cardiac') return strings.pain.cardiacTitle;
  return strings.pain.title;
}

type StepViewProps = {
  step: Step | null;
  phase: 'setup' | 'work' | null;
  secondsLeft: number | null;
  paused: boolean;
  exercise: Exercise | null;
  coachLine: string | null;
  sets: number;
  repAdjust: number;
  setRepAdjust: (n: number) => void;
  onDone: () => void;
  onAddRest: () => void;
};

function StepView({ step, phase, secondsLeft, paused, exercise, coachLine, sets, repAdjust, setRepAdjust, onDone, onAddRest }: StepViewProps) {
  if (!step) return <View style={styles.center} />;

  let status = '';
  let big: string = secondsLeft !== null ? String(secondsLeft) : '';
  let sub: string | null = null;
  let action: React.ReactNode = null;
  let bigColor = c.text;

  switch (step.kind) {
    case 'countdown':
      status = pl.getReady;
      bigColor = c.primary;
      sub = exercise ? pl.next(exercise.name) : null;
      break;
    case 'timed':
      status = step.block === 'warmup' ? strings.preview.warmup.toUpperCase() : strings.preview.cooldown.toUpperCase();
      sub = exercise?.name ?? null;
      action = <Button label={strings.common.next} icon="next" variant="secondary" onPress={onDone} />;
      break;
    case 'rest':
      status = pl.rest;
      bigColor = c.success;
      sub = exercise ? pl.next(exercise.name) : null;
      action = (
        <View style={styles.row}>
          <View style={{ flex: 1 }}>
            <Button label={pl.addTime} variant="secondary" onPress={onAddRest} />
          </View>
          <View style={{ flex: 1 }}>
            <Button label={pl.skipRest} icon="next" variant="secondary" onPress={onDone} />
          </View>
        </View>
      );
      break;
    case 'hold': {
      const side = step.side === 'left' ? pl.leftSide : step.side === 'right' ? pl.rightSide : null;
      status = phase === 'setup' ? pl.getInPosition : side ?? pl.work;
      bigColor = phase === 'setup' ? c.primary : c.text;
      sub = exercise?.name ?? null;
      action =
        phase === 'work' ? <Button label={pl.done} icon="done" size="start" onPress={onDone} testID="player-done" /> : null;
      break;
    }
    case 'reps': {
      status = step.perSide ? pl.eachSide : pl.work;
      big = String(Math.max(0, step.reps + repAdjust));
      sub = exercise?.name ?? null;
      action = (
        <View style={{ gap: space.md }}>
          <View style={styles.row}>
            <RoundButton icon="minus" label={pl.fewerReps} onPress={() => setRepAdjust(repAdjust - 1)} />
            <View style={{ flex: 1 }} />
            <RoundButton icon="plus" label={pl.moreReps} onPress={() => setRepAdjust(repAdjust + 1)} />
          </View>
          <Button label={pl.done} icon="done" size="start" onPress={onDone} testID="player-done" />
        </View>
      );
      break;
    }
  }

  const setLine = (step.kind === 'hold' || step.kind === 'reps') && sets > 1 ? pl.set(step.setNo, sets) : null;

  return (
    <View style={styles.center}>
      <AppText style={styles.status} color={c.textMuted} accessibilityRole="header">
        {paused ? pl.paused : status}
      </AppText>
      <AppText
        style={[styles.big, { fontSize: step.kind === 'reps' ? typeScale.repCount : typeScale.timer }]}
        color={bigColor}
        accessibilityLiveRegion="polite">
        {big}
      </AppText>
      {sub ? (
        <AppText variant="title" style={{ textAlign: 'center' }}>
          {sub}
        </AppText>
      ) : null}
      {setLine ? (
        <AppText variant="label" muted>
          {setLine}
        </AppText>
      ) : null}
      {coachLine && !paused ? (
        <AppText variant="label" color={c.primary} style={{ textAlign: 'center' }}>
          {coachLine}
        </AppText>
      ) : null}
      {exercise && (step.kind === 'reps' || step.kind === 'hold') && exercise.cues[0] ? (
        <AppText muted style={{ textAlign: 'center' }}>
          {exercise.cues[0]}
        </AppText>
      ) : null}
      <View style={{ alignSelf: 'stretch', marginTop: space.lg }}>{action}</View>
    </View>
  );
}

function RoundButton({
  icon,
  label,
  onPress,
  danger,
  disabled,
  testID,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  danger?: boolean;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.round,
        {
          backgroundColor: danger ? c.danger : c.surfaceRaised,
          opacity: disabled ? 0.4 : pressed ? 0.8 : 1,
        },
      ]}>
      <Icon name={icon} size={26} color={danger ? c.bg : c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.lg, gap: space.xs },
  status: { fontFamily: fonts.displaySemi, fontSize: 32, letterSpacing: 2 },
  big: { fontFamily: fonts.display, lineHeight: undefined, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  bottom: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: space.lg,
    paddingBottom: space.lg,
  },
  round: {
    width: touch.playerControl,
    height: touch.playerControl,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
