import { StyleSheet, View } from 'react-native';

import { useColors } from '@/theme';

/** Plain page background. Kept as a component so every full-screen view paints the same color. */
export function Backdrop() {
  const c = useColors();
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: c.background }]} />;
}
