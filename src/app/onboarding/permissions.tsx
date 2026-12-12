import { useCameraPermissions } from 'expo-camera';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { AppText, Card, Chip, IconBubble, PrimaryButton, Screen } from '@/components/ui';
import { DIGEST_TIMES } from '@/config/app';
import { openCalendarReminder, usesCalendarReminder } from '@/services/notifications/calendar';
import { requestNotificationPermission } from '@/services/notifications/schedule';
import { saveSetting, useAppStore } from '@/store/app';
import { space } from '@/theme';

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
          {camera?.granted ? (
            <Granted text="Camera allowed" />
          ) : (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Allow camera" onPress={allowCamera} />
            </View>
          )}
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
            <Chip kind="radio"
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
            <PrimaryButton label="Add to Calendar" icon="calendar-outline" variant="secondary" onPress={() => openCalendarReminder(settings.digestTime)} />
          ) : (
            settings.notificationsAllowed ? (
              <Granted text="Reminders on" />
            ) : (
              <PrimaryButton label="Allow reminders" onPress={allowNotifications} />
            )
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
  return (
    <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', paddingBottom: space.xs }}>
      <IconBubble icon={icon} size={48} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText color="textSecondary">{text}</AppText>
      </View>
    </View>
  );
}

/** Shown once a permission is granted: a clear confirmation instead of a greyed-out button. */
function Granted({ text }: { text: string }) {
  return (
    <View accessible accessibilityLabel={text} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 }}>
      <IconBubble icon="checkmark" tone="solid" size={32} />
      <AppText variant="headline" color="brandText">
        {text}
      </AppText>
    </View>
  );
}
