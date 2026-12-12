import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { APP_NAME } from '@/config/app';
import { useAppStore } from '@/store/app';
import { hexAlpha, type, useColors } from '@/theme';

const MIN_SHOW_MS = 1200;
/** Leave anyway after this long, e.g. so the "open in another tab" message underneath can be seen. */
const MAX_WAIT_MS = 6000;
const EXIT_MS = 360;
const ICON = 96;
const TRACK = 120;

/**
 * Launch screen shown over the app while it opens. The app-icon mark settles in (the leaf turns into place),
 * the name and tagline rise in after it, and a thin line slides underneath while the database opens.
 * On exit the whole thing fades while growing slightly, like an iOS app opening. Reduce Motion: no movement.
 */
export function SplashIntro() {
  const c = useColors();
  const still = useReducedMotion();
  const launched = useAppStore((s) => s.launched);
  const [minDone, setMinDone] = useState(false);
  const [timedOut, setTimedOut] = useState(false);
  const [gone, setGone] = useState(false);

  const mark = useSharedValue(still ? 1 : 0);
  const leaf = useSharedValue(still ? 1 : 0);
  const words = useSharedValue(still ? 1 : 0);
  const loader = useSharedValue(0);
  const exit = useSharedValue(0);

  useEffect(() => {
    if (!still) {
      mark.set(withSpring(1, { damping: 16, stiffness: 140 }));
      leaf.set(withDelay(120, withSpring(1, { damping: 12, stiffness: 120 })));
      words.set(withDelay(280, withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) })));
      loader.set(withDelay(600, withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.quad) }), -1, false)));
    }
    const t = setTimeout(() => setMinDone(true), still ? 300 : MIN_SHOW_MS);
    const max = setTimeout(() => setTimedOut(true), MAX_WAIT_MS);
    return () => {
      clearTimeout(t);
      clearTimeout(max);
    };
  }, [still, mark, leaf, words, loader]);

  const leaving = (launched || timedOut) && minDone;
  useEffect(() => {
    if (!leaving) return;
    exit.set(withTiming(1, { duration: EXIT_MS, easing: Easing.out(Easing.cubic) }));
    const t = setTimeout(() => setGone(true), EXIT_MS);
    return () => clearTimeout(t);
  }, [leaving, exit]);

  const overlay = useAnimatedStyle(() => ({ opacity: 1 - exit.get() }));
  const content = useAnimatedStyle(() => ({ transform: [{ scale: still ? 1 : 1 + exit.get() * 0.06 }] }));
  const markStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, mark.get() * 2),
    transform: [{ scale: 0.8 + 0.2 * mark.get() }],
  }));
  const leafStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${(1 - leaf.get()) * -35}deg` }, { scale: 0.7 + 0.3 * leaf.get() }] }));
  const wordsStyle = useAnimatedStyle(() => ({ opacity: words.get(), transform: [{ translateY: (1 - words.get()) * 8 }] }));
  const loaderStyle = useAnimatedStyle(() => ({
    opacity: words.get(),
    transform: [{ translateX: -TRACK * 0.4 + loader.get() * TRACK * 1.4 }],
  }));

  if (gone) return null;

  return (
    <Animated.View
      accessible
      accessibilityLabel={`${APP_NAME} is opening`}
      pointerEvents={leaving ? 'none' : 'auto'}
      style={[StyleSheet.absoluteFill, { zIndex: 1000, backgroundColor: c.background, alignItems: 'center', justifyContent: 'center', padding: 24 }, overlay]}>
      <Animated.View style={[{ alignItems: 'center', gap: 24 }, content]}>
        <Animated.View style={markStyle}>
          {/* App-icon shape: rounded square, like the Home Screen icon. */}
          <View
            style={{
              width: ICON,
              height: ICON,
              borderRadius: ICON * 0.24,
              backgroundColor: c.brand,
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: `0px 10px 24px ${hexAlpha(c.brand, 0.25)}`,
            }}>
            <Animated.View style={leafStyle}>
              <Ionicons name="leaf" size={ICON * 0.48} color={c.onBrand} />
            </Animated.View>
          </View>
        </Animated.View>
        <Animated.View style={[{ alignItems: 'center', gap: 4 }, wordsStyle]}>
          <Animated.Text style={[type.largeTitle, { color: c.text, textAlign: 'center' }]}>{APP_NAME}</Animated.Text>
          <Animated.Text style={[type.body, { color: c.textSecondary, textAlign: 'center' }]}>Keep your plants alive, even when you forget</Animated.Text>
        </Animated.View>
        {still ? null : (
          <View aria-hidden style={{ width: TRACK, height: 3, borderRadius: 2, backgroundColor: hexAlpha(c.textSecondary, 0.15), overflow: 'hidden' }}>
            <Animated.View style={[{ width: TRACK * 0.4, height: 3, borderRadius: 2, backgroundColor: c.brand }, loaderStyle]} />
          </View>
        )}
      </Animated.View>
    </Animated.View>
  );
}
