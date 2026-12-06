import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, space, useColors } from '@/theme';
import { AppText, PrimaryButton, Screen } from './ui';

export interface Shot {
  title: string;
  hint: string;
  optional?: boolean;
}

/** Walks through one or more photos. Returns a uri per shot (null when an optional shot is skipped). */
export function GuidedCamera({
  shots,
  onDone,
  onCancel,
}: {
  shots: Shot[];
  onDone: (uris: (string | null)[]) => void;
  onCancel: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const camera = useRef<CameraView>(null);
  const [permission, requestPermission] = useCameraPermissions();
  const [uris, setUris] = useState<(string | null)[]>([]);
  const [busy, setBusy] = useState(false);
  const shot = shots[uris.length];

  const next = (uri: string | null) => {
    const all = [...uris, uri];
    if (all.length === shots.length) onDone(all);
    else setUris(all);
  };

  const capture = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const pic = await camera.current?.takePictureAsync({ quality: 0.7 });
      if (pic) next(pic.uri);
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) next(r.assets[0].uri);
  };

  const granted = permission?.granted ?? false;

  if (Platform.OS === 'web') {
    // Web: Safari's own camera (file input with capture) is more reliable than a live preview.
    const shoot = async () => {
      const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!r.canceled) next(r.assets[0].uri);
    };
    return (
      <Screen>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={12} style={{ padding: 4 }}>
            <Ionicons name="close" size={28} color={c.text} />
          </Pressable>
          <View style={{ flexDirection: 'row', gap: 6 }} accessible accessibilityLabel={`Photo ${uris.length + 1} of ${shots.length}`}>
            {shots.map((s, i) => (
              <View key={s.title} style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i <= uris.length ? c.brand : c.border }} />
            ))}
          </View>
          <View style={{ width: 36 }} />
        </View>
        <View style={{ alignItems: 'center', paddingVertical: space.xl }}>
          <View style={{ width: 120, height: 120, borderRadius: 60, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="camera-outline" size={56} color={c.brandText} />
          </View>
        </View>
        {shot ? (
          <View style={{ gap: space.xs }}>
            <AppText variant="title" accessibilityRole="header">
              {shot.title}
            </AppText>
            <AppText color="textSecondary">{shot.hint}</AppText>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row' }}>
          <PrimaryButton label="Take photo" onPress={shoot} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <PrimaryButton label="Choose from photos" variant="secondary" onPress={pick} />
          {shot?.optional ? <PrimaryButton label="Skip" variant="secondary" onPress={() => next(null)} /> : null}
        </View>
      </Screen>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      {granted ? (
        <CameraView ref={camera} style={{ flex: 1 }} facing="back" />
      ) : (
        <View style={{ flex: 1, justifyContent: 'center', padding: space.xl, gap: space.lg }}>
          <AppText variant="title" style={{ color: '#fff' }}>
            Camera access needed
          </AppText>
          <AppText style={{ color: '#ddd' }}>
            Allow the camera to photograph your plant, or choose a photo you already have.
          </AppText>
          {permission?.canAskAgain !== false ? (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Allow camera" onPress={requestPermission} />
            </View>
          ) : (
            <AppText style={{ color: '#ddd' }}>Camera is turned off for this app in iOS Settings.</AppText>
          )}
        </View>
      )}

      {/* Overlay: instructions on top, controls at the bottom */}
      <View style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="Cancel" hitSlop={12} style={{ padding: 4 }}>
            <Ionicons name="close" size={28} color="#fff" />
          </Pressable>
          <View
            style={{ flexDirection: 'row', gap: 6 }}
            accessible
            accessibilityLabel={`Photo ${uris.length + 1} of ${shots.length}`}>
            {shots.map((s, i) => (
              <View
                key={s.title}
                style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: i <= uris.length ? '#fff' : 'rgba(255,255,255,0.4)' }}
              />
            ))}
          </View>
          <View style={{ width: 36 }} />
        </View>
        {shot ? (
          <View style={{ backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: radius.card, padding: space.md, gap: 2 }}>
            <AppText variant="headline" style={{ color: '#fff' }}>
              {shot.title}
            </AppText>
            <AppText variant="caption" style={{ color: '#eee' }}>
              {shot.hint}
            </AppText>
          </View>
        ) : null}
      </View>

      <View
        style={{
          position: 'absolute',
          bottom: insets.bottom + space.lg,
          left: space.lg,
          right: space.lg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}>
        <Pressable onPress={pick} accessibilityRole="button" accessibilityLabel="Choose from photos" hitSlop={8} style={{ padding: 8 }}>
          <Ionicons name="images-outline" size={30} color="#fff" />
        </Pressable>
        <Pressable
          onPress={capture}
          disabled={!granted || busy}
          accessibilityRole="button"
          accessibilityLabel="Take photo"
          accessibilityState={{ disabled: !granted || busy }}
          style={{
            width: 76,
            height: 76,
            borderRadius: 38,
            borderWidth: 5,
            borderColor: '#fff',
            backgroundColor: c.brand,
            opacity: granted ? 1 : 0.4,
          }}
        />
        {shot?.optional ? (
          <Pressable onPress={() => next(null)} accessibilityRole="button" accessibilityLabel="Skip this photo" hitSlop={8} style={{ padding: 8 }}>
            <AppText variant="headline" style={{ color: '#fff' }}>
              Skip
            </AppText>
          </Pressable>
        ) : (
          <View style={{ width: 46 }} />
        )}
      </View>
    </View>
  );
}
