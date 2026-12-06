import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { ActivityIndicator, TextInput, View } from 'react-native';

import { GuidedCamera } from '@/components/GuidedCamera';
import { AppText, Card, Chip, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { identifier, type SpeciesMatch } from '@/services/ai';
import { allSpecies, getCareProfile } from '@/services/care/careBook';
import { buildCarePlan, createPlant, type Drainage, type Light } from '@/services/care/plants';
import { deletePhoto, photoUri, savePhoto } from '@/services/photos/photoStore';
import { toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { radius, space, type as typeScale, useColors } from '@/theme';

type Stage = { kind: 'camera' } | { kind: 'identifying' } | { kind: 'confirm'; photo: string; matches: SpeciesMatch[] };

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
  const [matchIndex, setMatchIndex] = useState(0);
  const [chosenKey, setChosenKey] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);
  const [nickname, setNickname] = useState('');
  const [light, setLight] = useState<Light>('medium');
  const [drainage, setDrainage] = useState<Drainage>('yes');
  const [saving, setSaving] = useState(false);

  const leave = (photo?: string) => {
    deletePhoto(photo);
    if (onboarding) router.replace('/onboarding/ready');
    else router.back();
  };

  if (stage.kind === 'camera') {
    return (
      <GuidedCamera
        shots={[{ title: 'Photograph your plant', hint: 'Get the whole plant in the frame, leaves and pot.' }]}
        onCancel={() => leave()}
        onDone={async ([uri]) => {
          setStage({ kind: 'identifying' });
          const photo = await savePhoto(uri!);
          const [matches] = await Promise.all([identifier.identify(photoUri(photo)), new Promise((r) => setTimeout(r, 1200))]);
          setStage({ kind: 'confirm', photo, matches });
        }}
      />
    );
  }

  if (stage.kind === 'identifying') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg, backgroundColor: c.background }}>
        <ActivityIndicator size="large" color={c.ai} />
        <AppText variant="headline">Identifying your plant…</AppText>
        <AppText color="textSecondary">Running on your iPhone</AppText>
      </View>
    );
  }

  const match = stage.matches[matchIndex];
  const speciesKey = chosenKey ?? match.speciesKey;
  const profile = getCareProfile(speciesKey);

  const create = async () => {
    setSaving(true);
    const today = toDayKey(new Date());
    const id = await createPlant(
      db,
      {
        nickname: nickname.trim() || profile.commonName,
        speciesKey,
        photoFile: stage.photo,
        plan: buildCarePlan(profile, light, drainage, careDays, today),
      },
      new Date(),
    );
    await afterChange(db);
    if (onboarding) router.replace(`/onboarding/ready?plantId=${id}`);
    else router.back();
  };

  return (
    <Screen title="Is this your plant?">
      <Image
        source={{ uri: photoUri(stage.photo) }}
        style={{ width: '100%', aspectRatio: 4 / 3, borderRadius: radius.card }}
        contentFit="cover"
        accessibilityLabel="Your photo"
      />
      <Card tone="ai">
        {chosenKey ? (
          <AppText variant="caption" color="aiText">
            You picked
          </AppText>
        ) : (
          <AppText variant="caption" color="aiText">
            Best match {matchIndex + 1} of {stage.matches.length} · {Math.round(match.confidence * 100)}% sure
          </AppText>
        )}
        <AppText variant="title" color="aiText">
          {profile.commonName}
        </AppText>
        {profile.scientificName ? <AppText color="aiText">{profile.scientificName}</AppText> : null}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, paddingTop: space.xs }}>
          {!chosenKey ? (
            <Chip label="Show the next match" onPress={() => setMatchIndex((i) => (i + 1) % stage.matches.length)} />
          ) : null}
          <Chip label={showAll ? 'Hide list' : 'Choose from list'} onPress={() => setShowAll((v) => !v)} />
        </View>
        {showAll ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {allSpecies.map((s) => (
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
      </Card>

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

      <View style={{ flexDirection: 'row', gap: space.md }}>
        <PrimaryButton label="Cancel" variant="secondary" onPress={() => leave(stage.photo)} />
        <PrimaryButton label="Create care plan" onPress={create} disabled={saving} />
      </View>
    </Screen>
  );
}
