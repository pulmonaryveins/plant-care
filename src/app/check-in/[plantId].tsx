import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { goBack } from '@/components/navigation';
import { PhotoView, StatusPill } from '@/components/plant';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { getPlant } from '@/db/repo';
import type { Plant } from '@/db/types';
import { identifier, type IdentifyResult } from '@/services/ai';
import { getCareProfile } from '@/services/care/careBook';
import { CHECK_IN_QUESTIONS, summarizeAnswers, tagsFromAnswers } from '@/services/care/checkInQuestions';
import { healthContext, saveCheckIn } from '@/services/care/plants';
import { adjustConfidence, evaluateHealth, type HealthResult } from '@/services/care/rulesEngine';
import { deletePhoto, savePhoto } from '@/services/photos/photoStore';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange } from '@/store/app';
import { radius, space, useColors } from '@/theme';

type Photos = { plant: string; root: string | null };
/** What the photo analysis found; null where it can't run (Expo Go) or failed. */
type Analysis = IdentifyResult | null;
type Stage =
  | { kind: 'camera' }
  | { kind: 'analyzing' }
  | { kind: 'notPlant'; photos: Photos; plant: Plant; analysis: Analysis }
  | { kind: 'questions'; photos: Photos; plant: Plant; analysis: Analysis }
  | { kind: 'result'; photos: Photos; plant: Plant; analysis: Analysis; result: HealthResult; answers: Record<string, string> };

const SHOTS = [
  { title: 'Photo 1 of 2: the whole plant', hint: 'Step back so the leaves and the pot are in the frame. Good light helps.' },
  { title: 'Photo 2 of 2: roots or soil', hint: 'Clear pot? Show the roots. Otherwise get close to the soil.', optional: true },
];

const SYMPTOM_LABEL: Partial<Record<string, string>> = {
  pests: 'possible pests',
  leaf_spots: 'spots or a coating on the leaves',
};

export default function CheckInFlow() {
  const db = useSQLiteContext();
  const c = useColors();
  const plantId = Number(useLocalSearchParams<{ plantId: string }>().plantId);
  const [stage, setStage] = useState<Stage>({ kind: 'camera' });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [followUp, setFollowUp] = useState<{ label: string; delta: number } | null>(null);
  const [saving, setSaving] = useState(false);

  // Load the model while the user is taking photos.
  useEffect(() => {
    identifier.prepare().catch(() => undefined);
  }, []);

  const analyze = async ([plantUri, rootUri]: (string | null)[]) => {
    setStage({ kind: 'analyzing' });
    const photos = { plant: await savePhoto(plantUri!), root: rootUri ? await savePhoto(rootUri) : null };
    const plant = await getPlant(db, plantId);
    if (!plant) return goBack();
    const [analysis] = await Promise.all([
      identifier.real ? identifier.identify(photos.plant).catch(() => null) : Promise.resolve(null),
      new Promise((r) => setTimeout(r, 900)),
    ]);
    setAnswers({});
    setStage({ kind: analysis && !analysis.isPlant ? 'notPlant' : 'questions', photos, plant, analysis });
  };

  const showResult = async (photos: Photos, plant: Plant, analysis: Analysis) => {
    const ctx = await healthContext(db, plant, toDayKey(new Date()));
    const tags = [...(analysis?.symptoms ?? []), ...tagsFromAnswers(answers)];
    const result = evaluateHealth({ tags, profile: getCareProfile(plant.speciesKey), ...ctx });
    setFollowUp(null);
    setStage({ kind: 'result', photos, plant, analysis, result, answers });
  };

  const retake = (p: Photos) => {
    void deletePhoto(p.plant);
    void deletePhoto(p.root);
    setStage({ kind: 'camera' });
  };

  if (stage.kind === 'camera') {
    return <GuidedCamera shots={SHOTS} onDone={analyze} onCancel={() => goBack()} />;
  }

  if (stage.kind === 'analyzing') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.ai} />
        <AppText variant="headline">Looking at your plant…</AppText>
        <AppText color="textSecondary" style={{ textAlign: 'center' }}>
          Checking it is a plant, which one, and for pests or spots. Runs on your phone.
        </AppText>
      </View>
    );
  }

  if (stage.kind === 'notPlant') {
    return (
      <Screen title="That doesn't look like a plant">
        <PhotoView name={stage.photos.plant} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }} label="Your photo" />
        <AppText color="textSecondary">Take the first photo again with the whole plant and its pot in the frame, in good light.</AppText>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Retake photos" onPress={() => retake(stage.photos)} />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton
            label="It is a plant: continue"
            variant="secondary"
            onPress={() => setStage({ ...stage, kind: 'questions', analysis: { ...stage.analysis!, symptoms: [] } })}
          />
        </View>
      </Screen>
    );
  }

  if (stage.kind === 'questions') {
    const { photos, plant, analysis } = stage;
    const questions = CHECK_IN_QUESTIONS.filter((q) => !q.needsRootPhoto || photos.root);
    return (
      <Screen title={plant.nickname} subtitle="Check-in">
        <PhotoView name={photos.plant} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }} label="Plant photo" />
        <PhotoFindings analysis={analysis} speciesKey={plant.speciesKey} />
        <AppText variant="title">A few quick questions</AppText>
        <AppText color="textSecondary">Look at the plant itself. Skip any you are unsure about.</AppText>
        {questions.map((q) => (
          <Card key={q.key}>
            <SectionTitle>{q.question}</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {q.options.map((o) => (
                <Chip
                  key={o.label}
                  label={o.label}
                  selected={answers[q.key] === o.label}
                  onPress={() =>
                    setAnswers((a) => {
                      const next = { ...a };
                      if (next[q.key] === o.label) delete next[q.key];
                      else next[q.key] = o.label;
                      return next;
                    })
                  }
                />
              ))}
            </View>
          </Card>
        ))}
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="See result" onPress={() => showResult(photos, plant, analysis)} />
        </View>
      </Screen>
    );
  }

  const { photos, plant, analysis, result } = stage;
  const confidence = followUp ? adjustConfidence(result.confidence, followUp.delta) : result.confidence;

  const finish = async (addSteps: boolean) => {
    setSaving(true);
    const note = [summarizeAnswers(stage.answers), followUp?.label].filter(Boolean).join(' · ') || null;
    await saveCheckIn(db, plantId, photos, { ...result, confidence }, note, addSteps, new Date());
    await afterChange(db);
    goBack();
  };

  return (
    <Screen title={plant.nickname} subtitle="Check-in result">
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {[photos.plant, photos.root]
          .filter((p): p is string => !!p)
          .map((p, i) => (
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
        <AppText variant="caption" color="aiText">
          {analysis ? 'Based on your photo and your answers.' : 'Based on your answers. Photo analysis runs in the web version.'}
        </AppText>
      </Card>

      {result.followUp ? (
        <Card>
          <SectionTitle>{result.followUp.question}</SectionTitle>
          <AppText variant="caption" color="textSecondary">
            Not sure enough from the photo. Your answer helps.
          </AppText>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {result.followUp.options.map((o) => (
              <Chip key={o.label} label={o.label} selected={followUp?.label === o.label} onPress={() => setFollowUp(o)} />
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
          <PrimaryButton label="Done" variant={result.steps.length > 0 ? 'secondary' : 'brand'} onPress={() => finish(false)} disabled={saving} />
        </View>
      </View>
    </Screen>
  );
}

/** What the photo analysis saw: which plant, and any visible problems. */
function PhotoFindings({ analysis, speciesKey }: { analysis: Analysis; speciesKey: string }) {
  const c = useColors();
  if (!analysis) {
    return (
      <AppText variant="caption" color="textSecondary">
        Photo analysis runs in the web version. Here, your answers decide the result.
      </AppText>
    );
  }
  const top = analysis.matches[0];
  const seen = analysis.symptoms.map((s) => SYMPTOM_LABEL[s.tag]).filter(Boolean);
  const looksLike = top && top.confidence >= 0.3 ? getCareProfile(top.speciesKey) : null;
  return (
    <Card tone="ai">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Ionicons name="scan-outline" size={18} color={c.aiText} />
        <AppText variant="headline" color="aiText">
          From the photo
        </AppText>
      </View>
      <AppText color="aiText">
        {looksLike
          ? `Looks like a ${looksLike.commonName.toLowerCase()} (${Math.round(top.confidence * 100)}%)${looksLike.key === speciesKey ? '.' : ', not what you saved it as. Worth a second look.'}`
          : 'Not sure which plant this is, which is fine for a check-in.'}
      </AppText>
      <AppText color="aiText">{seen.length ? `Spotted: ${seen.join(', ')}.` : 'No pests or leaf spots spotted.'}</AppText>
    </Card>
  );
}
