import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { APP_NAME } from '@/config/app';
import { useAppStore } from '@/store/app';
import { springs, type, useColors } from '@/theme';
import { SceneBackground } from './scenery';

const MIN_SHOW_MS = 2100;
/** Leave anyway after this long, e.g. so the "open in another tab" message underneath can be seen. */
const MAX_WAIT_MS = 6000;
const EXIT_MS = 380;
const POT = '#C8734A';
const POT_RIM = '#A95B36';

/** Springs from 0 to 1 after `delay` ms (or shows at once with Reduce Motion). */
function useAppear(delay: number, still: boolean) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.set(withDelay(delay, withSpring(1, springs.pop)));
  }, [delay, still, v]);
  return v;
}

function Letter({ ch, index, still }: { ch: string; index: number; still: boolean }) {
  const c = useColors();
  const v = useAppear(900 + index * 55, still);
  const style = useAnimatedStyle(() => ({
    opacity: Math.min(1, v.get() * 2),
    transform: [{ translateY: (1 - v.get()) * -40 }, { rotate: `${(1 - v.get()) * (index % 2 ? 20 : -20)}deg` }],
  }));
  return <Animated.Text style={[type.largeTitle, { fontSize: 40, color: c.brandText }, style]}>{ch}</Animated.Text>;
}

function Pop({ delay, still, children, style }: { delay: number; still: boolean; children: ReactNode; style?: object }) {
  const v = useAppear(delay, still);
  const a = useAnimatedStyle(() => ({ transform: [{ scale: v.get() }] }));
  return <Animated.View style={[style, a]}>{children}</Animated.View>;
}

/**
 * Launch animation shown over the app while it opens: a sprout grows out of a pot and blooms,
 * then the name hops in. Stays until the database is ready, then fades away.
 */
export function SplashIntro() {
  const c = useColors();
  const still = useReducedMotion();
  const launched = useAppStore((s) => s.launched);
  const [minDone, setMinDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [gone, setGone] = useState(false);

  const stem = useSharedValue(still ? 1 : 0);
  const exit = useSharedValue(0);
  const tagline = useAppear(1500, still);

  useEffect(() => {
    if (!still) stem.set(withDelay(320, withTiming(1, { duration: 520, easing: Easing.out(Easing.back(1.4)) })));
    const t = setTimeout(() => setMinDone(true), still ? 400 : MIN_SHOW_MS);
    const max = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(max);
    };
  }, [still, stem]);

  const leaving = (launched || timedOut) && minDone;
  useEffect(() => {
    if (!leaving) return;
    exit.set(withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.quad) }));
    const t = setTimeout(() => setGone(true), EXIT_MS);
    return () => clearTimeout(t);
  }, [leaving, exit]);

  const stemStyle = useAnimatedStyle(() => ({ height: 70 * stem.get() }));
  const overlay = useAnimatedStyle(() => ({ opacity: 1 - exit.get(), transform: [{ scale: 1 + exit.get() * 0.06 }] }));
  const taglineStyle = useAnimatedStyle(() => ({ opacity: tagline.get(), transform: [{ translateY: (1 - tagline.get()) * 10 }] }));

  if (gone) return null;

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${APP_NAME} is opening`}
      style={[StyleSheet.absoluteFill, { zIndex: 1000 }, overlay]}
      pointerEvents={leaving ? 'none' : 'auto'}>
      <SceneBackground />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 28, paddingBottom: 60 }}>
        {/* plant */}
        <View style={{ alignItems: 'center', height: 190, justifyContent: 'flex-end' }}>
          <View style={{ alignItems: 'center' }}>
            <Pop delay={1050} still={still} style={{ marginBottom: -6, zIndex: 2 }}>
              <Ionicons name="flower" size={46} color={c.flower2} />
            </Pop>
            <View style={{ alignItems: 'center', justifyContent: 'flex-end', height: 70 }}>
              <Animated.View style={[{ width: 7, borderRadius: 4, backgroundColor: c.brand }, stemStyle]} />
              <Pop delay={760} still={still} style={{ position: 'absolute', bottom: 18, right: 4 }}>
                <Ionicons name="leaf" size={30} color={c.brand} style={{ transform: [{ rotate: '-40deg' }] }} />
              </Pop>
              <Pop delay={880} still={still} style={{ position: 'absolute', bottom: 30, left: 4 }}>
                <Ionicons name="leaf" size={26} color={c.brand} style={{ transform: [{ scaleX: -1 }, { rotate: '-40deg' }] }} />
              </Pop>
            </View>
          </View>
          <Pop delay={0} still={still} style={{ alignItems: 'center' }}>
            <View style={{ width: 104, height: 18, borderRadius: 8, backgroundColor: POT_RIM }} />
            <View style={{ width: 86, height: 56, backgroundColor: POT, borderBottomLeftRadius: 22, borderBottomRightRadius: 22 }} />
          </Pop>
        </View>

        {/* name */}
        <View style={{ alignItems: 'center', gap: 6 }}>
          <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {APP_NAME.split('').map((ch, i) => (
              <Letter key={i} ch={ch} index={i} still={still} />
            ))}
          </View>
          <Animated.Text style={[type.body, { color: c.textSecondary, fontWeight: '700' }, taglineStyle]}>
            Keep your plants alive, even when you forget
          </Animated.Text>
        </View>
      </View>
    </Animated.View>
  );
}
