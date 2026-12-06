import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoView, PlantImage, STATUS_META, StatusPill } from '@/components/plant';
import { Bouncy } from '@/components/motion';
import { goBack } from '@/components/navigation';
import { AppText, Card, IconBubble, IconButton, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { getSettings, latestCheckInDays, listCareLog, listCheckIns, listPlanSteps, listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { getCareProfile } from '@/services/care/careBook';
import { checkInDueDate } from '@/services/care/overview';
import { formatDay, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { hexAlpha, radius, softShadow, space, useColors } from '@/theme';

export default function PlantDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const id = Number(useLocalSearchParams<{ id: string }>().id);
  const today = toDayKey(new Date());
  const data = useDbQuery(`plant:${id}`, async (db) => ({
    plants: await listPlants(db),
    checkIns: await listCheckIns(db, id),
    steps: await listPlanSteps(db, id),
    log: await listCareLog(db, id),
    latest: await latestCheckInDays(db),
    settings: await getSettings(db),
  }));

  const plant = data?.plants.find((p) => p.id === id);
  if (!data || !plant) {
    return (
      <Screen title="Plant" action={<IconButton icon="arrow-back" label="Back" onPress={goBack} />}>
        {data ? <AppText color="textSecondary">This plant no longer exists.</AppText> : null}
      </Screen>
    );
  }

  const care = getCareProfile(plant.speciesKey);
  const finding = data.checkIns[0];
  const nextCheckIn = checkInDueDate(plant, data.latest, data.settings.checkInCadence, today);
  const petLabel = { safe: 'Safe for pets', mild: 'Mildly toxic to pets', toxic: 'Toxic to pets' }[care.petSafety];
  const petShort = { safe: 'Pet safe', mild: 'Mildly toxic', toxic: 'Toxic' }[care.petSafety];

  const hero = (
    <View
      style={{
        backgroundColor: c.brandSoft,
        paddingTop: insets.top + space.md,
        paddingHorizontal: space.lg,
        paddingBottom: space.lg,
        borderBottomLeftRadius: 32,
        borderBottomRightRadius: 32,
        gap: space.lg,
      }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="arrow-back" label="Back" onPress={goBack} />
        <AppText variant="headline">Plant details</AppText>
        <IconButton icon="chatbubble-ellipses-outline" label={`Ask about ${plant.nickname}`} onPress={() => router.push(`/ask?plantId=${plant.id}`)} />
      </View>

      <View style={{ alignItems: 'center' }}>
        <View style={{ width: '72%', maxWidth: 300 }}>
          <PlantImage plant={plant} size="100%" />
        </View>
        {/* soft ground shadow under the plant */}
        <View style={{ width: '50%', maxWidth: 200, height: 14, marginTop: -4, borderRadius: 999, backgroundColor: hexAlpha(c.text, 0.07) }} />
      </View>

      {/* Plant switcher */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingHorizontal: 2, flexGrow: 1, justifyContent: 'center' }}>
        {data.plants.map((p) => {
          const active = p.id === id;
          return (
            <Bouncy
              key={p.id}
              scaleTo={0.92}
              onPress={() => !active && router.replace(`/plant/${p.id}`)}
              accessibilityRole="button"
              accessibilityLabel={p.nickname}
              accessibilityState={{ selected: active }}
              style={{
                width: 56,
                height: 56,
                borderRadius: radius.small,
                padding: 3,
                backgroundColor: c.surface,
                borderWidth: 2,
                borderColor: active ? c.brand : c.surface,
              }}>
              <PlantImage plant={p} size="100%" />
            </Bouncy>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <Screen hero={hero}>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <AppText variant="largeTitle" accessibilityRole="header" style={{ flex: 1 }}>
            {plant.nickname}
          </AppText>
          <StatusPill status={plant.status} />
        </View>
        <AppText color="textSecondary">
          {care.commonName}
          {care.scientificName ? ` · ${care.scientificName}` : ''}
          {plant.location ? ` · ${plant.location}` : ''}
        </AppText>
      </View>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Stat icon="water-outline" label="Water" value={`Every ${plant.waterIntervalDays} days`} />
        <Stat icon="calendar-outline" label="Next water" value={relativeDayLabel(plant.nextWaterDate, today)} />
        <Stat icon="paw-outline" label="Pets" value={petShort} />
      </View>

      {finding ? (
        <Card tone="ai">
          <AppText variant="caption" color="aiText">
            Latest check-in · {relativeDayLabel(finding.date.slice(0, 10), today)} · {Math.round(finding.confidence * 100)}% sure
          </AppText>
          <AppText variant="headline" color="aiText">
            {finding.title}
          </AppText>
          <AppText color="aiText">{finding.body}</AppText>
        </Card>
      ) : null}

      {data.steps.length > 0 ? (
        <Card>
          <SectionTitle>Care plan</SectionTitle>
          {data.steps.map((s) => (
            <View
              key={s.id}
              accessible
              accessibilityLabel={`${s.text}, ${s.done ? 'done' : 'not done'}`}
              style={{ flexDirection: 'row', gap: space.md, alignItems: 'center', minHeight: 32 }}>
              <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={s.done ? c.brand : c.textSecondary} />
              <AppText style={{ flex: 1 }} color={s.done ? 'textSecondary' : 'text'}>
                {s.text}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <Card>
        <SectionTitle>Schedule</SectionTitle>
        <Row icon="water-outline" label="Next water" value={`${relativeDayLabel(plant.nextWaterDate, today)} · ${formatDay(plant.nextWaterDate)}`} />
        <Row icon="camera-outline" label="Next photo check-in" value={`${relativeDayLabel(nextCheckIn, today)} · ${formatDay(nextCheckIn)}`} />
      </Card>

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <PrimaryButton label="Ask about it" variant="secondary" onPress={() => router.push(`/ask?plantId=${plant.id}`)} />
        <PrimaryButton label="Take photos" icon="camera-outline" accessibilityHint="Starts a photo check-in" onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(plant.id) } })} />
      </View>

      {data.checkIns.length > 0 ? (
        <Card>
          <SectionTitle>Photo timeline</SectionTitle>
          {data.checkIns.map((ci) => {
            const m = STATUS_META[ci.resultStatus];
            return (
              <View
                key={ci.id}
                accessible
                accessibilityLabel={`${formatDay(ci.date.slice(0, 10))}: ${m.label}. ${ci.title}`}
                style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
                {ci.plantPhotoFile ? (
                  <PhotoView
                    name={ci.plantPhotoFile}
                    style={{ width: 56, height: 56, borderRadius: radius.small, borderWidth: 3, borderColor: c[m.fg] }}
                  />
                ) : (
                  <View style={{ width: 56, height: 56, borderRadius: radius.small, backgroundColor: c[m.bg], alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name={m.icon} size={22} color={c[m.fg]} />
                  </View>
                )}
                <View style={{ flex: 1 }}>
                  <AppText>{ci.title}</AppText>
                  <AppText variant="caption" color="textSecondary">
                    {formatDay(ci.date.slice(0, 10))} · {m.label}
                  </AppText>
                </View>
              </View>
            );
          })}
        </Card>
      ) : null}

      <Card>
        <SectionTitle>Care basics</SectionTitle>
        <Basic icon="sunny-outline" title="Light" text={care.lightText} />
        <Basic icon="water-outline" title="Water" text={care.waterText} />
        <Basic icon="paw-outline" title={petLabel} text={care.petText} />
        {care.notes ? <Basic icon="bulb-outline" title="Good to know" text={care.notes} /> : null}
      </Card>

      {data.log.length > 0 ? (
        <Card>
          <SectionTitle>Care log</SectionTitle>
          {data.log.map((l) => (
            <View key={l.id} style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.md }}>
              <AppText style={{ flex: 1 }}>{l.text}</AppText>
              <AppText variant="caption" color="textSecondary">
                {formatDay(l.date.slice(0, 10))}
              </AppText>
            </View>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;

function Stat({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const c = useColors();
  return (
    <View
      accessible
      accessibilityLabel={`${label}: ${value}`}
      style={[{ flex: 1, padding: space.md, gap: space.sm, borderRadius: radius.card, backgroundColor: c.surface }, softShadow()]}>
      <IconBubble icon={icon} size={34} />
      <View>
        <AppText variant="caption" color="textSecondary">
          {label}
        </AppText>
        <AppText variant="headline" numberOfLines={2}>
          {value}
        </AppText>
      </View>
    </View>
  );
}

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const c = useColors();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Ionicons name={icon} size={20} color={c.brand} />
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <AppText color="textSecondary">{value}</AppText>
    </View>
  );
}

function Basic({ icon, title, text }: { icon: IconName; title: string; text: string }) {
  const c = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: space.md, paddingVertical: 4 }}>
      <Ionicons name={icon} size={20} color={c.brand} style={{ marginTop: 2 }} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText color="textSecondary">{text}</AppText>
      </View>
    </View>
  );
}
