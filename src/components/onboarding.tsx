import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { radius, space, useColors, hexAlpha } from '@/theme';
import { AppText, type IconName } from './ui';

/** "Step 2 of 4" bar across the top of the onboarding pages. */
export function OnboardingProgress({ step, total = 4 }: { step: number; total?: number }) {
  const c = useColors();
  return (
    <View accessible accessibilityLabel={`Step ${step} of ${total}`} style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {Array.from({ length: total }, (_, i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < step ? c.brand : hexAlpha(c.textSecondary, 0.2) }} />
        ))}
      </View>
      <AppText variant="caption" color="textSecondary" style={{ fontWeight: '600', letterSpacing: 0.6, textTransform: 'uppercase' }}>
        Step {step} of {total}
      </AppText>
    </View>
  );
}

/** The app mark: white leaf on a green rounded square, as on the splash and Home Screen icon. */
export function AppMark({ size = 56 }: { size?: number }) {
  const c = useColors();
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size * 0.24, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="leaf" size={size * 0.5} color={c.onBrand} />
    </View>
  );
}

/** Gently bobbing wrapper (still under Reduce Motion). */
export function Float({ children, delay = 0, distance = 6, style }: { children: ReactNode; delay?: number; distance?: number; style?: object }) {
  const still = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (!still) v.set(withDelay(delay, withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [still, delay, v]);
  const s = useAnimatedStyle(() => ({ transform: [{ translateY: -distance * v.get() }] }));
  return <Animated.View style={[style, s]}>{children}</Animated.View>;
}

/** Small card-like chip used in the onboarding pictures ("Water today", "Healthy"). */
export function MiniChip({ icon, text, fg, bg }: { icon: IconName; text: string; fg: string; bg: string }) {
  const c = useColors();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 7,
        borderRadius: radius.small,
        backgroundColor: c.surface,
        borderWidth: 1,
        borderColor: c.border,
        boxShadow: c.shadow,
      }}>
      <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={13} color={fg} />
      </View>
      <AppText variant="caption" style={{ fontWeight: '600' }}>
        {text}
      </AppText>
    </View>
  );
}

/** Welcome picture: the plant on a soft tile with what the app does floating around it. */
export function WelcomeHero() {
  const c = useColors();
  return (
    <View aria-hidden style={{ alignSelf: 'center', width: '100%', maxWidth: 340, aspectRatio: 1.05, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ width: '72%', aspectRatio: 1, borderRadius: 999, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Image source={require('@/assets/plants/orchid.svg')} style={{ width: '78%', height: '78%' }} contentFit="contain" accessibilityIgnoresInvertColors />
      </View>
      <Float delay={0} style={{ position: 'absolute', top: '8%', left: 0 }}>
        <MiniChip icon="water" text="Water today" fg={c.waterText} bg={c.waterSoft} />
      </Float>
      <Float delay={600} style={{ position: 'absolute', top: '40%', right: 0 }}>
        <MiniChip icon="checkmark-circle" text="Healthy" fg={c.brandText} bg={c.brandSoft} />
      </Float>
      <Float delay={1200} style={{ position: 'absolute', bottom: '6%', left: '6%' }}>
        <MiniChip icon="notifications" text="Reminder at 8:00" fg={c.watchText} bg={c.watchSoft} />
      </Float>
    </View>
  );
}

const STRIP = 132;

/** Picture strip on top of each How-it-works card. */
export function StepPicture({ kind }: { kind: 'snap' | 'task' | 'check' }) {
  const c = useColors();
  return (
    <View aria-hidden style={{ height: STRIP, borderRadius: radius.small, backgroundColor: hexAlpha(c.brandSoft, 0.7), overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
      {kind === 'snap' ? <SnapPicture /> : kind === 'task' ? <TaskPicture /> : <CheckPicture />}
    </View>
  );
}

function Brackets({ size, color }: { size: number; color: string }) {
  const arm = size * 0.22;
  const w = 3;
  const r = 6;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {[
        { top: 0, left: 0, borderTopWidth: w, borderLeftWidth: w, borderTopLeftRadius: r },
        { top: 0, right: 0, borderTopWidth: w, borderRightWidth: w, borderTopRightRadius: r },
        { bottom: 0, left: 0, borderBottomWidth: w, borderLeftWidth: w, borderBottomLeftRadius: r },
        { bottom: 0, right: 0, borderBottomWidth: w, borderRightWidth: w, borderBottomRightRadius: r },
      ].map((s, i) => (
        <View key={i} style={[{ position: 'absolute', width: arm, height: arm, borderColor: color }, s]} />
      ))}
    </View>
  );
}

function SnapPicture() {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.lg }}>
      <View style={{ width: 96, height: 96, padding: 10 }}>
        <Image source={require('@/assets/plants/monstera.svg')} style={{ width: '100%', height: '100%' }} contentFit="contain" />
        <Brackets size={96} color={c.brand} />
      </View>
      <Float delay={300}>
        <MiniChip icon="sparkles" text="Monstera · 92%" fg={c.aiText} bg={c.aiSoft} />
      </Float>
    </View>
  );
}

function TaskPicture() {
  const c = useColors();
  const still = useReducedMotion();
  const tick = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) tick.set(withRepeat(withSequence(withDelay(900, withTiming(1, { duration: 250 })), withDelay(1600, withTiming(0, { duration: 250 }))), -1));
  }, [still, tick]);
  const fill = useAnimatedStyle(() => ({ opacity: tick.get(), transform: [{ scale: 0.6 + 0.4 * tick.get() }] }));
  return (
    <View
      style={{ width: '82%', flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.small, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, boxShadow: c.shadow }}>
      <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: c.brandSoft, padding: 5 }}>
        <Image source={require('@/assets/plants/pothos.svg')} style={{ width: '100%', height: '100%' }} contentFit="contain" />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="headline">Water Goldie</AppText>
        <AppText variant="caption" color="textSecondary">
          Pothos · about 1 min
        </AppText>
      </View>
      <View style={{ width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: hexAlpha(c.textSecondary, 0.5), alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[{ position: 'absolute', width: 26, height: 26, borderRadius: 13, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }, fill]}>
          <Ionicons name="checkmark" size={16} color={c.onBrand} />
        </Animated.View>
      </View>
    </View>
  );
}

function CheckPicture() {
  const c = useColors();
  const still = useReducedMotion();
  const scan = useSharedValue(still ? 0.5 : 0);
  useEffect(() => {
    if (!still) scan.set(withRepeat(withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [still, scan]);
  const line = useAnimatedStyle(() => ({ transform: [{ translateY: scan.get() * 86 }] }));
  const tile = (src: number, label: string) => (
    <View style={{ alignItems: 'center', gap: 4 }}>
      <View style={{ width: 88, height: 88, borderRadius: radius.small, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, overflow: 'hidden', padding: 10 }}>
        <Image source={src} style={{ width: '100%', height: '100%' }} contentFit="contain" />
        <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: c.brand }, line]} />
      </View>
      <AppText variant="caption" color="textSecondary" style={{ fontSize: 11, lineHeight: 14 }}>
        {label}
      </AppText>
    </View>
  );
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
      {tile(require('@/assets/plants/peace-lily.svg'), 'Whole plant')}
      {tile(require('@/assets/plants/generic.svg'), 'Soil')}
    </View>
  );
}
