import { AppText, Card, Screen } from '@/components/ui';

// ponytail: placeholder; chat assistant arrives in Phase 5.
export default function AskScreen() {
  return (
    <Screen title="Ask">
      <Card tone="ai">
        <AppText variant="headline" color="aiText">
          Your plant assistant is coming soon
        </AppText>
        <AppText color="aiText">Ask anything about your plants. Answers are worked out on your iPhone.</AppText>
      </Card>
    </Screen>
  );
}
