import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText, PrimaryButton, Screen } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { getSettings } from '@/db/repo';
import { wipeAllData } from '@/db/reset';
import { loadSampleData } from '@/db/sampleData';
import { toDayKey } from '@/services/scheduling/dates';
import { saveSetting, useAppStore } from '@/store/app';
import { glass, hexAlpha, space, useColors } from '@/theme';

export default function Welcome() {
  const db = useSQLiteContext();
  const c = useColors();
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
      <View style={{ alignItems: 'center', paddingTop: space.lg }}>
        {/* Plant on a frosted glass disc with a soft green halo. Shrinks on narrow phones. */}
        <View
          style={[
            glass(c),
            { width: '78%', maxWidth: 260, aspectRatio: 1, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
          ]}>
          <View style={{ width: '86%', aspectRatio: 1, borderRadius: 999, backgroundColor: hexAlpha(c.brandSoft, 0.55), alignItems: 'center', justifyContent: 'center' }}>
            <Image
              source={require('@/assets/plants/orchid.svg')}
              style={{ width: '90%', height: '90%' }}
              accessibilityIgnoresInvertColors
            />
          </View>
        </View>
      </View>
      <View style={{ alignItems: 'center', gap: space.sm }}>
        <AppText variant="largeTitle" color="brandText" style={{ fontSize: 36, lineHeight: 42, letterSpacing: -0.8 }}>
          {APP_NAME}
        </AppText>
        <AppText variant="title" accessibilityRole="header" style={{ textAlign: 'center', fontSize: 24, lineHeight: 30, fontWeight: '700' }}>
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
