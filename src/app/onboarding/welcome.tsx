import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { AppMark, WelcomeHero } from '@/components/onboarding';
import { AppText, PrimaryButton, Screen } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { getSettings } from '@/db/repo';
import { wipeAllData } from '@/db/reset';
import { loadSampleData } from '@/db/sampleData';
import { toDayKey } from '@/services/scheduling/dates';
import { saveSetting, useAppStore } from '@/store/app';
import { space } from '@/theme';

export default function Welcome() {
  const db = useSQLiteContext();
  const [busy, setBusy] = useState(false);

  const explore = async () => {
    setBusy(true);
    await wipeAllData(db);
    await loadSampleData(db, toDayKey(new Date()));
    useAppStore.getState().setSettings(await getSettings(db));
    await saveSetting(db, 'onboardingDone', true);
  };

  return (
    <Screen>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, alignSelf: 'center' }}>
        <AppMark size={36} />
        <AppText variant="title" style={{ fontWeight: '700' }}>
          {APP_NAME}
        </AppText>
      </View>
      <WelcomeHero />
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <AppText variant="title" accessibilityRole="header" style={{ textAlign: 'center', fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.5 }}>
          Keep your plants alive, even when you forget
        </AppText>
        <AppText color="textSecondary" style={{ textAlign: 'center' }}>
          Take a photo, get one simple task a day. Everything stays on this iPhone.
        </AppText>
      </View>
      <View style={{ gap: space.md, paddingTop: space.sm }}>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Get started" onPress={() => router.push('/onboarding/how-it-works')} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Explore with sample plants" variant="secondary" onPress={explore} disabled={busy} />
        </View>
      </View>
    </Screen>
  );
}
