import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';

import { springs } from '@/theme';

// Subtle motion only. Everything respects the phone's "Reduce Motion" setting: things then simply appear.

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** A Pressable that eases down a touch when pressed. */
export function Bouncy({
  style,
  scaleTo = 0.97,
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

/** Fades a block in from slightly below when it first appears; `index` staggers siblings. */
export function PopIn({ index = 0, children, style }: { index?: number; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const still = useReducedMotion();
  return (
    <Animated.View entering={still ? undefined : FadeInDown.duration(380).delay(Math.min(index, 6) * 50)} style={style}>
      {children}
    </Animated.View>
  );
}

/**
 * Page transition: every time a screen gains focus (tab switch, push, back) it fades and rises a little.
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
    opacity: Math.min(1, p.get() * 1.4),
    transform: [{ translateY: (1 - p.get()) * 14 }],
  }));
}
