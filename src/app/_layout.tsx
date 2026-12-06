import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { DB_NAME } from '@/config/app';
import { migrate } from '@/db/migrations';
import { getSettings } from '@/db/repo';
import { syncTasks } from '@/services/care/tasks';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { useColors } from '@/theme';

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.brand, background: c.background, card: c.background, text: c.text, border: c.border },
  };

  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={migrate}>
      <ThemeProvider value={navTheme}>
        <AppStack />
      </ThemeProvider>
    </SQLiteProvider>
  );
}

function AppStack() {
  const db = useSQLiteContext();
  const [ready, setReady] = useState(false);
  const onboarded = useAppStore((s) => s.settings.onboardingDone);

  useEffect(() => {
    // Load settings, create today's tasks and re-plan reminders on launch and whenever the app comes back.
    const refresh = async () => {
      useAppStore.getState().setSettings(await getSettings(db));
      await syncTasks(db, toDayKey(new Date()));
      await afterChange(db);
    };
    refresh().finally(() => setReady(true));
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [db]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerBackTitle: 'Back' }}>
      <Stack.Protected guard={onboarded}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="plant/[id]" options={{ title: '' }} />
        <Stack.Screen name="check-in/[plantId]" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      </Stack.Protected>
      <Stack.Protected guard={!onboarded}>
        <Stack.Screen name="onboarding" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="add-plant" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
