import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { SQLiteProvider, type SQLiteDatabase } from 'expo-sqlite';
import { useColorScheme } from 'react-native';

import { DB_NAME } from '@/config/app';
import { migrate } from '@/db/migrations';
import { loadSampleData } from '@/db/sampleData';
import { toDayKey } from '@/services/scheduling/dates';
import { useColors } from '@/theme';

async function initDb(db: SQLiteDatabase) {
  await migrate(db);
  // ponytail: Phase 1 demo seeds sample plants on first launch; Phase 2 onboarding replaces this with a choice.
  const row = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM plants');
  if (row?.n === 0) await loadSampleData(db, toDayKey(new Date()));
}

export default function RootLayout() {
  const scheme = useColorScheme();
  const c = useColors();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: c.brand, background: c.background, card: c.background, text: c.text, border: c.border },
  };

  return (
    <SQLiteProvider databaseName={DB_NAME} onInit={initDb}>
      <ThemeProvider value={navTheme}>
        <Stack>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="plant/[id]" options={{ title: '', headerBackTitle: 'Back', headerShadowVisible: false }} />
        </Stack>
      </ThemeProvider>
    </SQLiteProvider>
  );
}
