import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePhotoUri } from '@/services/photos/usePhotoUri';
import { hexAlpha, radius, space, useColors } from '@/theme';
import { Backdrop } from './Backdrop';
import { AppText, ProgressBar, type IconName } from './ui';

const FRAME = 280;
const STEP_MS = 1100;
/** Spots on the photo that light up in turn, like the scanner picking out leaves. Fractions of the frame. */
const POINTS = [
  [0.32, 0.3],
  [0.66, 0.24],
  [0.5, 0.48],
  [0.26, 0.62],
  [0.72, 0.58],
] as const;
/** Where care badges sit around the frame (left, top), for the care-plan variant. */
const SLOTS = [
  [-18, 34],
  [FRAME - 26, 70],
  [-18, FRAME - 120],
  [FRAME - 26, FRAME - 86],
  [FRAME / 2 - 22, -22],
] as const;

/**
 * "Looking at your plant" screen: the user's photo with a scan line sweeping over it, corner brackets, points
 * lighting up, and a checklist that ticks through what is being checked. The last step stays active until the
 * caller swaps this screen out. Purely visual: it does not know the real progress (except `progress`, for the
 * first-time model download). Reduce Motion: no sweeping or pulsing; steps still tick.
 * With `icons` (one per step) it becomes the "building your care plan" screen: each step's icon pops onto the
 * frame's edge as it starts. `done` ticks every step, for a finish just before the caller moves on.
 */
export function AnalyzingScreen({
  title,
  text,
  steps,
  uri,
  file,
  progress,
  icons,
  done,
  stepMs = STEP_MS,
}: {
  title: string;
  text: string;
  steps: string[];
  /** A just-taken photo (blob/file URI)… */
  uri?: string | null;
  /** …or a stored photo file name. */
  file?: string | null;
  progress?: number | null;
  icons?: IconName[];
  done?: boolean;
  stepMs?: number;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const stored = usePhotoUri(file ?? null);
  const photo = uri ?? stored;
  const [tick, setTick] = useState(0);
  const step = done ? steps.length : tick;

  const scan = useSharedValue(still ? 0.5 : 0);
  useEffect(() => {
    if (!still) scan.set(withRepeat(withTiming(1, { duration: 1800, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [still, scan]);
  useEffect(() => {
    const t = setInterval(() => setTick((s) => Math.min(s + 1, steps.length - 1)), stepMs);
    return () => clearInterval(t);
  }, [steps.length, stepMs]);

  const line = useAnimatedStyle(() => ({ transform: [{ translateY: scan.get() * (FRAME - 2) }] }));
  const band = useAnimatedStyle(() => ({ transform: [{ translateY: scan.get() * (FRAME - 2) - 48 }] }));

  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <View
        accessible
        accessibilityLabel={`${title} ${steps[step] ?? 'Done'}`}
        aria-live="polite"
        style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: space.xl, paddingTop: insets.top + space.xl, gap: space.xl }}>
        <View style={{ width: FRAME, height: FRAME }}>
        <View style={{ width: FRAME, height: FRAME, borderRadius: radius.card, overflow: 'hidden', backgroundColor: c.brandSoft }}>
          {photo ? (
            <Image source={{ uri: photo }} contentFit="cover" style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
          ) : (
            <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
              <Ionicons name="leaf" size={96} color={hexAlpha(c.brandText, 0.35)} />
            </View>
          )}
          {/* Light wash so the white marks read on any photo. */}
          <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.18)' }]} />
          {!icons && POINTS.map(([x, y], i) => (
            <Point key={i} x={x * FRAME} y={y * FRAME} delay={i * 350} still={still} color={c.brand} />
          ))}
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 48, backgroundColor: hexAlpha(c.brand, 0.22) }, band]} />
          <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: 0, height: 2, backgroundColor: c.brand }, line]} />
          <Corners />
        </View>
          {icons?.map((icon, i) => (
            <Badge key={icon} icon={icon} shown={i <= step} slot={SLOTS[i % SLOTS.length]} still={still} />
          ))}
        </View>

        <View style={{ width: '100%', maxWidth: 360, gap: space.md }}>
          <View style={{ gap: 4 }}>
            <AppText variant="title" accessibilityRole="header" style={{ textAlign: 'center' }}>
              {title}
            </AppText>
            <AppText color="textSecondary" style={{ textAlign: 'center' }}>
              {text}
            </AppText>
          </View>
          {progress != null ? <ProgressBar value={progress} label={`Downloaded ${Math.round(progress * 100)}%`} /> : null}
          <View style={{ gap: space.sm, paddingTop: space.xs }}>
            {steps.map((s, i) => (
              <Step key={s} label={s} state={i < step ? 'done' : i === step ? 'active' : 'todo'} still={still} />
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function Step({ label, state, still }: { label: string; state: 'done' | 'active' | 'todo'; still: boolean }) {
  const c = useColors();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (state === 'active' && !still) pulse.set(withRepeat(withSequence(withTiming(0.35, { duration: 500 }), withTiming(1, { duration: 500 })), -1));
    else pulse.set(1);
  }, [state, still, pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 28 }}>
      <View style={{ width: 22, height: 22, alignItems: 'center', justifyContent: 'center' }}>
        {state === 'done' ? (
          <Ionicons name="checkmark-circle" size={22} color={c.brandText} />
        ) : state === 'active' ? (
          <Animated.View style={[{ width: 12, height: 12, borderRadius: 6, backgroundColor: c.brand }, dot]} />
        ) : (
          <View style={{ width: 12, height: 12, borderRadius: 6, borderWidth: 1.5, borderColor: hexAlpha(c.textSecondary, 0.5) }} />
        )}
      </View>
      <AppText color={state === 'todo' ? 'textSecondary' : 'text'} style={{ fontWeight: state === 'active' ? '600' : '400' }}>
        {label}
      </AppText>
    </View>
  );
}

/** A care icon that pops onto the frame's edge when its step starts. */
function Badge({ icon, shown, slot, still }: { icon: IconName; shown: boolean; slot: readonly [number, number]; still: boolean }) {
  const c = useColors();
  const v = useSharedValue(0);
  useEffect(() => {
    v.set(still ? (shown ? 1 : 0) : withSpring(shown ? 1 : 0, { damping: 12, stiffness: 180 }));
  }, [shown, still, v]);
  const style = useAnimatedStyle(() => ({ opacity: Math.min(1, v.get()), transform: [{ scale: v.get() }] }));
  return (
    <Animated.View
      aria-hidden
      style={[
        { position: 'absolute', left: slot[0], top: slot[1], width: 44, height: 44, borderRadius: 22, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border, boxShadow: c.shadow, alignItems: 'center', justifyContent: 'center' },
        style,
      ]}>
      <Ionicons name={icon} size={22} color={c.brandText} />
    </Animated.View>
  );
}

/** A point on the photo that pops in and fades, staggered by `delay`. */
function Point({ x, y, delay, still, color }: { x: number; y: number; delay: number; still: boolean; color: string }) {
  const v = useSharedValue(still ? 1 : 0);
  useEffect(() => {
    if (!still) v.set(withDelay(delay, withRepeat(withSequence(withTiming(1, { duration: 450 }), withTiming(0.25, { duration: 1300 })), -1)));
  }, [still, delay, v]);
  const style = useAnimatedStyle(() => ({ opacity: v.get(), transform: [{ scale: 0.6 + 0.4 * v.get() }] }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: x - 9, top: y - 9, width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: 'white', alignItems: 'center', justifyContent: 'center' },
        style,
      ]}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
    </Animated.View>
  );
}

function Corners() {
  const arm = 30;
  const w = 3;
  const inset = 14;
  const corners = [
    { top: inset, left: inset, borderTopWidth: w, borderLeftWidth: w, borderTopLeftRadius: 10 },
    { top: inset, right: inset, borderTopWidth: w, borderRightWidth: w, borderTopRightRadius: 10 },
    { bottom: inset, left: inset, borderBottomWidth: w, borderLeftWidth: w, borderBottomLeftRadius: 10 },
    { bottom: inset, right: inset, borderBottomWidth: w, borderRightWidth: w, borderBottomRightRadius: 10 },
  ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {corners.map((s, i) => (
        <View key={i} style={[{ position: 'absolute', width: arm, height: arm, borderColor: 'rgba(255,255,255,0.95)' }, s]} />
      ))}
    </View>
  );
}
