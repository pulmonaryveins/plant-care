import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, Platform, View } from 'react-native';

import { Backdrop } from '@/components/Backdrop';
import { SplashIntro } from '@/components/SplashIntro';
import { AppText, Card, IconBubble, PrimaryButton } from '@/components/ui';
import { APP_NAME, DB_NAME } from '@/config/app';
import { migrate } from '@/db/migrations';
import { getSettings } from '@/db/repo';
import { syncTasks } from '@/services/care/tasks';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { space, useColors, useIsDark } from '@/theme';

export default function RootLayout() {
  const dark = useIsDark();
  const c = useColors();
  const base = dark ? DarkTheme : DefaultTheme;
  useEffect(() => {
    // Web: the page behind the app (overscroll, Safari bars) and native form controls follow light/dark too.
    if (Platform.OS !== 'web') return;
    document.documentElement.style.backgroundColor = c.background;
    document.documentElement.style.colorScheme = dark ? 'dark' : 'light';
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute('content', c.background));
  }, [dark, c.background]);
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.brand, background: c.background, card: c.background, text: c.text, border: c.border },
  };

  return (
    <ThemeProvider value={navTheme}>
      <View style={{ flex: 1, backgroundColor: c.background }}>
        <Database>
          <AppStack />
        </Database>
        <SplashIntro />
      </View>
    </ThemeProvider>
  );
}

const MAX_OPEN_ATTEMPTS = 6;

/**
 * Opens SQLite, retrying briefly. On web only one tab can hold the database file:
 * right after a reload the old page may still hold it for a moment.
 */
function Database({ children }: { children: ReactNode }) {
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <View style={{ flex: 1 }}>
        <Backdrop />
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, width: '100%', maxWidth: 520, alignSelf: 'center' }}>
          <Card style={{ gap: space.md, paddingVertical: space.xl }}>
            <IconBubble icon="albums-outline" size={52} />
            <AppText variant="title">{APP_NAME} is open somewhere else</AppText>
            <AppText color="textSecondary">Close other {APP_NAME} tabs or windows, then try again.</AppText>
            <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
              <PrimaryButton
                label="Try again"
                onPress={() => {
                  setFailed(false);
                  setAttempt((a) => a + 1);
                }}
              />
            </View>
          </Card>
        </View>
      </View>
    );
  }

  return (
    <SQLiteProvider
      key={attempt}
      databaseName={DB_NAME}
      onInit={migrate}
      onError={(e) => {
        console.warn('Opening the database failed', e);
        if ((attempt + 1) % MAX_OPEN_ATTEMPTS === 0) setFailed(true);
        else setTimeout(() => setAttempt((a) => a + 1), 400);
      }}>
      {children}
    </SQLiteProvider>
  );
}

function AppStack() {
  const db = useSQLiteContext();
  const c = useColors();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Load settings, create today's tasks and re-plan reminders on launch and whenever the app comes back.
    const refresh = async () => {
      useAppStore.getState().setSettings(await getSettings(db));
      await syncTasks(db, toDayKey(new Date()));
      await afterChange(db);
    };
    refresh().finally(() => {
      setReady(true);
      useAppStore.getState().setLaunched();
    });
    // Web: ask the browser not to evict our database and photos under storage pressure.
    if (Platform.OS === 'web') void navigator.storage?.persist?.();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && refresh());
    return () => sub.remove();
  }, [db]);

  if (!ready) return null;

  return (
    // Native: slide between pages. Web has no native stack animations; each page's own entrance (Screen) plays instead.
    <Stack
      screenOptions={{
        headerShadowVisible: false,
        headerBackTitle: 'Back',
        headerTintColor: c.brandText,
        animation: 'slide_from_right',
        contentStyle: { backgroundColor: c.background },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ headerShown: false, animation: 'fade' }} />
      <Stack.Screen name="plant/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="calendar" options={{ headerShown: false }} />
      <Stack.Screen name="check-in/[plantId]" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
      <Stack.Screen name="add-plant" options={{ headerShown: false, presentation: 'fullScreenModal' }} />
    </Stack>
  );
}
