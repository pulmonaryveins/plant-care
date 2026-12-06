import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, TextInput, View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { goBack } from '@/components/navigation';
import { PhotoView, PlantImage } from '@/components/plant';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { identifier, type SpeciesMatch } from '@/services/ai';
import { allSpecies, getCareProfile } from '@/services/care/careBook';
import { buildCarePlan, createPlant, type Drainage, type Light } from '@/services/care/plants';
import { deletePhoto, savePhoto } from '@/services/photos/photoStore';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { radius, space, type as typeScale, useColors } from '@/theme';

type Stage =
  | { kind: 'camera' }
  | { kind: 'identifying' }
  | { kind: 'notPlant'; photo: string }
  | { kind: 'confirm'; photo: string; matches: SpeciesMatch[]; failed: boolean };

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
  const [stage, setStage] = useState<Stage>({ kind: 'camera' });
  const [download, setDownload] = useState<number | null>(null);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [nickname, setNickname] = useState('');
  const [light, setLight] = useState<Light>('medium');
  const [drainage, setDrainage] = useState<Drainage>('yes');
  const [saving, setSaving] = useState(false);

  // Start loading the model while the user takes the photo (first time: one download, then cached).
  useEffect(() => {
    identifier.prepare((f) => setDownload(f)).then(
      () => setDownload(null),
      () => setDownload(null),
    );
  }, []);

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
          setStage({ kind: 'identifying' });
          const photo = await savePhoto(uri!);
          if (!identifier.real) {
            // Expo Go can't run the model: don't pretend, go straight to the list.
            setShowAll(true);
            setStage({ kind: 'confirm', photo, matches: [], failed: false });
            return;
          }
          try {
            const result = await identifier.identify(photo);
            if (!result.isPlant) {
              setStage({ kind: 'notPlant', photo });
              return;
            }
            const matches = result.matches.slice(0, 3);
            // Only pre-select a confident match; when unsure the user has to pick, because the wrong species means the wrong care.
            setChosenKey(matches[0] && matches[0].confidence >= UNSURE ? matches[0].speciesKey : null);
            setShowAll(matches.length === 0);
            setStage({ kind: 'confirm', photo, matches, failed: false });
          } catch (e) {
            console.warn('identify failed', e);
            setShowAll(true);
            setStage({ kind: 'confirm', photo, matches: [], failed: true });
          }
        }}
      />
    );
  }

  if (stage.kind === 'identifying') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.xl, backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.ai} />
        <AppText variant="headline">Recognising your plant…</AppText>
        <AppText color="textSecondary" style={{ textAlign: 'center' }}>
          {download !== null
            ? `First time only: downloading plant recognition (${Math.round(download * 100)}%). Best on Wi-Fi.`
            : 'Running on your iPhone. Your photo stays here.'}
        </AppText>
      </View>
    );
  }

  if (stage.kind === 'notPlant') {
    return (
      <Screen title="That doesn't look like a plant">
        <PhotoView name={stage.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }} label="Your photo" />
        <AppText color="textSecondary">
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
              setShowAll(true);
              setStage({ kind: 'confirm', photo: stage.photo, matches: [], failed: false });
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
    const id = await createPlant(
      db,
      {
        nickname: nickname.trim() || profile.commonName,
        speciesKey: profile.key,
        photoFile: stage.photo,
        plan: buildCarePlan(profile, light, drainage, careDays, today),
      },
      new Date(),
    );
    await afterChange(db);
    if (onboarding) router.replace(`/onboarding/ready?plantId=${id}`);
    else goBack();
  };

  return (
    <Screen title={stage.matches.length > 0 ? 'Is it one of these?' : 'Which plant is it?'}>
      <PhotoView name={stage.photo} style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }} label="Your photo" />

      {stage.failed ? (
        <AppText color="textSecondary">Plant recognition could not run. Pick your plant from the list below.</AppText>
      ) : null}
      {!identifier.real ? (
        <AppText color="textSecondary">Plant recognition runs in the web version. Pick your plant from the list.</AppText>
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
            accessibilityState={{ selected }}
            accessibilityLabel={`${p.commonName}, ${Math.round(m.confidence * 100)} percent match`}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: space.md,
              padding: space.md,
              borderRadius: radius.card,
              backgroundColor: selected ? c.aiSoft : c.surface,
              borderWidth: selected ? 2 : 1,
              borderColor: selected ? c.ai : c.border,
            }}>
            <PlantImage plant={{ speciesKey: p.key, photoFile: null }} size={52} round />
            <View style={{ flex: 1 }}>
              <AppText variant="headline" color={selected ? 'aiText' : 'text'}>
                {p.commonName}
              </AppText>
              {p.scientificName ? (
                <AppText variant="caption" color="textSecondary">
                  {p.scientificName}
                </AppText>
              ) : null}
            </View>
            <AppText variant="caption" color={selected ? 'aiText' : 'textSecondary'}>
              {Math.round(m.confidence * 100)}%
            </AppText>
          </Pressable>
        );
      })}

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
              <Chip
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
                typeScale.body,
                { color: c.text, borderWidth: 1, borderColor: c.border, borderRadius: radius.small, padding: space.md, minHeight: 44 },
              ]}
            />
          </Card>

          <Card>
            <SectionTitle>How much light does it get?</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {LIGHTS.map((o) => (
                <Chip key={o.key} label={o.label} selected={light === o.key} onPress={() => setLight(o.key)} />
              ))}
            </View>
          </Card>

          <Card>
            <SectionTitle>Does the pot drain?</SectionTitle>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {DRAINAGE.map((o) => (
                <Chip key={o.key} label={o.label} selected={drainage === o.key} onPress={() => setDrainage(o.key)} />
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
