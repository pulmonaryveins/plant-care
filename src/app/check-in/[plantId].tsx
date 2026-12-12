import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState, type ReactNode } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { goBack } from '@/components/navigation';
import { PhotoView, StatusPill } from '@/components/plant';
import { AnalyzingScreen } from '@/components/AnalyzingScreen';
import { AppText, Card, Chip, IconButton, PrimaryButton, Screen, SectionTitle, StatTile } from '@/components/ui';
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
import { glass, hexAlpha, radius, space, useColors } from '@/theme';

type Photos = { plant: string; root: string | null };
/** What the photo analysis found; null where it can't run (Expo Go) or failed. */
type Analysis = IdentifyResult | null;
type Stage =
  | { kind: 'camera' }
  | { kind: 'analyzing'; uri: string | null }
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
    setStage({ kind: 'analyzing', uri: plantUri });
    const photos = { plant: await savePhoto(plantUri!), root: rootUri ? await savePhoto(rootUri) : null };
    const plant = await getPlant(db, plantId);
    if (!plant) return goBack();
    const [analysis] = await Promise.all([
      identifier.real ? identifier.identify(photos.plant).catch(() => null) : Promise.resolve(null),
      // Long enough for the scan screen to show what it checks.
      new Promise((r) => setTimeout(r, 2400)),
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
      <AnalyzingScreen
        title="Looking at your plant…"
        text="Runs on your phone. Your photos stay here."
        uri={stage.uri}
        steps={['Checking it is a plant', 'Looking for pests and spots', 'Reading the leaves', 'Putting your result together']}
      />
    );
  }

  if (stage.kind === 'notPlant') {
    return (
      <Screen hero={<PhotoHero photos={{ plant: stage.photos.plant, root: null }} label="Your photo" />}>
        <Sheet>
          <AppText variant="caption" color="textSecondary">
            {stage.plant.nickname} · Check-in
          </AppText>
          <AppText variant="title" accessibilityRole="header">
            That doesn&apos;t look like a plant
          </AppText>
          <AppText color="textSecondary">Take the first photo again with the whole plant and its pot in the frame, in good light.</AppText>
          <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
            <PrimaryButton label="Retake photos" icon="camera" onPress={() => retake(stage.photos)} />
          </View>
          <View style={{ flexDirection: 'row' }}>
            <PrimaryButton
              label="It is a plant: continue"
              variant="secondary"
              onPress={() => setStage({ ...stage, kind: 'questions', analysis: { ...stage.analysis!, symptoms: [] } })}
            />
          </View>
        </Sheet>
      </Screen>
    );
  }

  if (stage.kind === 'questions') {
    const { photos, plant, analysis } = stage;
    const questions = CHECK_IN_QUESTIONS.filter((q) => !q.needsRootPhoto || photos.root);
    return (
      <Screen hero={<PhotoHero photos={photos} label="Plant photo" />}>
        <Sheet>
          <AppText variant="caption" color="textSecondary">
            Check-in
          </AppText>
          <AppText variant="largeTitle" accessibilityRole="header" numberOfLines={2}>
            {plant.nickname}
          </AppText>
          <PhotoFindings analysis={analysis} speciesKey={plant.speciesKey} />
        </Sheet>
        <View style={{ gap: 2 }}>
          <AppText variant="title">A few quick questions</AppText>
          <AppText color="textSecondary">Look at the plant itself. Skip any you are unsure about.</AppText>
        </View>
        {questions.map((q) => (
          <Card key={q.key}>
            <SectionTitle>{q.question}</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {q.options.map((o) => (
                <Chip kind="radio"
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
          <PrimaryButton label="See result" icon="sparkles" onPress={() => showResult(photos, plant, analysis)} />
        </View>
      </Screen>
    );
  }

  const { photos, plant, analysis, result } = stage;
  const confidence = followUp ? adjustConfidence(result.confidence, followUp.delta) : result.confidence;
  const photoCount = photos.root ? 2 : 1;

  const finish = async (addSteps: boolean) => {
    setSaving(true);
    const note = [summarizeAnswers(stage.answers), followUp?.label].filter(Boolean).join(' · ') || null;
    await saveCheckIn(db, plantId, photos, { ...result, confidence }, note, addSteps, new Date());
    await afterChange(db);
    goBack();
  };

  return (
    <Screen hero={<PhotoHero photos={photos} label="Plant photo" />}>
      <Sheet>
        <AppText variant="caption" color="textSecondary">
          {plant.nickname} · Check-in result
        </AppText>
        <StatusPill status={result.status} />
        <AppText variant="title" accessibilityRole="header">
          {result.title}
        </AppText>
        <AppText color="textSecondary">{result.body}</AppText>

        <View style={{ flexDirection: 'row', gap: space.sm, paddingTop: space.xs }}>
          <StatTile icon="sparkles" value={`${Math.round(confidence * 100)}%`} label="Sure" tone="ai" />
          <StatTile icon="list" value={String(result.steps.length)} label={result.steps.length === 1 ? 'Step to do' : 'Steps to do'} />
          <StatTile icon="images" value={String(photoCount)} label={photoCount === 1 ? 'Photo' : 'Photos'} tone="water" />
        </View>
        <AppText variant="caption" color="textSecondary">
          {analysis ? 'Based on your photo and your answers.' : 'Based on your answers. Photo analysis runs in the web version.'}
        </AppText>

        {result.followUp ? (
          <View style={[glass(c), { borderRadius: radius.small, padding: space.md, gap: space.sm, backgroundColor: hexAlpha(c.aiSoft, 0.85) }]}>
            <AppText variant="headline" color="aiText" accessibilityRole="header">
              {result.followUp.question}
            </AppText>
            <AppText variant="caption" color="aiText">
              Not sure enough from the photo. Your answer helps.
            </AppText>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {result.followUp.options.map((o) => (
                <Chip kind="radio" key={o.label} label={o.label} selected={followUp?.label === o.label} onPress={() => setFollowUp(o)} />
              ))}
            </View>
          </View>
        ) : null}

        {result.steps.length > 0 ? (
          <View style={{ gap: space.sm, paddingTop: space.xs }}>
            <SectionTitle>What to do</SectionTitle>
            {result.steps.map((s, i) => (
              <View key={s} style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
                  <AppText variant="caption" style={{ color: c.onBrand, fontWeight: '700' }}>
                    {i + 1}
                  </AppText>
                </View>
                <AppText style={{ flex: 1, paddingTop: 3 }}>{s}</AppText>
              </View>
            ))}
          </View>
        ) : null}

        <View style={{ gap: space.md, paddingTop: space.sm }}>
          {result.steps.length > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Add steps to Today" icon="add-circle" onPress={() => finish(true)} disabled={saving} />
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <PrimaryButton label="Retake photos" variant="secondary" onPress={() => retake(photos)} disabled={saving} />
            <PrimaryButton label="Done" variant={result.steps.length > 0 ? 'secondary' : 'brand'} onPress={() => finish(false)} disabled={saving} />
          </View>
        </View>
      </Sheet>
    </Screen>
  );
}

/** Full-bleed photo at the top, round glass close button, roots/soil photo as a small inset. */
function PhotoHero({ photos, label }: { photos: Photos; label: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <View>
      <PhotoView name={photos.plant} style={{ width: '100%', aspectRatio: 4 / 3, maxHeight: 460 }} label={label} />
      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg }}>
        <IconButton icon="close" label="Close check-in" onPress={() => goBack()} strong />
      </View>
      {photos.root ? (
        <PhotoView
          name={photos.root}
          label="Roots or soil photo"
          style={{ position: 'absolute', right: space.lg, bottom: SHEET_OVERLAP + space.md, width: 76, height: 76, borderRadius: radius.small, borderWidth: 2, borderColor: c.glassBorder }}
        />
      ) : null}
    </View>
  );
}

const SHEET_OVERLAP = 40;

/** Glass bottom sheet that slides up over the photo. */
function Sheet({ children }: { children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[glass(c, true), { marginTop: -(SHEET_OVERLAP + space.lg), borderRadius: radius.card, padding: space.lg, gap: space.sm }]}>
      {children}
    </View>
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
    <View style={{ borderRadius: radius.small, padding: space.md, gap: space.xs, backgroundColor: hexAlpha(c.aiSoft, 0.85) }}>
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
    </View>
  );
}
