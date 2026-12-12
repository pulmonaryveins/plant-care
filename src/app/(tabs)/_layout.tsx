import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/app';
import { lip, radius, type as typeScale, useColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'home-outline', iconActive: 'home' },
  { name: 'garden', title: 'Garden', icon: 'leaf-outline', iconActive: 'leaf' },
  { name: 'check-in', title: 'Check-in', icon: 'camera-outline', iconActive: 'camera' },
  { name: 'ask', title: 'Ask', icon: 'chatbubble-ellipses-outline', iconActive: 'chatbubble-ellipses' },
  { name: 'settings', title: 'Settings', icon: 'settings-outline', iconActive: 'settings' },
];

/** Floating chunky pill tab bar (darker bottom lip); the active tab's icon sits in a soft green pill. */
export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const onboarded = useAppStore((s) => s.settings.onboardingDone);
  if (!onboarded) return <Redirect href="/onboarding/welcome" />;
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brandText,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarLabelStyle: { fontFamily: typeScale.caption.fontFamily, fontSize: 11, fontWeight: '700', marginTop: 2 },
        tabBarItemStyle: { paddingVertical: 8 },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopWidth: 0,
          height: 74,
          marginHorizontal: 16,
          marginBottom: Math.max(insets.bottom, 12),
          borderRadius: radius.pill,
          borderWidth: 1.5,
          borderColor: c.border,
          borderBottomWidth: lip,
          borderBottomColor: c.edge,
        },
        sceneStyle: { backgroundColor: c.background },
      }}>
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, focused }) => (
              <View
                style={{
                  width: 52,
                  height: 30,
                  borderRadius: 15,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: focused ? c.brandSoft : 'transparent',
                }}>
                <Ionicons name={focused ? t.iconActive : t.icon} size={21} color={color as string} />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
