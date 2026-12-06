import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { PhotoView, StatusPill } from '@/components/plant';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { getPlant } from '@/db/repo';
import type { Plant } from '@/db/types';
import { healthAnalyzer, identifier } from '@/services/ai';
import { getCareProfile } from '@/services/care/careBook';
import { healthContext, saveCheckIn } from '@/services/care/plants';
import { adjustConfidence, evaluateHealth, type HealthResult } from '@/services/care/rulesEngine';
import { deletePhoto, savePhoto } from '@/services/photos/photoStore';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange } from '@/store/app';
import { radius, space, useColors } from '@/theme';

type Photos = { plant: string; root: string | null };
type Stage =
  | { kind: 'camera' }
  | { kind: 'analyzing' }
  | { kind: 'notPlant'; photos: Photos; plant: Plant }
  | { kind: 'result'; photos: Photos; result: HealthResult; nickname: string };

const SHOTS = [
  { title: 'Photo 1 of 2: the whole plant', hint: 'Step back so the leaves and the pot are in the frame.' },
  { title: 'Photo 2 of 2: roots or soil', hint: 'Clear pot? Show the roots. Otherwise get close to the soil.', optional: true },
];

export default function CheckInFlow() {
  const db = useSQLiteContext();
  const c = useColors();
  const plantId = Number(useLocalSearchParams<{ plantId: string }>().plantId);
  const [stage, setStage] = useState<Stage>({ kind: 'camera' });
  const [answer, setAnswer] = useState<{ label: string; delta: number } | null>(null);
  const [saving, setSaving] = useState(false);

  const analyze = async ([plantUri, rootUri]: (string | null)[]) => {
    setStage({ kind: 'analyzing' });
    const photos = { plant: await savePhoto(plantUri!), root: rootUri ? await savePhoto(rootUri) : null };
    const plant = await getPlant(db, plantId);
    if (!plant) return router.back();
    // Real recognition available (web): refuse photos that aren't plants at all.
    if (identifier.real) {
      const check = await identifier.identify(photos.plant).catch(() => null);
      if (check && !check.isPlant) {
        setStage({ kind: 'notPlant', photos, plant });
        return;
      }
    }
    await runCheck(photos, plant);
  };

  const runCheck = async (photos: Photos, plant: Plant) => {
    setStage({ kind: 'analyzing' });
    const [tags] = await Promise.all([
      healthAnalyzer.analyze(photos.plant, photos.root ?? undefined),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
    const ctx = await healthContext(db, plant, toDayKey(new Date()));
    const result = evaluateHealth({ tags, profile: getCareProfile(plant.speciesKey), ...ctx });
    setAnswer(null);
    setStage({ kind: 'result', photos, result, nickname: plant.nickname });
  };

  if (stage.kind === 'camera') {
    return <GuidedCamera shots={SHOTS} onDone={analyze} onCancel={() => router.back()} />;
  }

  if (stage.kind === 'analyzing') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.ai} />
        <AppText variant="headline">Checking your plant…</AppText>
        <AppText color="textSecondary">Running on your iPhone</AppText>
      </View>
    );
  }

  const retake = (p: Photos) => {
    void deletePhoto(p.plant);
    void deletePhoto(p.root);
    setStage({ kind: 'camera' });
  };

  if (stage.kind === 'notPlant') {
    return (
      <Screen title="That doesn't look like a plant">
        <PhotoView name={stage.photos.plant} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }} label="Your photo" />
        <AppText color="textSecondary">Take the first photo again with the whole plant and its pot in the frame, in good light.</AppText>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Retake photos" onPress={() => retake(stage.photos)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Check it anyway" variant="secondary" onPress={() => runCheck(stage.photos, stage.plant)} />
        </View>
      </Screen>
    );
  }

  const { photos, result, nickname } = stage;
  const confidence = answer ? adjustConfidence(result.confidence, answer.delta) : result.confidence;

  const finish = async (addSteps: boolean) => {
    setSaving(true);
    await saveCheckIn(db, plantId, photos, { ...result, confidence }, answer?.label ?? null, addSteps, new Date());
    await afterChange(db);
    router.back();
  };


  return (
    <Screen title={nickname} subtitle="Check-in result">
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[photos.plant, photos.root].filter((p): p is string => !!p).map((p, i) => (
          <PhotoView
            key={p}
            name={p}
            style={{ flex: 1, aspectRatio: 1, borderRadius: radius.card }}
            label={i === 0 ? 'Plant photo' : 'Roots or soil photo'}
          />
        ))}
      </View>

      <Card tone="ai">
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <StatusPill status={result.status} />
          <AppText variant="caption" color="aiText" accessibilityLabel={`${Math.round(confidence * 100)} percent sure`}>
            {Math.round(confidence * 100)}% sure
          </AppText>
        </View>
        <AppText variant="title" color="aiText">
          {result.title}
        </AppText>
        <AppText color="aiText">{result.body}</AppText>
        {/* ponytail: remove once the health check analyses the photo for real. */}
        <AppText variant="caption" color="aiText" style={{ fontStyle: 'italic' }}>
          Preview: the photo health check is simulated for now. Treat this as a nudge to look closely, not a diagnosis.
        </AppText>
      </Card>

      {result.followUp ? (
        <Card>
          <SectionTitle>{result.followUp.question}</SectionTitle>
          <AppText variant="caption" color="textSecondary">
            The photo was not clear enough to be sure. Your answer helps.
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {result.followUp.options.map((o) => (
              <Chip key={o.label} label={o.label} selected={answer?.label === o.label} onPress={() => setAnswer(o)} />
            ))}
          </View>
        </Card>
      ) : null}

      {result.steps.length > 0 ? (
        <Card>
          <SectionTitle>What to do</SectionTitle>
          {result.steps.map((s, i) => (
            <View key={s} style={{ flexDirection: 'row', gap: space.md }}>
              <AppText variant="headline" color="brandText">
                {i + 1}.
              </AppText>
              <AppText style={{ flex: 1 }}>{s}</AppText>
            </View>
          ))}
        </Card>
      ) : null}

      <View style={{ gap: space.md }}>
        {result.steps.length > 0 ? (
          <View style={{ flexDirection: 'row' }}>
            <PrimaryButton label="Add steps to Today" onPress={() => finish(true)} disabled={saving} />
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <PrimaryButton label="Retake photos" variant="secondary" onPress={() => retake(photos)} disabled={saving} />
          <PrimaryButton
            label="Done"
            variant={result.steps.length > 0 ? 'secondary' : 'brand'}
            onPress={() => finish(false)}
            disabled={saving}
          />
        </View>
      </View>
    </Screen>
  );
}
