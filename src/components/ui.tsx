import Ionicons from '@expo/vector-icons/Ionicons';
import { useSegments } from 'expo-router';
import { Children, isValidElement, useEffect, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View, type TextProps, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { glass, glow, hexAlpha, minTouch, radius, space, springs, TAB_BAR_SPACE, type, useColors, type Colors, type TypeVariant } from '@/theme';
import { Backdrop } from './Backdrop';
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
 * Scrolling page over the glowing backdrop. Either a title row (title, subtitle, optional `action` on the right)
 * or a full-width `hero`. Content keeps clear of the floating tab bar. The page rises into view on focus
 * and its blocks fade in one after another. Content is capped at a phone-friendly width on wide screens.
 */
export function Screen({
  title,
  subtitle,
  action,
  hero,
  children,
}: {
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  hero?: ReactNode;
  children: ReactNode;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const entrance = useFocusEntrance();
  const blocks = Children.toArray(children);
  // Only tab pages have the floating nav to scroll clear of.
  const inTabs = useSegments()[0] === '(tabs)';
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <Animated.View style={[{ flex: 1 }, entrance]}>
        <ScrollView
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{ paddingBottom: (inTabs ? TAB_BAR_SPACE : space.xl) + insets.bottom, width: '100%', maxWidth: 640, alignSelf: 'center' }}>
          {hero}
          <View style={{ padding: space.lg, paddingTop: hero ? space.lg : insets.top + space.lg, gap: space.lg }}>
            {title ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ flex: 1, gap: 2 }}>
                  {subtitle ? (
                    <AppText variant="caption" color="textSecondary">
                      {subtitle}
                    </AppText>
                  ) : null}
                  <AppText variant="largeTitle" accessibilityRole="header" aria-level={1}>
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
    </View>
  );
}

type Tone = 'ai' | 'brand';

/** Frosted glass card; `tone` tints it softly. */
export function Card({ children, style, tone }: { children: ReactNode; style?: ViewStyle; tone?: Tone }) {
  const c = useColors();
  const tint = tone === 'ai' ? hexAlpha(c.aiSoft, 0.85) : tone === 'brand' ? hexAlpha(c.brandSoft, 0.85) : undefined;
  return (
    <View style={[glass(c), { borderRadius: radius.card, padding: space.lg, gap: space.sm }, tint ? { backgroundColor: tint } : null, style]}>
      {children}
    </View>
  );
}

export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <AppText variant="headline" accessibilityRole="header" aria-level={2}>
      {children}
    </AppText>
  );
}

type BubbleTone = Tone | 'water' | 'watch' | 'attention' | 'solid';

/** Icon in a soft circle, e.g. in front of a list item. */
export function IconBubble({ icon, tone = 'brand', size = 40 }: { icon: IconName; tone?: BubbleTone; size?: number }) {
  const c = useColors();
  const [bg, fg] = {
    brand: [c.brandSoft, c.brandText],
    ai: [c.aiSoft, c.aiText],
    water: [c.waterSoft, c.waterText],
    watch: [c.watchSoft, c.watchText],
    attention: [c.attentionSoft, c.attentionText],
    solid: [c.brand, c.onBrand],
  }[tone];
  return (
    <View aria-hidden style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name={icon} size={Math.round(size * 0.48)} color={fg} />
    </View>
  );
}

/** Small icon + text pill (status, tags). Icon and words, so meaning never rests on color alone. */
export function Pill({ icon, text, fg, bg }: { icon: IconName; text: string; fg: string; bg: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%', gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: bg }}>
      <Ionicons name={icon} size={13} color={fg} />
      <AppText variant="caption" numberOfLines={1} style={{ flexShrink: 1, color: fg, fontWeight: '600' }}>
        {text}
      </AppText>
    </View>
  );
}

/** Round glass icon-only button (back, add, ask). `solid` = bright brand circle; `strong` = denser glass for use over photos. */
export function IconButton({
  icon,
  label,
  onPress,
  solid = false,
  strong = false,
  size = minTouch,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  solid?: boolean;
  strong?: boolean;
  size?: number;
}) {
  const c = useColors();
  return (
    <Bouncy
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      scaleTo={0.92}
      style={[
        solid ? [{ backgroundColor: c.brand }, glow(c)] : glass(c, strong),
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' },
      ]}>
      <Ionicons name={icon} size={Math.round(size * 0.46)} color={solid ? c.onBrand : c.text} />
    </Bouncy>
  );
}

/**
 * Pill chip. `kind` says what it is to screen readers: 'radio' (one choice of several), 'checkbox' (toggle),
 * or a plain 'button' (an action). Selected chips also show a checkmark, so selection is not color alone.
 */
export function Chip({
  label,
  selected = false,
  onPress,
  accessibilityLabel,
  icon,
  kind = 'button',
}: {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  icon?: IconName;
  kind?: 'button' | 'radio' | 'checkbox';
}) {
  const c = useColors();
  const shownIcon = selected && kind !== 'button' ? 'checkmark' : icon;
  return (
    <Bouncy
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={kind}
      accessibilityLabel={accessibilityLabel ?? label}
      aria-checked={kind === 'button' ? undefined : selected}
      aria-selected={kind === 'button' ? selected : undefined}
      aria-disabled={!onPress}
      scaleTo={0.95}
      style={[
        selected ? { backgroundColor: c.brand, borderWidth: 1, borderColor: c.brand } : glass(c),
        { minHeight: minTouch, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.lg, borderRadius: radius.pill },
      ]}>
      {shownIcon ? <Ionicons name={shownIcon} size={15} color={selected ? c.onBrand : c.textSecondary} /> : null}
      <AppText variant="caption" style={{ color: selected ? c.onBrand : c.text, fontWeight: '600' }}>
        {label}
      </AppText>
    </Bouncy>
  );
}

/** Pill button. Brand is bright green with dark text and a soft glow; `secondary` is glass. */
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
  const fg = variant === 'brand' ? c.onBrand : variant === 'ai' ? c.onAi : c.text;
  const look: ViewStyle | ViewStyle[] =
    variant === 'brand' ? [{ backgroundColor: c.brand }, off ? {} : glow(c)] : variant === 'ai' ? { backgroundColor: c.ai } : glass(c);
  return (
    <Bouncy
      onPress={onPress}
      disabled={off}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      aria-disabled={off}
      style={[
        look,
        {
          flex: 1,
          minHeight: 52,
          paddingVertical: space.sm,
          borderRadius: radius.pill,
          flexDirection: 'row',
          gap: space.sm,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: space.lg,
          opacity: off ? 0.45 : 1,
        },
      ]}>
      {icon ? <Ionicons name={icon} size={19} color={fg} /> : null}
      <AppText variant="headline" style={{ color: fg, textAlign: 'center', flexShrink: 1 }} numberOfLines={2}>
        {label}
      </AppText>
    </Bouncy>
  );
}

/** Small glass tile with an icon, a big value and a label (stats, results). */
export function StatTile({ icon, value, label, tone = 'brand' }: { icon: IconName; value: string; label: string; tone?: 'brand' | 'water' | 'ai' | 'watch' | 'attention' }) {
  const c = useColors();
  const fg = { brand: c.brandText, water: c.waterText, ai: c.aiText, watch: c.watchText, attention: c.attentionText }[tone];
  const bg = { brand: c.brandSoft, water: c.waterSoft, ai: c.aiSoft, watch: c.watchSoft, attention: c.attentionSoft }[tone];
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[glass(c), { flex: 1, minWidth: 0, borderRadius: 20, padding: space.md, gap: space.sm }]}>
      <View aria-hidden style={{ alignSelf: 'flex-end', width: 32, height: 32, borderRadius: 16, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name={icon} size={17} color={fg} />
      </View>
      <View>
        <AppText variant="title" numberOfLines={2}>
          {value}
        </AppText>
        <AppText variant="caption" color="textSecondary" numberOfLines={2}>
          {label}
        </AppText>
      </View>
    </View>
  );
}

/** Rounded progress bar that fills smoothly. Announced as a progress bar with its value. */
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
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped * 100)}
      style={{ height: 10, borderRadius: radius.pill, backgroundColor: hexAlpha(c.textSecondary, 0.18), overflow: 'hidden' }}>
      <Animated.View style={[{ height: '100%', borderRadius: radius.pill, backgroundColor: c.brand }, fill]} />
    </View>
  );
}

/** Full-page "working on it" state. */
export function BusyScreen({ title, text, progress }: { title: string; text: string; progress?: number | null }) {
  const c = useColors();
  const entrance = useFocusEntrance();
  return (
    <View style={{ flex: 1, backgroundColor: c.background }}>
      <Backdrop />
      <Animated.View style={[{ flex: 1, justifyContent: 'center', padding: space.xl, width: '100%', maxWidth: 520, alignSelf: 'center' }, entrance]}>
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
    </View>
  );
}

/** Plain pressable row inside a card (settings rows, lists): full-width touch target. */
export function Row({ children, onPress, accessibilityLabel }: { children: ReactNode; onPress: () => void; accessibilityLabel: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52, opacity: pressed ? 0.6 : 1 })}>
      {children}
    </Pressable>
  );
}
