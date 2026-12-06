import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { AppText, Card, PrimaryButton, Screen } from '@/components/ui';
import { radius, space, useColors } from '@/theme';

const STEPS = [
  { icon: 'camera-outline', title: 'Snap your plant', text: 'The app recognises it and makes a care plan.' },
  { icon: 'checkmark-circle-outline', title: 'One simple task a day', text: 'One reminder tells you what to do. Tap to mark it done.' },
  { icon: 'pulse-outline', title: 'Quick photo check-ins', text: 'Now and then, two photos let the app spot problems early.' },
] as const;

export default function HowItWorks() {
  const c = useColors();
  return (
    <Screen title="How it works">
      {STEPS.map((s, i) => (
        <Card key={s.title} style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <View style={{ width: 44, height: 44, borderRadius: radius.pill, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={s.icon} size={22} color={c.brandText} />
          </View>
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
