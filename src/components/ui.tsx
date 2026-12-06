import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, isValidElement, useEffect, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Text, View, type TextProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hexAlpha, LIP, minTouch, radius, softShadow, space, springs, type, useColors, type Colors, type TypeVariant } from '@/theme';
import { Bouncy, LeafLoader, PopIn, useFocusEntrance } from './motion';
import { SceneBackground } from './scenery';

type ColorKey = { [K in keyof Colors]: K }[keyof Colors];
type IconName = keyof typeof Ionicons.glyphMap;

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  ...rest
}: TextProps & { variant?: TypeVariant; color?: ColorKey }) {
  const c = useColors();
  return <Text {...rest} style={[type[variant], { color: c[color] }, style]} />;
}

/**
 * Scrolling page with a large title over the illustrated scenery.
 * The page rises into view whenever it gains focus, and its blocks pop in one after another.
 */
export function Screen({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const entrance = useFocusEntrance();
  const blocks = Children.toArray(children);
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <SceneBackground />
      <Animated.View style={[{ flex: 1 }, entrance]}>
        <ScrollView
          contentInsetAdjustmentBehavior="automatic"
          contentContainerStyle={{
            padding: space.lg,
            // Native: iOS "automatic" insets cover the status bar. Web: pad for the notch ourselves.
            paddingTop: Platform.OS === 'web' ? insets.top + space.xl : space.lg,
            paddingBottom: space.xl * 3,
            gap: space.lg,
          }}>
          {title ? (
            <View style={{ gap: space.xs }}>
              {subtitle ? (
                <AppText variant="caption" color="textSecondary">
                  {subtitle}
                </AppText>
              ) : null}
              <AppText variant="largeTitle" accessibilityRole="header">
                {title}
              </AppText>
            </View>
          ) : null}
          {blocks.map((child, i) => (
            // `gap` keeps fragments spaced like direct children.
            <PopIn key={isValidElement(child) && child.key != null ? child.key : i} index={i} style={{ gap: space.lg }}>
              {child}
            </PopIn>
          ))}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

type Tone = 'ai' | 'brand' | 'sun';

/** Raised tile with a soft lip underneath, like a game card. */
export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: Tone }) {
  const c = useColors();
  const bg = tone === 'ai' ? c.aiSoft : tone === 'brand' ? c.brandSoft : tone === 'sun' ? c.sunSoft : c.surface;
  const edge = tone === 'ai' ? c.ai : tone === 'brand' ? c.brand : tone === 'sun' ? c.sun : null;
  return (
    <View
      style={[
        {
          backgroundColor: bg,
          borderRadius: radius.card,
          padding: space.lg,
          gap: space.sm,
          borderWidth: 2,
          borderColor: edge ? hexAlpha(edge, 0.22) : c.border,
          borderBottomWidth: 2 + LIP,
          borderBottomColor: edge ? hexAlpha(edge, 0.38) : c.surfaceLip,
        },
        softShadow(),
        style,
      ]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <AppText variant="headline" accessibilityRole="header">
      {children}
    </AppText>
  );
}

/** Round icon bubble, e.g. in front of a list item. */
export function IconBubble({ icon, tone = 'brand', size = 44 }: { icon: IconName; tone?: Tone; size?: number }) {
  const c = useColors();
  const bg = tone === 'ai' ? c.aiSoft : tone === 'sun' ? c.sunSoft : c.brandSoft;
  const fg = tone === 'ai' ? c.aiText : tone === 'sun' ? c.sunText : c.brandText;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={size * 0.5} color={fg} />
    </View>
  );
}

export function Chip({
  label,
  selected = false,
  onPress,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
}) {
  const c = useColors();
  return (
    <Bouncy
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled: !onPress }}
      hitSlop={(minTouch - 38) / 2}
      scaleTo={0.92}
      style={{
        minHeight: 38,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: selected ? c.brand : c.surface,
        borderWidth: 2,
        borderColor: selected ? c.brand : c.border,
        borderBottomWidth: 2 + 2,
        borderBottomColor: selected ? c.brandLip : c.surfaceLip,
      }}>
      {selected ? <Ionicons name="checkmark" size={14} color={c.onBrand} /> : null}
      <AppText variant="caption" style={{ color: selected ? c.onBrand : c.text, fontWeight: '800' }}>
        {label}
      </AppText>
    </Bouncy>
  );
}

const FACE = 52;

/** Chunky game button: the face sits on a darker lip and presses down into it. */
export function PrimaryButton({
  label,
  onPress,
  variant = 'brand',
  disabled = false,
  accessibilityHint,
  icon,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'brand' | 'ai' | 'secondary';
  disabled?: boolean;
  accessibilityHint?: string;
  icon?: IconName;
}) {
  const c = useColors();
  const still = useReducedMotion();
  const off = disabled || !onPress;
  const face = variant === 'brand' ? c.brand : variant === 'ai' ? c.ai : c.surface;
  const lip = variant === 'brand' ? c.brandLip : variant === 'ai' ? c.aiLip : c.surfaceLip;
  const fg = variant === 'brand' ? c.onBrand : variant === 'ai' ? c.onAi : c.text;

  const press = useSharedValue(0);
  useEffect(() => {
    if (off) press.set(0);
  }, [off, press]);
  const faceStyle = useAnimatedStyle(() => ({ transform: [{ translateY: press.get() * LIP }] }));
  const to = (v: number) => {
    if (off) return;
    press.set(still ? v : withSpring(v, springs.press));
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={() => to(1)}
      onPressOut={() => to(0)}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off }}
      style={{ flex: 1, height: FACE + LIP, opacity: off ? 0.45 : 1 }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: FACE, borderRadius: radius.card, backgroundColor: lip }} />
      <Animated.View
        style={[
          {
            height: FACE,
            borderRadius: radius.card,
            flexDirection: 'row',
            gap: space.sm,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: space.md,
            backgroundColor: face,
            borderWidth: variant === 'secondary' ? 2 : 0,
            borderColor: c.border,
          },
          faceStyle,
        ]}>
        {icon ? <Ionicons name={icon} size={20} color={fg} /> : null}
        <AppText variant="headline" style={{ color: fg }} numberOfLines={1}>
          {label}
        </AppText>
      </Animated.View>
    </Pressable>
  );
}

/** Rounded progress bar that fills with a spring. Announced as a progress bar with its value. */
export function ProgressBar({ value, label, tone = 'brand' }: { value: number; label: string; tone?: 'brand' | 'sun' }) {
  const c = useColors();
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, value));
  useEffect(() => {
    p.set(still ? clamped : withSpring(clamped, springs.pop));
  }, [clamped, still, p]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, p.get()) * 100}%` }));
  const color = tone === 'sun' ? c.sun : c.brand;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height: 16, borderRadius: radius.pill, backgroundColor: c.surfaceLip, overflow: 'hidden', padding: 3 }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: color, minWidth: clamped > 0 ? 10 : 0 }, fill]} />
    </View>
  );
}

/** Full-page "working on it" state: hopping leaves on a card over the scenery. */
export function BusyScreen({ title, text, progress }: { title: string; text: string; progress?: number | null }) {
  const c = useColors();
  const entrance = useFocusEntrance();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <SceneBackground />
      <Animated.View style={[{ flex: 1, justifyContent: 'center', padding: space.xl }, entrance]}>
        <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
          <LeafLoader label={title} />
          <AppText variant="title" style={{ textAlign: 'center' }}>
            {title}
          </AppText>
          <AppText color="textSecondary" style={{ textAlign: 'center' }}>
            {text}
          </AppText>
          {progress != null ? (
            <View style={{ alignSelf: 'stretch' }}>
              <ProgressBar value={progress} label={`Downloaded ${Math.round(progress * 100)}%`} />
            </View>
          ) : null}
        </Card>
      </Animated.View>
    </View>
  );
}
