import { Redirect, Stack } from 'expo-router';

import { useAppStore } from '@/store/app';

export default function OnboardingLayout() {
  const onboarded = useAppStore((s) => s.settings.onboardingDone);
  if (onboarded) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
