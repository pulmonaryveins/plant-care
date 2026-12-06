import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSequence, withSpring, withTiming } from 'react-native-reanimated';

import { useAppStore } from '@/store/app';
import { LIP, softShadow, springs, type as typeScale, useColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName; raised?: boolean }[] = [
  { name: 'index', title: 'Today', icon: 'sunny-outline', iconActive: 'sunny' },
  { name: 'garden', title: 'Garden', icon: 'leaf-outline', iconActive: 'leaf' },
  { name: 'check-in', title: 'Check-in', icon: 'camera-outline', iconActive: 'camera', raised: true },
  { name: 'ask', title: 'Ask', icon: 'chatbubbles-outline', iconActive: 'chatbubbles' },
  { name: 'settings', title: 'Settings', icon: 'settings-outline', iconActive: 'settings' },
];

/** Tab icon that hops when its tab is chosen. */
function HopIcon({ name, color, size, focused }: { name: IconName; color: string; size: number; focused: boolean }) {
  const still = useReducedMotion();
  const y = useSharedValue(0);
  const s = useSharedValue(1);
  useEffect(() => {
    if (!focused || still) return;
    y.set(withSequence(withTiming(-7, { duration: 130 }), withSpring(0, springs.pop)));
    s.set(withSequence(withTiming(1.2, { duration: 130 }), withSpring(1, springs.pop)));
  }, [focused, still, y, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { scale: s.get() }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name={name} size={size} color={color} />
    </Animated.View>
  );
}

export default function TabsLayout() {
  const c = useColors();
  const onboarded = useAppStore((s) => s.settings.onboardingDone);
  if (!onboarded) return <Redirect href="/onboarding/welcome" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brandText,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarLabelStyle: { fontFamily: typeScale.caption.fontFamily, fontSize: 11, fontWeight: '800' },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopWidth: 0,
          borderTopLeftRadius: 26,
          borderTopRightRadius: 26,
          height: undefined,
          paddingTop: 6,
          ...softShadow(c.text, 1.4),
        },
        sceneStyle: { backgroundColor: c.background },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size, focused }) =>
              t.raised ? (
                <RaisedIcon focused={focused} name={focused ? t.iconActive : t.icon} />
              ) : (
                <HopIcon name={focused ? t.iconActive : t.icon} size={size} color={color as string} focused={focused} />
              ),
          }}
        />
      ))}
    </Tabs>
  );
}

/** The middle "camera" tab: a big round game button that sits above the bar. */
function RaisedIcon({ name, focused }: { name: IconName; focused: boolean }) {
  const c = useColors();
  const still = useReducedMotion();
  const s = useSharedValue(1);
  useEffect(() => {
    if (!focused || still) return;
    s.set(withSequence(withTiming(1.15, { duration: 130 }), withSpring(1, springs.pop)));
  }, [focused, still, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }));
  return (
    <View style={{ marginTop: -26 }}>
      <Animated.View
        style={[
          {
            width: 58,
            height: 58,
            borderRadius: 29,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: c.brand,
            borderWidth: 4,
            borderColor: c.surface,
            borderBottomWidth: 4 + LIP,
            borderBottomColor: c.brandLip,
          },
          softShadow(c.brand, 1.6),
          style,
        ]}>
        <Ionicons name={name} size={26} color={c.onBrand} />
      </Animated.View>
    </View>
  );
}
