import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PhotoView, PlantImage, STATUS_META, StatusPill } from '@/components/plant';
import { Bouncy } from '@/components/motion';
import { goBack } from '@/components/navigation';
import { AppText, Card, IconBubble, IconButton, Pill, PrimaryButton, Screen, SectionTitle, StatTile, type IconName } from '@/components/ui';
import { getSettings, latestCheckInDays, listCareLog, listCheckIns, listPlanSteps, listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { getCareProfile } from '@/services/care/careBook';
import { checkInDueDate } from '@/services/care/overview';
import { formatDay, relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { glass, hexAlpha, radius, space, useColors } from '@/theme';

export default function PlantDetailScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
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

  const petTone = ({ safe: 'brand', mild: 'watch', toxic: 'attention' } as const)[care.petSafety];

  const hero = (
    <View style={{ paddingTop: insets.top + space.md, paddingHorizontal: space.lg, gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <IconButton icon="arrow-back" label="Back" onPress={goBack} />
        <AppText variant="headline">Plant details</AppText>
        <IconButton icon="chatbubble-ellipses-outline" label={`Ask about ${plant.nickname}`} onPress={() => router.push(`/ask?plantId=${plant.id}`)} />
      </View>

      <View style={[glass(c), { borderRadius: radius.card, padding: space.lg, gap: space.md, overflow: 'hidden' }]}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <StatusPill status={plant.status} />
          {plant.location ? <Tag icon="location-outline" text={plant.location} /> : null}
        </View>
        <View style={{ gap: 2 }}>
          <AppText variant="largeTitle" accessibilityRole="header" numberOfLines={2}>
            {plant.nickname}
          </AppText>
          <AppText color="textSecondary">
            {care.commonName}
            {care.scientificName ? ` · ${care.scientificName}` : ''}
          </AppText>
        </View>

        <View style={{ alignItems: 'center', paddingTop: space.sm }}>
          <View style={{ width: '72%', maxWidth: 280 }}>
            <PlantImage plant={plant} size="100%" />
          </View>
        </View>
      </View>

      {/* Plant switcher */}
      {data.plants.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: -space.md, marginHorizontal: -space.lg }}
          contentContainerStyle={{ gap: space.sm, paddingVertical: space.md, paddingHorizontal: space.lg, flexGrow: 1, justifyContent: 'center' }}>
          {data.plants.map((p) => {
            const active = p.id === id;
            return (
              <Bouncy
                key={p.id}
                scaleTo={0.92}
                onPress={() => !active && router.replace(`/plant/${p.id}`)}
                accessibilityRole="button"
                accessibilityLabel={p.nickname}
                aria-selected={active}
                style={[
                  glass(c),
                  { width: 56, height: 56, borderRadius: radius.small, padding: 3 },
                  active ? { borderWidth: 2, borderColor: c.brandText } : null,
                ]}>
                <PlantImage plant={p} size="100%" />
              </Bouncy>
            );
          })}
        </ScrollView>
      ) : null}
    </View>
  );

  return (
    <Screen hero={hero}>
      {/* Three tiles only fit side by side on wide screens; phones get 2 + 1. */}
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <StatTile icon="water-outline" tone="water" label="Water every" value={`${plant.waterIntervalDays} days`} />
          <StatTile icon="calendar-outline" label="Next water" value={relativeDayLabel(plant.nextWaterDate, today)} />
          {width >= 520 ? <StatTile icon="paw-outline" tone={petTone} label="Pets" value={petShort} /> : null}
        </View>
        {width < 520 ? (
          <View style={{ flexDirection: 'row' }}>
            <StatTile icon="paw-outline" tone={petTone} label="Pets" value={petShort} />
          </View>
        ) : null}
      </View>

      {finding ? (
        <Card tone="ai">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconBubble icon="sparkles-outline" tone="ai" size={36} />
            <AppText variant="caption" color="aiText" style={{ flex: 1 }}>
              Latest check-in · {relativeDayLabel(finding.date.slice(0, 10), today)} · {Math.round(finding.confidence * 100)}% sure
            </AppText>
          </View>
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
              <Ionicons name={s.done ? 'checkmark-circle' : 'ellipse-outline'} size={22} color={s.done ? c.brandText : c.textSecondary} />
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

      <View style={{ flexDirection: width < 360 ? 'column-reverse' : 'row', gap: space.md }}>
        <PrimaryButton label="Ask about it" icon="chatbubble-ellipses-outline" variant="secondary" onPress={() => router.push(`/ask?plantId=${plant.id}`)} />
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
        <Basic icon="paw-outline" tone={petTone} title={petLabel} text={care.petText} />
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

function Tag({ icon, text }: { icon: IconName; text: string }) {
  const c = useColors();
  return <Pill icon={icon} text={text} fg={c.text} bg={hexAlpha(c.textSecondary, 0.12)} />;
}

function Row({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
      <IconBubble icon={icon} size={36} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText>{label}</AppText>
        <AppText variant="caption" color="textSecondary">
          {value}
        </AppText>
      </View>
    </View>
  );
}

function Basic({ icon, title, text, tone = 'brand' }: { icon: IconName; title: string; text: string; tone?: 'brand' | 'watch' | 'attention' }) {
  return (
    <View style={{ flexDirection: 'row', gap: space.md, paddingVertical: 4 }}>
      <IconBubble icon={icon} tone={tone} size={36} />
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="headline">{title}</AppText>
        <AppText color="textSecondary">{text}</AppText>
      </View>
    </View>
  );
}
