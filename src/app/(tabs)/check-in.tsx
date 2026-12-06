import { AppText, Card, Screen } from '@/components/ui';

// ponytail: placeholder; plant picker + guided camera arrive in Phase 3.
export default function CheckInScreen() {
  return (
    <Screen title="Check-in">
      <Card>
        <AppText variant="headline">Photo check-ins are coming soon</AppText>
        <AppText color="textSecondary">
          Take two photos of a plant and the app will check its health, right here on your iPhone.
        </AppText>
      </Card>
    </Screen>
  );
}
