import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { goBack } from '@/components/navigation';
import { PhotoView, PlantImage } from '@/components/plant';
import { AnalyzingScreen } from '@/components/AnalyzingScreen';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle, type IconName } from '@/components/ui';
import { identifier, type SpeciesMatch } from '@/services/ai';
import { careSpeciesFor, identifyOnline, ONLINE_ERROR_TEXT, onlineAvailable, type OnlineError, type OnlineResult } from '@/services/ai/plantnet';
import { allSpecies, getCareProfile } from '@/services/care/careBook';
import { buildCarePlan, createPlant, type Drainage, type Light } from '@/services/care/plants';
import { deletePhoto, savePhoto } from '@/services/photos/photoStore';
import { relativeDayLabel, toDayKey } from '@/services/scheduling/dates';
import { afterChange, saveSetting, useAppStore } from '@/store/app';
import { glass, hexAlpha, inputText, radius, space, useColors } from '@/theme';

/** Who produced the suggestions: Pl@ntNet (online), the on-phone model, or nobody (Expo Go / failure). */
type Source = 'plantnet' | 'local' | 'none';
type Stage =
  | { kind: 'camera' }
  | { kind: 'identifying'; online: boolean; uri?: string; file?: string }
  | { kind: 'notPlant'; photo: string; source: Source }
  | { kind: 'confirm'; photo: string; matches: SpeciesMatch[]; source: Source; note: string | null };

const describe = (r: OnlineResult) =>
  r.commonNames[0] ? `${r.commonNames[0].toLowerCase()} (${r.scientificName})` : r.scientificName;

/** How long each care-plan step shows while the plan is built. */
const PLAN_STEP_MS = 700;

/** Below this the best guess is shown as unsure. */
const UNSURE = 0.3;

const LIGHTS: { key: Light; label: string }[] = [
  { key: 'low', label: 'Low light' },
  { key: 'medium', label: 'Medium' },
  { key: 'bright', label: 'Bright' },
];
const DRAINAGE: { key: Drainage; label: string }[] = [
  { key: 'yes', label: 'Has a drainage hole' },
  { key: 'no', label: 'No hole' },
  { key: 'unsure', label: 'Not sure' },
];

export default function AddPlant() {
  const db = useSQLiteContext();
  const c = useColors();
  const onboarding = useLocalSearchParams<{ onboarding?: string }>().onboarding === '1';
  const careDays = useAppStore((s) => s.settings.careDays);
  const online = useAppStore((s) => s.settings.onlineRecognition) && onlineAvailable;
  const [stage, setStage] = useState<Stage>({ kind: 'camera' });
  const [download, setDownload] = useState<number | null>(null);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [nickname, setNickname] = useState('');
  const [light, setLight] = useState<Light>('medium');
  const [drainage, setDrainage] = useState<Drainage>('yes');
  const [saving, setSaving] = useState(false);
  const [planning, setPlanning] = useState<{ steps: string[]; icons: IconName[]; done: boolean } | null>(null);
  const digestTime = useAppStore((s) => s.settings.digestTime);

  // On-phone recognition: start loading the model while the user takes the photo (first time: one download).
  // Skipped when Pl@ntNet is on, so nobody downloads 89 MB they don't need.
  useEffect(() => {
    if (online) return;
    identifier.prepare((f) => setDownload(f)).then(
      () => setDownload(null),
      () => setDownload(null),
    );
  }, [online]);

  const confirm = (photo: string, matches: SpeciesMatch[], source: Source, note: string | null): Stage => {
    // Only pre-select a confident match; when unsure the user has to pick, because the wrong species means the wrong care.
    setChosenKey(matches[0] && matches[0].confidence >= UNSURE ? matches[0].speciesKey : null);
    setShowAll(matches.length === 0);
    return { kind: 'confirm', photo, matches: matches.slice(0, 3), source, note };
  };

  const recognize = async (photo: string, useOnline: boolean): Promise<Stage> => {
    let note: string | null = null;
    if (useOnline) {
      try {
        const r = await identifyOnline(photo);
        if (!r.top) return { kind: 'notPlant', photo, source: 'plantnet' };
        const topKnown = careSpeciesFor(r.top);
        if (!topKnown) {
          note = `Pl@ntNet thinks this is ${describe(r.top)} (${Math.round(r.top.score * 100)}%), which isn't in the care guide yet. Pick the closest plant from the list for now.`;
        }
        return confirm(photo, r.matches, 'plantnet', note);
      } catch (e) {
        note = ONLINE_ERROR_TEXT[(typeof e === 'string' ? e : 'failed') as OnlineError] ?? ONLINE_ERROR_TEXT.failed;
      }
    }
    if (!identifier.real) {
      // Expo Go can't run the model: don't pretend, go straight to the list.
      return confirm(photo, [], 'none', note);
    }
    try {
      const result = await identifier.identify(photo);
      if (!result.isPlant) return { kind: 'notPlant', photo, source: 'local' };
      return confirm(photo, result.matches, 'local', note);
    } catch (e) {
      console.warn('identify failed', e);
      return confirm(photo, [], 'none', 'Plant recognition could not run. Pick your plant from the list below.');
    }
  };

  const tryOnline = async (photo: string) => {
    await saveSetting(db, 'onlineRecognition', true);
    setStage({ kind: 'identifying', online: true, file: photo });
    setStage(await recognize(photo, true));
  };

  const leave = (photo?: string) => {
    void deletePhoto(photo);
    if (onboarding) router.replace('/onboarding/ready');
    else goBack();
  };

  if (stage.kind === 'camera') {
    return (
      <GuidedCamera
        shots={[{ title: 'Photograph your plant', hint: 'Get the whole plant in the frame, leaves and pot.' }]}
        onCancel={() => leave()}
        onDone={async ([uri]) => {
          setStage({ kind: 'identifying', online, uri: uri! });
          const photo = await savePhoto(uri!);
          setStage(await recognize(photo, online));
        }}
      />
    );
  }

  if (stage.kind === 'identifying') {
    return (
      <AnalyzingScreen
        title="Recognising your plant…"
        uri={stage.uri}
        file={stage.file}
        steps={
          stage.online
            ? ['Checking it is a plant', 'Asking Pl@ntNet', 'Matching it to your care guide']
            : ['Checking it is a plant', 'Reading leaf shape and color', 'Comparing with known houseplants']
        }
        progress={stage.online ? null : download}
        text={
          stage.online
            ? 'Asking Pl@ntNet, a plant-specialist AI…'
            : download !== null
              ? `First time only: downloading plant recognition (${Math.round(download * 100)}%). Best on Wi-Fi.`
              : 'Running on your phone. Your photo stays here.'
        }
      />
    );
  }

  if (stage.kind === 'notPlant') {
    return (
      <Screen title={stage.source === 'plantnet' ? 'No plant found' : "That doesn't look like a plant"}>
        <PhotoView name={stage.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card, borderWidth: 1, borderColor: c.glassBorder }} label="Your photo" />
        <AppText color="textSecondary">
          {stage.source === 'plantnet' ? 'Pl@ntNet could not find a plant in this photo. ' : ''}
          Try again with the whole plant and its pot in the frame, in good light. If it really is a plant, pick it from the list.
        </AppText>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton
            label="Retake photo"
            onPress={() => {
              void deletePhoto(stage.photo);
              setStage({ kind: 'camera' });
            }}
          />
        </View>
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton
            label="It is a plant: choose from list"
            variant="secondary"
            onPress={() => {
              setStage(confirm(stage.photo, [], 'none', null));
            }}
          />
        </View>
      </Screen>
    );
  }

  const speciesKey = chosenKey;
  const profile = speciesKey ? getCareProfile(speciesKey) : null;
  const unsure = stage.matches.length > 0 && stage.matches[0].confidence < UNSURE;

  const create = async () => {
    if (!profile) return;
    setSaving(true);
    const today = toDayKey(new Date());
    const plan = buildCarePlan(profile, light, drainage, careDays, today);
    const lightLabel = LIGHTS.find((l) => l.key === light)!.label.toLowerCase();
    const shown = [
      { icon: 'water' as const, text: `Water every ${plan.waterIntervalDays} days` },
      { icon: 'sunny' as const, text: `Care tuned for ${lightLabel.replace(' light', '')} light` },
      { icon: 'calendar' as const, text: `First watering ${relativeDayLabel(plan.nextWaterDate, today).toLowerCase()}` },
      plan.steps.length > 0 && { icon: 'list' as const, text: `${plan.steps.length} setup step${plan.steps.length > 1 ? 's' : ''} for Today` },
      { icon: 'notifications' as const, text: `Reminder at ${digestTime}` },
    ].filter((x) => !!x);
    setPlanning({ steps: shown.map((x) => x.text), icons: shown.map((x) => x.icon), done: false });
    const wait = (ms: number) => new Promise((res) => setTimeout(res, ms));
    let id: number;
    try {
      [id] = await Promise.all([
      createPlant(db, { nickname: nickname.trim() || profile.commonName, speciesKey: profile.key, photoFile: stage.photo, plan }, new Date()).then(
        async (newId) => {
          await afterChange(db);
          return newId;
        },
      ),
      wait(shown.length * PLAN_STEP_MS),
      ]);
    } catch {
      setPlanning(null);
      setSaving(false);
      return;
    }
    setPlanning((p) => p && { ...p, done: true });
    await wait(600);
    if (onboarding) router.replace(`/onboarding/ready?plantId=${id}`);
    else goBack();
  };

  if (planning) {
    return (
      <AnalyzingScreen
        title="Building your care plan"
        text={`Made for your ${profile?.commonName ?? 'plant'}.`}
        steps={planning.steps}
        icons={planning.icons}
        done={planning.done}
        stepMs={PLAN_STEP_MS}
        file={stage.photo}
      />
    );
  }

  return (
    <Screen title={stage.matches.length > 0 ? 'Is it one of these?' : 'Which plant is it?'}>
      <PhotoView name={stage.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card, borderWidth: 1, borderColor: c.glassBorder }} label="Your photo" />

      {stage.note ? <AppText color="textSecondary">{stage.note}</AppText> : null}
      {stage.source === 'none' && !identifier.real && !stage.note ? (
        <AppText color="textSecondary">Plant recognition runs in the web version. Pick your plant from the list.</AppText>
      ) : null}
      {stage.source === 'plantnet' && stage.matches.length > 0 ? (
        <AppText variant="caption" color="textSecondary">
          Identified by Pl@ntNet
        </AppText>
      ) : null}
      {unsure ? (
        <AppText color="textSecondary">Not sure about this one. Tap the right plant, or choose from the list. Getting this right matters: each plant needs different care.</AppText>
      ) : null}

      {stage.matches.map((m) => {
        const p = getCareProfile(m.speciesKey);
        const selected = chosenKey === m.speciesKey;
        return (
          <Pressable
            key={m.speciesKey}
            onPress={() => setChosenKey(m.speciesKey)}
            accessibilityRole="radio"
            aria-checked={selected}
            accessibilityLabel={`${p.commonName}, ${Math.round(m.confidence * 100)} percent match`}
            style={({ pressed }) => [
              glass(c),
              {
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.md,
                padding: space.md,
                minHeight: 76,
                borderRadius: radius.card,
                opacity: pressed ? 0.75 : 1,
              },
              selected ? { backgroundColor: hexAlpha(c.brandSoft, 0.85), borderColor: c.brand, borderWidth: 1.5 } : null,
            ]}>
            <PlantImage plant={{ speciesKey: p.key, photoFile: null }} size={52} round />
            <View style={{ flex: 1 }}>
              <AppText variant="headline" color={selected ? 'brandText' : 'text'} numberOfLines={2}>
                {p.commonName}
              </AppText>
              {p.scientificName ? (
                <AppText variant="caption" color="textSecondary" numberOfLines={1}>
                  {p.scientificName}
                </AppText>
              ) : null}
            </View>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 4,
                borderRadius: radius.pill,
                backgroundColor: selected ? c.brand : hexAlpha(c.textSecondary, 0.12),
              }}>
              <AppText variant="caption" style={{ color: selected ? c.onBrand : c.text, fontWeight: '700' }}>
                {Math.round(m.confidence * 100)}%
              </AppText>
            </View>
            {/* Selection is shown by the tick too, not by color alone. */}
            <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={selected ? c.brandText : c.textSecondary} />
          </Pressable>
        );
      })}

      {stage.source !== 'plantnet' && onlineAvailable && !online ? (
        <Card tone="ai">
          <AppText variant="headline" color="aiText">
            Not right? Ask Pl@ntNet
          </AppText>
          <AppText color="aiText">
            Pl@ntNet is a plant-specialist AI and much more accurate than the on-phone one. It sends this photo to Pl@ntNet to
            identify it. You can turn this off in Settings.
          </AppText>
          <View style={{ flexDirection: 'row' }}>
            <PrimaryButton label="Use Pl@ntNet" variant="ai" onPress={() => tryOnline(stage.photo)} />
          </View>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip
          label={showAll ? 'Hide list' : stage.matches.length > 0 ? 'None of these? Choose from list' : 'Choose from list'}
          onPress={() => setShowAll((v) => !v)}
        />
      </View>
      {showAll ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {[...allSpecies]
            .sort((a, b) => a.commonName.localeCompare(b.commonName))
            .map((s) => (
              <Chip kind="radio"
                key={s.key}
                label={s.commonName}
                selected={speciesKey === s.key}
                onPress={() => {
                  setChosenKey(s.key);
                  setShowAll(false);
                }}
              />
            ))}
        </View>
      ) : null}

      {profile ? (
        <>
          <Card>
            <SectionTitle>Name</SectionTitle>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder={profile.commonName}
              placeholderTextColor={c.textSecondary}
              accessibilityLabel="Plant name"
              returnKeyType="done"
              style={[
                inputText,
                {
                  color: c.text,
                  backgroundColor: hexAlpha(c.textSecondary, 0.08),
                  borderWidth: 1,
                  borderColor: c.glassBorder,
                  borderRadius: radius.small,
                  paddingHorizontal: space.md,
                  paddingVertical: space.md,
                  minHeight: 48,
                },
              ]}
            />
          </Card>

          <Card>
            <SectionTitle>How much light does it get?</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {LIGHTS.map((o) => (
                <Chip kind="radio" key={o.key} label={o.label} selected={light === o.key} onPress={() => setLight(o.key)} />
              ))}
            </View>
          </Card>

          <Card>
            <SectionTitle>Does the pot drain?</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {DRAINAGE.map((o) => (
                <Chip kind="radio" key={o.key} label={o.label} selected={drainage === o.key} onPress={() => setDrainage(o.key)} />
              ))}
            </View>
          </Card>
        </>
      ) : null}

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <PrimaryButton label="Cancel" variant="secondary" onPress={() => leave(stage.photo)} />
        <PrimaryButton label="Create care plan" onPress={create} disabled={saving || !profile} />
      </View>
    </Screen>
  );
}
