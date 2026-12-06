import Ionicons from '@expo/vector-icons/Ionicons';
import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, View, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { springs, useColors } from '@/theme';

// All motion here respects the phone's "Reduce Motion" setting: things then simply appear.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A Pressable that squishes down a little when touched and springs back, like a game button. */
export function Bouncy({
  style,
  scaleTo = 0.95,
  children,
  onPressIn,
  onPressOut,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; scaleTo?: number; children?: ReactNode }) {
  const still = useReducedMotion();
  const scale = useSharedValue(1);
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  return (
    <AnimatedPressable
      {...rest}
      onPressIn={(e) => {
        if (!still) scale.set(withSpring(scaleTo, springs.press));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!still) scale.set(withSpring(1, springs.press));
        onPressOut?.(e);
      }}
      style={[style, animated]}>
      {children}
    </AnimatedPressable>
  );
}

/** Pops a block in from slightly below when it first appears; `index` staggers siblings. */
export function PopIn({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  return (
    <Animated.View
      entering={still ? undefined : FadeInDown.delay(Math.min(index, 8) * 70).springify().damping(16).stiffness(160)}
      style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * Page transition: every time a screen gains focus (tab switch, push, back) it fades and rises into place.
 * Works the same on web, where the native stack has no animations.
 */
export function useFocusEntrance() {
  const focused = useIsFocused();
  const still = useReducedMotion();
  const p = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!focused) return;
    if (still) {
      p.set(1);
      return;
    }
    p.set(0);
    p.set(withSpring(1, springs.gentle));
  }, [focused, still, p]);
  return useAnimatedStyle(() => ({
    opacity: Math.min(1, p.get() * 1.6),
    transform: [{ translateY: (1 - p.get()) * 28 }, { scale: 0.97 + 0.03 * p.get() }],
  }));
}

const BURST = 8;

/**
 * A little burst of leaves and sparkles, e.g. when a task is ticked off.
 * Fires each time `trigger` changes to a new truthy value. Decorative only.
 */
export function LeafBurst({ trigger, size = 28 }: { trigger: number; size?: number }) {
  const still = useReducedMotion();
  if (still || !trigger) return null;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: 'absolute', left: size / 2, top: size / 2, width: 0, height: 0 }}>
      {Array.from({ length: BURST }, (_, i) => (
        <Particle key={`${trigger}-${i}`} index={i} />
      ))}
    </View>
  );
}

function Particle({ index }: { index: number }) {
  const c = useColors();
  const t = useSharedValue(0);
  const angle = (index / BURST) * Math.PI * 2 + (index % 2 ? 0.3 : 0);
  const dist = 26 + (index % 3) * 8;
  useEffect(() => {
    t.set(withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) }));
  }, [t]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - t.get(),
    transform: [
      { translateX: Math.cos(angle) * dist * t.get() - 7 },
      { translateY: Math.sin(angle) * dist * t.get() - 7 - 10 * t.get() },
      { rotate: `${t.get() * (index % 2 ? 160 : -160)}deg` },
      { scale: 0.6 + 0.6 * Math.sin(t.get() * Math.PI) },
    ],
  }));
  const sparkle = index % 3 === 0;
  return (
    <Animated.View style={[{ position: 'absolute' }, style]}>
      <Ionicons name={sparkle ? 'star' : 'leaf'} size={14} color={sparkle ? c.sun : index % 2 ? c.brand : c.hillFront} />
    </Animated.View>
  );
}

/** Gently sways its child like a plant in a breeze. */
export function Sway({ children, degrees = 2.5 }: { children: ReactNode; degrees?: number }) {
  const still = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    r.set(withRepeat(
      withSequence(
        withTiming(degrees, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
        withTiming(-degrees, { duration: 1800, easing: Easing.inOut(Easing.sin) }),
      ),
      -1,
    ));
  }, [still, r, degrees]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.get()}deg` }] }));
  return <Animated.View style={[{ transformOrigin: 'bottom' }, style]}>{children}</Animated.View>;
}

/** Three leaves hopping in turn: a friendlier loading indicator. */
export function LeafLoader({ label, color }: { label: string; color?: string }) {
  const c = useColors();
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={{ flexDirection: 'row', gap: 10, height: 44, alignItems: 'flex-end' }}>
      {[0, 1, 2].map((i) => (
        <Hop key={i} delay={i * 160}>
          <Ionicons name="leaf" size={26} color={color ?? (i === 1 ? c.ai : c.brand)} />
        </Hop>
      ))}
    </View>
  );
}

function Hop({ delay, children }: { delay: number; children: ReactNode }) {
  const still = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    y.set(withDelay(
      delay,
      withRepeat(
        withSequence(
          withTiming(-14, { duration: 280, easing: Easing.out(Easing.quad) }),
          withTiming(0, { duration: 280, easing: Easing.in(Easing.quad) }),
          withTiming(0, { duration: 320 }),
        ),
        -1,
      ),
    ));
  }, [still, y, delay]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A counter for LeafBurst: call `fire()` to play the burst again. */
export function useBurstTrigger(): [number, () => void] {
  const [n, setN] = useState(0);
  return [n, () => setN((v) => v + 1)];
}
