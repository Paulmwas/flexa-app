/**
 * The opening animation, played once on a cold start right after the native splash.
 *
 * The native splash (app.json, expo-splash-screen) shows the still logo mark at 120 dp.
 * This overlay starts with the identical mark in the same place, hides the native splash,
 * then: the sun rises a little, the amber ring sweeps closed (like the player's timer
 * ring completing), the wordmark fades up, and the overlay fades into the app (~1.4 s).
 * With "reduce motion" on, it only fades out.
 *
 * Geometry matches scripts/make-icons.py: keep the two in step.
 */
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, ClipPath, Defs, G, Path, Rect } from 'react-native-svg';

import { strings } from '@/content/strings.en';
import { fonts, palettes } from '@/ui/tokens';

const c = palettes.dark;
const RING_COLOR = c.warning; // #FFC857, as in the icon

// 100 x 100 box, same numbers as scripts/make-icons.py.
const CX = 50;
const HY = 61;
const SUN_R = 19;
const RING_R = 29;
const RING_W = 6;
const RING_CENTRE_R = RING_R - RING_W / 2; // PIL strokes inside the circle
const HZ = { x0: 14, x1: 86, h: 6 };
/** Upper semicircle, left to right. */
const RING_PATH = `M ${CX - RING_CENTRE_R} ${HY} A ${RING_CENTRE_R} ${RING_CENTRE_R} 0 0 1 ${CX + RING_CENTRE_R} ${HY}`;
const RING_LEN = Math.PI * RING_CENTRE_R;
/** The icon shows the arc from 180° to 330°: 150 of 180 degrees. */
const RING_START_OFFSET = RING_LEN * (1 - 150 / 180);

/** Same width as the native splash image (app.json → expo-splash-screen imageWidth). */
export const SPLASH_MARK_DP = 120;

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const TIMING = { rise: 650, ringDelay: 150, ring: 700, wordDelay: 350, word: 450, fadeDelay: 1000, fade: 380 };
export const INTRO_TOTAL_MS = TIMING.fadeDelay + TIMING.fade;

export function SplashIntro({ onDone }: { onDone: () => void }) {
  const reduceMotion = useReducedMotion();
  const rise = useSharedValue(0); // 0 → 1: sun centre moves up 4 units
  const ring = useSharedValue(RING_START_OFFSET); // dash offset → 0 closes the ring
  const word = useSharedValue(0);
  const fade = useSharedValue(1);

  useEffect(() => {
    const ease = Easing.out(Easing.cubic);
    if (reduceMotion) {
      fade.value = withTiming(0, { duration: 250 });
      const t = setTimeout(onDone, 260);
      return () => clearTimeout(t);
    }
    rise.value = withTiming(1, { duration: TIMING.rise, easing: ease });
    ring.value = withDelay(TIMING.ringDelay, withTiming(0, { duration: TIMING.ring, easing: Easing.inOut(Easing.cubic) }));
    word.value = withDelay(TIMING.wordDelay, withTiming(1, { duration: TIMING.word, easing: ease }));
    fade.value = withDelay(TIMING.fadeDelay, withTiming(0, { duration: TIMING.fade, easing: Easing.in(Easing.quad) }));
    const t = setTimeout(onDone, INTRO_TOTAL_MS + 20);
    return () => clearTimeout(t);
  }, [reduceMotion, onDone, rise, ring, word, fade]);

  const sunProps = useAnimatedProps(() => ({ cy: HY - 4 * rise.value }));
  const ringProps = useAnimatedProps(() => ({ strokeDashoffset: ring.value }));
  const overlayStyle = useAnimatedStyle(() => ({ opacity: fade.value }));
  const wordStyle = useAnimatedStyle(() => ({
    opacity: word.value,
    transform: [{ translateY: 12 * (1 - word.value) }],
  }));

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.overlay, overlayStyle]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      // Our first frame is on screen: swap out the native splash underneath.
      onLayout={() => SplashScreen.hide()}>
      <View style={styles.mark}>
        <Svg width={SPLASH_MARK_DP} height={SPLASH_MARK_DP} viewBox="0 0 100 100">
          <Defs>
            <ClipPath id="aboveHorizon">
              <Rect x={0} y={0} width={100} height={HY} />
            </ClipPath>
          </Defs>
          <AnimatedPath
            d={RING_PATH}
            stroke={RING_COLOR}
            strokeWidth={RING_W}
            strokeLinecap="round"
            fill="none"
            strokeDasharray={[RING_LEN, RING_LEN]}
            animatedProps={ringProps}
          />
          <G clipPath="url(#aboveHorizon)">
            <AnimatedCircle cx={CX} r={SUN_R} fill={c.primary} animatedProps={sunProps} />
          </G>
          <Rect x={HZ.x0} y={HY} width={HZ.x1 - HZ.x0} height={HZ.h} rx={HZ.h / 2} fill={c.text} />
        </Svg>
      </View>
      <Animated.Text style={[styles.word, wordStyle]}>{strings.appName.toUpperCase()}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: { backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center', zIndex: 10 },
  // The mark stays exactly centred (where the native splash drew it); the word sits below it.
  mark: { width: SPLASH_MARK_DP, height: SPLASH_MARK_DP },
  word: {
    position: 'absolute',
    top: '50%',
    marginTop: SPLASH_MARK_DP / 2 + 8,
    fontFamily: fonts.display,
    fontSize: 34,
    letterSpacing: 8,
    color: c.text,
  },
});
