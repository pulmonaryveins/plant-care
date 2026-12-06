import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { useColorScheme, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAppStore } from '@/store/app';
import { radius, softShadow, type as typeScale, useColors } from '@/theme';

type IconName = keyof typeof Ionicons.glyphMap;

const TABS: { name: string; title: string; icon: IconName; iconActive: IconName }[] = [
  { name: 'index', title: 'Today', icon: 'home-outline', iconActive: 'home' },
  { name: 'garden', title: 'Garden', icon: 'leaf-outline', iconActive: 'leaf' },
  { name: 'check-in', title: 'Check-in', icon: 'camera-outline', iconActive: 'camera' },
  { name: 'ask', title: 'Ask', icon: 'chatbubble-ellipses-outline', iconActive: 'chatbubble-ellipses' },
  { name: 'settings', title: 'Settings', icon: 'settings-outline', iconActive: 'settings' },
];

/** Floating pill tab bar; the active tab's icon sits in a soft green pill. */
export default function TabsLayout() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const dark = useColorScheme() === 'dark';
  const onboarded = useAppStore((s) => s.settings.onboardingDone);
  if (!onboarded) return <Redirect href="/onboarding/welcome" />;
  return (
    <Tabs
      safeAreaInsets={{ bottom: 0 }}
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: c.brandText,
        tabBarInactiveTintColor: c.textSecondary,
        tabBarLabelStyle: { fontFamily: typeScale.caption.fontFamily, fontSize: 11, fontWeight: '600', marginTop: 2 },
        tabBarItemStyle: { paddingVertical: 8 },
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopWidth: 0,
          height: 68,
          marginHorizontal: 16,
          marginBottom: Math.max(insets.bottom, 12),
          borderRadius: radius.pill,
          ...(dark ? { borderWidth: 1, borderColor: c.border } : softShadow(2)),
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
