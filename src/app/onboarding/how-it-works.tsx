import { router } from 'expo-router';
import { View } from 'react-native';

import { OnboardingProgress, StepPicture } from '@/components/onboarding';
import { AppText, Card, PrimaryButton, Screen } from '@/components/ui';
import { space, useColors } from '@/theme';

const STEPS = [
  { picture: 'snap', title: 'Snap your plant', text: 'The app recognises it and makes a care plan.' },
  { picture: 'task', title: 'One simple task a day', text: 'One reminder tells you what to do. Tap to mark it done.' },
  { picture: 'check', title: 'Quick photo check-ins', text: 'Now and then, two photos let the app spot problems early.' },
] as const;

export default function HowItWorks() {
  const c = useColors();
  return (
    <Screen title="How it works" subtitle="Three things, and the app does the thinking.">
      <OnboardingProgress step={1} />
      {STEPS.map((s, i) => (
        <Card key={s.title} style={{ gap: space.md }}>
          <StepPicture kind={s.picture} />
          <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
            <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center', marginTop: 1 }}>
              <AppText style={{ color: c.onBrand, fontWeight: '700', fontSize: 14, lineHeight: 18 }}>{i + 1}</AppText>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="headline">{s.title}</AppText>
              <AppText color="textSecondary">{s.text}</AppText>
            </View>
          </View>
        </Card>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Continue" onPress={() => router.push('/onboarding/permissions')} />
      </View>
    </Screen>
  );
}
