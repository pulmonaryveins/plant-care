import Ionicons from '@expo/vector-icons/Ionicons';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { glass, hexAlpha, radius, space, useColors } from '@/theme';
import { Backdrop } from './Backdrop';
import { useLiveCamera } from './liveCamera';
import { Bouncy } from './motion';
import { AppText, IconButton, PrimaryButton } from './ui';

export interface Shot {
  title: string;
  hint: string;
  optional?: boolean;
}

const WEB = Platform.OS === 'web';
// Drawn on top of the live camera image, so plain white reads on any photo.
const ON_CAMERA = 'rgba(255,255,255,0.92)';

/**
 * Walks through one or more photos. Returns a uri per shot (null when an optional shot is skipped).
 * Scan-screen look: round glass buttons, corner focus marks, the instruction in a glass toast.
 * Web shows the live back camera in the frame (getUserMedia) and grabs the frame on the shutter; if the camera
 * is blocked or missing it falls back to Safari's own camera sheet (image picker).
 */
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
  const { attach: attachVideo, capture: captureFrame, status: liveStatus } = useLiveCamera(WEB);
  const shot = shots[uris.length];
  const granted = permission?.granted ?? false;
  const canShoot = WEB || granted;
  // Something real is on screen behind the controls: native camera or the web live preview.
  const onCamera = WEB ? liveStatus === 'live' : granted;
  const noLive = liveStatus === 'denied' || liveStatus === 'unavailable';

  const next = (uri: string | null) => {
    const all = [...uris, uri];
    if (all.length === shots.length) onDone(all);
    else setUris(all);
  };

  const capture = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (WEB) {
        const frame = liveStatus === 'live' ? await captureFrame() : null;
        if (frame) next(frame);
        else {
          const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
          if (!r.canceled) next(r.assets[0].uri);
        }
      } else {
        const pic = await camera.current?.takePictureAsync({ quality: 0.7 });
        if (pic) next(pic.uri);
      }
    } finally {
      setBusy(false);
    }
  };

  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
    if (!r.canceled) next(r.assets[0].uri);
  };

  const mark = onCamera ? ON_CAMERA : c.brand;

  return (
    <View style={{ flex: 1, backgroundColor: WEB && noLive ? c.background : 'black' }}>
      {WEB ? (
        noLive ? (
          <Backdrop />
        ) : (
          <video
            ref={attachVideo}
            autoPlay
            playsInline
            muted
            aria-hidden
            style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }}
          />
        )
      ) : granted ? (
        <CameraView ref={camera} style={StyleSheet.absoluteFill} facing="back" />
      ) : null}

      <View
        style={{
          flex: 1,
          width: '100%',
          maxWidth: 640,
          alignSelf: 'center',
          paddingTop: insets.top + space.sm,
          paddingBottom: insets.bottom + space.lg,
          paddingHorizontal: space.lg,
          gap: space.md,
        }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <IconButton icon="close" label="Cancel" onPress={onCancel} strong />
          {/* Progress only makes sense with more than one photo (check-ins take two; adding a plant takes one). */}
          {shots.length > 1 ? (
          <View
            accessible
            accessibilityLabel={`Photo ${uris.length + 1} of ${shots.length}`}
            style={[glass(c, true), { flexDirection: 'row', gap: 6, paddingHorizontal: space.md, paddingVertical: 10, borderRadius: radius.pill }]}>
            {shots.map((s, i) => (
              <View
                key={s.title}
                style={{ width: i === uris.length ? 20 : 8, height: 8, borderRadius: 4, backgroundColor: i <= uris.length ? c.brand : hexAlpha(c.text, 0.22) }}
              />
            ))}
          </View>
          ) : null}
          <View style={{ width: 44 }} />
        </View>

        {shot ? (
          <View style={{ alignItems: 'center', gap: space.xs }}>
            <View style={[glass(c, true), { maxWidth: '100%', borderRadius: radius.pill, paddingHorizontal: space.lg, paddingVertical: space.sm }]}>
              <AppText variant="headline" accessibilityRole="header" style={{ textAlign: 'center' }}>
                {shot.title}
              </AppText>
            </View>
            <AppText variant="caption" color={onCamera ? undefined : 'textSecondary'} style={[{ textAlign: 'center', paddingHorizontal: space.sm }, onCamera ? { color: ON_CAMERA, textShadowColor: 'rgba(0,0,0,0.6)', textShadowRadius: 3, textShadowOffset: { width: 0, height: 1 } } : null]}>
              {shot.hint}
            </AppText>
          </View>
        ) : null}

        <View style={{ flex: 1, margin: space.lg, justifyContent: 'center', alignItems: 'center' }}>
          {canShoot ? (
            <>
              <Corners color={mark} />
              {WEB && noLive ? (
                // No live view here: one tap opens the iPhone camera (Safari only allows that after a tap).
                <View style={{ alignItems: 'center', gap: space.md, paddingHorizontal: space.lg }}>
                  <Bouncy
                    onPress={capture}
                    accessibilityRole="button"
                    accessibilityLabel="Open camera"
                    style={{ width: 88, height: 88, borderRadius: 44, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
                    <Ionicons name="camera" size={38} color={c.onBrand} />
                  </Bouncy>
                  <AppText variant="headline">Open camera</AppText>
                  {liveStatus === 'denied' ? (
                    <AppText variant="caption" color="textSecondary" style={{ textAlign: 'center' }}>
                      For the live view here, allow the camera: Settings → Apps → Safari → Camera → Allow, then reopen this page.
                    </AppText>
                  ) : null}
                </View>
              ) : null}
              {WEB && liveStatus === 'starting' ? (
                <AppText variant="caption" style={{ color: ON_CAMERA }}>
                  Starting camera…
                </AppText>
              ) : null}
            </>
          ) : (
            <View style={[glass(c, true), { borderRadius: radius.card, padding: space.lg, gap: space.md, alignSelf: 'stretch' }]}>
              <AppText variant="title">Camera access needed</AppText>
              <AppText color="textSecondary">Allow the camera to photograph your plant, or choose a photo you already have.</AppText>
              {permission?.canAskAgain !== false ? (
                <View style={{ flexDirection: 'row' }}>
                  <PrimaryButton label="Allow camera" onPress={requestPermission} />
                </View>
              ) : (
                <AppText color="textSecondary">Camera is turned off for this app in iOS Settings.</AppText>
              )}
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1, alignItems: 'flex-start' }}>
            <IconButton icon="images-outline" label="Choose from photos" onPress={pick} size={52} strong />
          </View>
          <Bouncy
            onPress={capture}
            disabled={!canShoot || busy}
            accessibilityRole="button"
            accessibilityLabel="Take photo"
            aria-disabled={!canShoot || busy}
            scaleTo={0.92}
            style={[glass(c, true), { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', opacity: canShoot ? 1 : 0.45 }]}>
            <View style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="camera" size={28} color={c.onBrand} />
            </View>
          </Bouncy>
          <View style={{ flex: 1, alignItems: 'flex-end' }}>
            {shot?.optional ? (
              <Bouncy
                onPress={() => next(null)}
                accessibilityRole="button"
                accessibilityLabel="Skip this photo"
                style={[glass(c), { minHeight: 44, minWidth: 64, paddingHorizontal: space.lg, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' }]}>
                <AppText variant="headline">Skip</AppText>
              </Bouncy>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}

/** Four corner brackets framing the plant. */
function Corners({ color }: { color: string }) {
  const arm = 36;
  const w = 4;
  const corners = [
    { top: 0, left: 0, borderTopWidth: w, borderLeftWidth: w, borderTopLeftRadius: 18 },
    { top: 0, right: 0, borderTopWidth: w, borderRightWidth: w, borderTopRightRadius: 18 },
    { bottom: 0, left: 0, borderBottomWidth: w, borderLeftWidth: w, borderBottomLeftRadius: 18 },
    { bottom: 0, right: 0, borderBottomWidth: w, borderRightWidth: w, borderBottomRightRadius: 18 },
  ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {corners.map((s, i) => (
        <View key={i} style={[{ position: 'absolute', width: arm, height: arm, borderColor: color }, s]} />
      ))}
    </View>
  );
}
