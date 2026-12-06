import Ionicons from '@expo/vector-icons/Ionicons';
import { Children, isValidElement, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, useColorScheme, View, type TextProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { hexAlpha, minTouch, radius, softShadow, space, springs, type, useColors, type Colors, type TypeVariant } from '@/theme';
import { Bouncy, PopIn, useFocusEntrance } from './motion';

type ColorKey = { [K in keyof Colors]: K }[keyof Colors];
export type IconName = keyof typeof Ionicons.glyphMap;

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
 * Scrolling page. Either a plain title row (title, subtitle, optional `action` on the right)
 * or a full-width `hero` (e.g. the green Today header), which the first blocks may overlap by `overlap`.
 * The page rises into view each time it gains focus and its blocks fade in one after another.
 */
export function Screen({
  title,
  subtitle,
  action,
  hero,
  overlap = 0,
  children,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  hero?: ReactNode;
  overlap?: number;
  children: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const entrance = useFocusEntrance();
  const blocks = Children.toArray(children);
  return (
    <Animated.View style={[{ flex: 1, backgroundColor: c.background }, entrance]}>
      <ScrollView contentInsetAdjustmentBehavior="never" contentContainerStyle={{ paddingBottom: space.xl * 2 }}>
        {hero}
        <View
          style={{
            padding: space.lg,
            paddingTop: hero ? (overlap ? 0 : space.lg) : insets.top + space.lg,
            marginTop: hero ? -overlap : 0,
            gap: space.lg,
          }}>
          {title ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                {subtitle ? (
                  <AppText variant="caption" color="textSecondary">
                    {subtitle}
                  </AppText>
                ) : null}
                <AppText variant="largeTitle" accessibilityRole="header">
                  {title}
                </AppText>
              </View>
              {action}
            </View>
          ) : null}
          {blocks.map((child, i) => (
            // `gap` keeps fragments spaced like direct children.
            <PopIn key={isValidElement(child) && child.key != null ? child.key : i} index={i} style={{ gap: space.lg }}>
              {child}
            </PopIn>
          ))}
        </View>
      </ScrollView>
    </Animated.View>
  );
}

/** Colored header block with rounded bottom corners (Today). Pads for the status bar itself. */
export function HeroHeader({ children, bottomSpace = space.xl }: { children: ReactNode; bottomSpace?: number }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: c.header,
        paddingTop: insets.top + space.lg,
        paddingHorizontal: space.lg,
        paddingBottom: bottomSpace,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        gap: space.md,
      }}>
      {children}
    </View>
  );
}

type Tone = 'ai' | 'brand';

/** White card with a soft shadow; `tone` gives a soft tinted card instead. */
export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: Tone }) {
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  const bg = tone === 'ai' ? c.aiSoft : tone === 'brand' ? c.brandSoft : c.surface;
  return (
    <View
      style={[
        { backgroundColor: bg, borderRadius: radius.card, padding: space.lg, gap: space.sm },
        // Shadows don't show on dark backgrounds, so dark mode uses a hairline instead.
        !tone && (dark ? { borderWidth: StyleSheet.hairlineWidth, borderColor: c.border } : softShadow()),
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

/** Icon in a soft circle, e.g. in front of a list item. */
export function IconBubble({ icon, tone = 'brand', size = 40 }: { icon: IconName; tone?: Tone | 'solid'; size?: number }) {
  const c = useColors();
  const bg = tone === 'ai' ? c.aiSoft : tone === 'solid' ? c.brand : c.brandSoft;
  const fg = tone === 'ai' ? c.aiText : tone === 'solid' ? c.onBrand : c.brandText;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={fg} />
    </View>
  );
}

/** Round icon-only button (back, add, ask). `onHeader` styles it for the colored header. */
export function IconButton({
  icon,
  label,
  onPress,
  onHeader = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  onHeader?: boolean;
}) {
  const c = useColors();
  return (
    <Bouncy
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.92}
      style={[
        {
          width: minTouch,
          height: minTouch,
          borderRadius: minTouch / 2,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: onHeader ? hexAlpha(c.onHeader, 0.16) : c.surface,
        },
        !onHeader && softShadow(),
      ]}>
      <Ionicons name={icon} size={21} color={onHeader ? c.onHeader : c.text} />
    </Bouncy>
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
      hitSlop={(minTouch - 36) / 2}
      scaleTo={0.95}
      style={{
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: selected ? c.brand : c.surface,
        borderWidth: 1,
        borderColor: selected ? c.brand : c.border,
      }}>
      <AppText variant="caption" style={{ color: selected ? c.onBrand : c.text, fontWeight: selected ? '600' : '500' }}>
        {label}
      </AppText>
    </Bouncy>
  );
}

/** Pill button. `secondary` is outlined. An `icon` sits in a small circle before the label. */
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
  const off = disabled || !onPress;
  const bg = variant === 'brand' ? c.brand : variant === 'ai' ? c.ai : 'transparent';
  const fg = variant === 'brand' ? c.onBrand : variant === 'ai' ? c.onAi : c.brandText;
  return (
    <Bouncy
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: off }}
      style={{
        flex: 1,
        height: 52,
        borderRadius: radius.pill,
        flexDirection: 'row',
        gap: space.sm,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: space.lg,
        backgroundColor: bg,
        borderWidth: variant === 'secondary' ? 1.5 : 0,
        borderColor: c.brandText,
        opacity: off ? 0.45 : 1,
      }}>
      {icon ? (
        <View
          style={{
            width: 24,
            height: 24,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: variant === 'secondary' ? c.brandSoft : hexAlpha(fg, 0.18),
          }}>
          <Ionicons name={icon} size={15} color={fg} />
        </View>
      ) : null}
      <AppText variant="headline" style={{ color: fg }} numberOfLines={1}>
        {label}
      </AppText>
    </Bouncy>
  );
}

/** Thin rounded progress bar that fills smoothly. Announced as a progress bar with its value. */
export function ProgressBar({ value, label }: { value: number; label: string }) {
  const c = useColors();
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const clamped = Math.max(0, Math.min(1, value));
  useEffect(() => {
    p.set(still ? clamped : withSpring(clamped, springs.gentle));
  }, [clamped, still, p]);
  const fill = useAnimatedStyle(() => ({ width: `${Math.max(0, p.get()) * 100}%` }));
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ height: 8, borderRadius: radius.pill, backgroundColor: c.brandSoft, overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: c.brand }, fill]} />
    </View>
  );
}

/** Full-page "working on it" state. */
export function BusyScreen({ title, text, progress }: { title: string; text: string; progress?: number | null }) {
  const c = useColors();
  const entrance = useFocusEntrance();
  return (
    <Animated.View style={[{ flex: 1, justifyContent: 'center', padding: space.xl, backgroundColor: c.background }, entrance]}>
      <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xl }}>
        <ActivityIndicator size="large" color={c.brand} accessibilityLabel={title} />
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
  );
}
