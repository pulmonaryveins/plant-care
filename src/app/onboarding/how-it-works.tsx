import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, Card, IconBubble, PrimaryButton, Screen } from '@/components/ui';
import { space } from '@/theme';

const STEPS = [
  { icon: 'camera', title: 'Snap your plant', text: 'The app recognises it and makes a care plan.' },
  { icon: 'checkmark-circle', title: 'One simple task a day', text: 'One reminder tells you what to do. Tap to mark it done.' },
  { icon: 'pulse', title: 'Quick photo check-ins', text: 'Now and then, two photos let the app spot problems early.' },
] as const;

export default function HowItWorks() {
  return (
    <Screen title="How it works">
      {STEPS.map((s, i) => (
        <Card key={s.title} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <IconBubble icon={s.icon} size={52} tone={i === 1 ? 'sun' : i === 2 ? 'ai' : 'brand'} />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline">
              {i + 1}. {s.title}
            </AppText>
            <AppText color="textSecondary">{s.text}</AppText>
          </View>
        </Card>
      ))}
      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Continue" onPress={() => router.push('/onboarding/permissions')} />
      </View>
    </Screen>
  );
}
