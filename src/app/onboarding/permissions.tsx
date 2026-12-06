import Ionicons from '@expo/vector-icons/Ionicons';
import { useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { AppText, Card, Chip, PrimaryButton, Screen } from '@/components/ui';
import { DIGEST_TIMES } from '@/config/app';
import { openCalendarReminder, usesCalendarReminder } from '@/services/notifications/calendar';
import { requestNotificationPermission } from '@/services/notifications/schedule';
import { saveSetting, useAppStore } from '@/store/app';
import { space, useColors } from '@/theme';

export default function Permissions() {
  const db = useSQLiteContext();
  const [camera, requestCamera] = useCameraPermissions();
  const settings = useAppStore((s) => s.settings);

  const allowCamera = async () => {
    const r = await requestCamera();
    await saveSetting(db, 'cameraAllowed', r.granted);
  };
  const allowNotifications = async () => {
    await saveSetting(db, 'notificationsAllowed', await requestNotificationPermission());
  };

  return (
    <Screen title={usesCalendarReminder ? 'Daily reminder' : 'Two quick permissions'}>
      {/* Web: Safari asks for the camera itself the first time it is used. */}
      {usesCalendarReminder ? null : (
        <Card>
          <Row
            icon="camera-outline"
            title="Camera"
            text="To recognise your plants and check their health. Photos stay on this iPhone."
          />
          <View style={{ flexDirection: 'row' }}>
            <PrimaryButton
              label={camera?.granted ? 'Camera allowed' : 'Allow camera'}
              variant={camera?.granted ? 'secondary' : 'brand'}
              onPress={camera?.granted ? undefined : allowCamera}
            />
          </View>
        </Card>
      )}
      <Card>
        <Row
          icon="notifications-outline"
          title="Daily reminder"
          text={
            usesCalendarReminder
              ? 'Pick a time and add a daily "Check your plants" reminder to your Calendar.'
              : 'One notification a day, only when there is something to do.'
          }
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {DIGEST_TIMES.map((t) => (
            <Chip
              key={t}
              label={t}
              accessibilityLabel={`Remind me at ${t}`}
              selected={settings.digestTime === t}
              onPress={() => saveSetting(db, 'digestTime', t)}
            />
          ))}
        </View>
        <View style={{ flexDirection: 'row' }}>
          {usesCalendarReminder ? (
            <PrimaryButton label="Add to Calendar" onPress={() => openCalendarReminder(settings.digestTime)} />
          ) : (
            <PrimaryButton
              label={settings.notificationsAllowed ? 'Reminders on' : 'Allow reminders'}
              variant={settings.notificationsAllowed ? 'secondary' : 'brand'}
              onPress={settings.notificationsAllowed ? undefined : allowNotifications}
            />
          )}
        </View>
      </Card>
      <AppText variant="caption" color="textSecondary">
        You can change this later in Settings.
      </AppText>
      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Continue" onPress={() => router.push('/add-plant?onboarding=1')} />
      </View>
    </Screen>
  );
}

function Row({ icon, title, text }: { icon: 'camera-outline' | 'notifications-outline'; title: string; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <Ionicons name={icon} size={24} color={c.brand} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText color="textSecondary">{text}</AppText>
      </View>
    </View>
  );
}
