import type { ReactNode } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, Text, View, type TextProps, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { minTouch, radius, space, type, useColors, type Colors, type TypeVariant } from '@/theme';

type ColorKey = { [K in keyof Colors]: K }[keyof Colors];

export function AppText({
  variant = 'body',
  color = 'text',
  style,
  ...rest
}: TextProps & { variant?: TypeVariant; color?: ColorKey }) {
  const c = useColors();
  return <Text {...rest} style={[type[variant], { color: c[color] }, style]} />;
}

/** Scrolling page with large title; content clears the status bar and the native tab bar. */
export function Screen({ title, subtitle, children }: { title?: string; subtitle?: string; children: ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    // Native: iOS "automatic" insets cover the status bar. Web: pad for the notch ourselves.
    <ScrollView
      style={{ backgroundColor: c.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ padding: space.lg, paddingTop: Platform.OS === 'web' ? insets.top + space.xl : space.lg, gap: space.lg }}>
      {title ? (
        <View style={{ gap: space.xs }}>
          {subtitle ? <AppText variant="caption" color="textSecondary">{subtitle}</AppText> : null}
          <AppText variant="largeTitle" accessibilityRole="header">
            {title}
          </AppText>
        </View>
      ) : null}
      {children}
    </ScrollView>
  );
}

export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: 'ai' | 'brand' }) {
  const c = useColors();
  const bg = tone === 'ai' ? c.aiSoft : tone === 'brand' ? c.brandSoft : c.surface;
  return (
    <View
      style={[
        { backgroundColor: bg, borderRadius: radius.card, padding: space.lg, gap: space.sm },
        !tone && { borderWidth: StyleSheet.hairlineWidth, borderColor: c.border },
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
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled: !onPress }}
      hitSlop={(minTouch - 36) / 2}
      style={{
        minHeight: 36,
        justifyContent: 'center',
        paddingHorizontal: space.lg,
        borderRadius: radius.pill,
        backgroundColor: selected ? c.brand : c.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: selected ? c.brand : c.border,
      }}>
      <AppText variant="caption" style={{ color: selected ? c.onBrand : c.text, fontWeight: '600' }}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function PrimaryButton({
  label,
  onPress,
  variant = 'brand',
  disabled = false,
  accessibilityHint,
}: {
  label: string;
  onPress?: () => void;
  variant?: 'brand' | 'ai' | 'secondary';
  disabled?: boolean;
  accessibilityHint?: string;
}) {
  const c = useColors();
  const bg = variant === 'brand' ? c.brand : variant === 'ai' ? c.ai : c.surface;
  const fg = variant === 'secondary' ? c.text : c.onBrand;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || !onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || !onPress }}
      style={({ pressed }) => ({
        flex: 1,
        height: 52,
        borderRadius: radius.card,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: bg,
        borderWidth: variant === 'secondary' ? 1 : 0,
        borderColor: c.border,
        opacity: disabled || !onPress ? 0.45 : pressed ? 0.8 : 1,
      })}>
      <AppText variant="headline" style={{ color: fg }}>
        {label}
      </AppText>
    </Pressable>
  );
}
