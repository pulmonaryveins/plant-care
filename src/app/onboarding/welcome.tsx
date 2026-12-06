import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { Sway } from '@/components/motion';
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
      <View style={{ alignItems: 'center', paddingTop: space.xl }}>
        <Sway degrees={3}>
          <Image
            source={require('@/assets/plants/orchid.svg')}
            style={{ width: 220, height: 220 }}
            accessibilityIgnoresInvertColors
          />
        </Sway>
      </View>
      <AppText variant="caption" color="brandText" style={{ fontWeight: '900', letterSpacing: 1.5 }}>
        {APP_NAME.toUpperCase()}
      </AppText>
      <AppText variant="largeTitle" accessibilityRole="header">
        Keep your plants alive, even when you forget
      </AppText>
      <AppText color="textSecondary">
        Take a photo, get one simple task a day. Everything stays on this iPhone.
      </AppText>
      <View style={{ gap: space.md, paddingTop: space.lg }}>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Get started" icon="play" onPress={() => router.push('/onboarding/how-it-works')} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Explore with sample plants" icon="leaf" variant="secondary" onPress={explore} disabled={busy} />
        </View>
      </View>
    </Screen>
  );
}
