import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardOpen } from '@/services/keyboard';
import { useAppStore } from '@/store/app';
import { glass, minTouch, useColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;
type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

// Five tabs. The Check-in picker (check-in.tsx) stays a route without a button: Today's Check-in tile,
// "Photo check-ins due" and each plant's "Take photos" lead there.
const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'home-outline', iconActive: 'home' },
  { name: 'garden', title: 'Garden', icon: 'leaf-outline', iconActive: 'leaf' },
  { name: 'calendar', title: 'Calendar', icon: 'calendar-outline', iconActive: 'calendar' },
  { name: 'ask', title: 'Ask', icon: 'chatbubble-ellipses-outline', iconActive: 'chatbubble-ellipses' },
  { name: 'settings', title: 'Settings', icon: 'settings-outline', iconActive: 'settings' },
];

const GAP = 4;
const PAD = 4;
/** Every button is the minimum touch size: a compact pill that fits even 320px screens. */
const size = minTouch;

/**
 * Compact floating pill with round icon buttons, centred above the home indicator.
 */
function GlassTabBar({ state, emitter, navigateToTab }: TabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const still = useReducedMotion();
  const keyboardOpen = useKeyboardOpen();
  // Hidden while typing (it would sit between the field and the keyboard) and on Ask, which is a full-screen
  // chat with its own back arrow.
  if (keyboardOpen || state.routes[state.index]?.name === 'ask') return null;
  return (
    <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: Math.max(insets.bottom, 12), alignItems: 'center' }}>
      <View
        accessibilityRole="tablist"
        style={[glass(c, true), { flexDirection: 'row', gap: GAP, padding: PAD, borderRadius: size / 2 + PAD }]}>
        {state.routes.map((route, i) => {
          const tab = TABS.find((t) => t.name === route.name);
          if (!tab) return null;
          const focused = state.index === i;
          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityLabel={tab.title}
              aria-selected={focused}
              style={({ pressed }) => [
                {
                  width: size,
                  height: size,
                  borderRadius: size / 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? c.brand : 'transparent',
                  transform: [{ scale: pressed && !still ? 0.92 : 1 }],
                },
              ]}>
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={22} color={focused ? c.onBrand : c.text} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  const onboarded = useAppStore((s) => s.settings.onboardingDone);
  if (!onboarded) return <Redirect href="/onboarding/welcome" />;
  return (
    <Tabs
      tabBar={(props) => <GlassTabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: c.background } }}>
      {TABS.map((t) => (
        <Tabs.Screen key={t.name} name={t.name} options={{ title: t.title }} />
      ))}
      {/* Reachable by link, no nav button (GlassTabBar only draws TABS). */}
      <Tabs.Screen name="check-in" options={{ title: 'Check-in' }} />
    </Tabs>
  );
}
