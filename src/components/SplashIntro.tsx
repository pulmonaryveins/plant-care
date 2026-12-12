import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring, withTiming } from 'react-native-reanimated';

import { APP_NAME } from '@/config/app';
import { useAppStore } from '@/store/app';
import { glass, glow, springs, type, useColors } from '@/theme';
import { Backdrop } from './Backdrop';

const MIN_SHOW_MS = 1400;
/** Leave anyway after this long, e.g. so the "open in another tab" message underneath can be seen. */
const MAX_WAIT_MS = 6000;
const EXIT_MS = 320;

/**
 * Launch screen shown over the app while it opens: the leaf mark scales in and the name fades up.
 * Stays until the database is ready, then fades away.
 */
export function SplashIntro() {
  const c = useColors();
  const still = useReducedMotion();
  const launched = useAppStore((s) => s.launched);
  const [minDone, setMinDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [gone, setGone] = useState(false);

  const mark = useSharedValue(still ? 1 : 0);
  const words = useSharedValue(still ? 1 : 0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (!still) {
      mark.set(withSpring(1, springs.gentle));
      words.set(withDelay(250, withTiming(1, { duration: 450, easing: Easing.out(Easing.cubic) })));
    }
    const t = setTimeout(() => setMinDone(true), still ? 300 : MIN_SHOW_MS);
    const max = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(max);
    };
  }, [still, mark, words]);

  const leaving = (launched || timedOut) && minDone;
  useEffect(() => {
    if (!leaving) return;
    exit.set(withTiming(1, { duration: EXIT_MS, easing: Easing.in(Easing.quad) }));
    const t = setTimeout(() => setGone(true), EXIT_MS);
    return () => clearTimeout(t);
  }, [leaving, exit]);

  const overlay = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));
  const markStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, mark.get() * 1.5), transform: [{ scale: 0.6 + 0.4 * mark.get() }] }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.get(), transform: [{ translateY: (1 - words.get()) * 12 }] }));

  if (gone) return null;

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${APP_NAME} is opening`}
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, { zIndex: 1000, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', gap: 22, padding: 24 }, overlay]}>
      <Backdrop />
      <Animated.View style={markStyle}>
        {/* Bright leaf circle on a frosted glass ring. */}
        <View style={[glass(c), { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center' }]}>
          <View style={[{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }, glow(c)]}>
            <Ionicons name="leaf" size={44} color={c.onBrand} />
          </View>
        </View>
      </Animated.View>
      <Animated.View style={[{ alignItems: 'center', gap: 6 }, wordsStyle]}>
        <Animated.Text style={[type.largeTitle, { color: c.text, fontSize: 34, textAlign: 'center' }]}>{APP_NAME}</Animated.Text>
        <Animated.Text style={[type.body, { color: c.textSecondary, textAlign: 'center' }]}>Keep your plants alive, even when you forget</Animated.Text>
      </Animated.View>
    </Animated.View>
  );
}
