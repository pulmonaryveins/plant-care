import Ionicons from '@expo/vector-icons/Ionicons';
import { useColorScheme, View } from 'react-native';

import { LIP, radius, space, THEMES, useColors, type ThemeInfo, type ThemeName } from '@/theme';
import { Bouncy } from './motion';
import { AppText } from './ui';

/** A tiny preview of a theme: its sky, sun, hill and a button in its colors. */
function Preview({ theme }: { theme: ThemeInfo }) {
  const dark = useColorScheme() === 'dark';
  const t = dark ? theme.dark : theme.light;
  return (
    <View
      style={{
        height: 76,
        borderRadius: radius.small,
        overflow: 'hidden',
        backgroundColor: t.skyBottom,
        backgroundImage: `linear-gradient(180deg, ${t.skyTop}, ${t.skyBottom})`,
      }}>
      <View style={{ position: 'absolute', top: 10, right: 12, width: 18, height: 18, borderRadius: 9, backgroundColor: dark ? t.sunGlow : t.sun }} />
      <View style={{ position: 'absolute', left: '-20%', right: '-20%', top: 46, height: 120, borderRadius: 999, backgroundColor: t.hillFront }} />
      <View
        style={{
          position: 'absolute',
          left: 10,
          bottom: 10,
          width: 54,
          height: 16,
          borderRadius: 8,
          backgroundColor: t.brand,
          borderBottomWidth: 3,
          borderBottomColor: t.brandLip,
        }}
      />
      <View style={{ position: 'absolute', left: 70, bottom: 10, width: 28, height: 16, borderRadius: 8, backgroundColor: t.surface }} />
    </View>
  );
}

/** Choose the app's color theme. Light/dark still follows the phone. */
export function ThemePicker({ value, onChange }: { value: ThemeName; onChange: (name: ThemeName) => void }) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {THEMES.map((theme) => {
        const selected = theme.name === value;
        return (
          <Bouncy
            key={theme.name}
            onPress={() => onChange(theme.name)}
            accessibilityRole="radio"
            accessibilityLabel={`${theme.label} colors`}
            accessibilityState={{ checked: selected }}
            scaleTo={0.94}
            style={{
              flexBasis: '45%',
              flexGrow: 1,
              padding: space.sm,
              gap: space.sm,
              borderRadius: radius.card,
              backgroundColor: c.surface,
              borderWidth: selected ? 3 : 2,
              borderColor: selected ? c.brand : c.border,
              borderBottomWidth: (selected ? 3 : 2) + LIP,
              borderBottomColor: selected ? c.brandLip : c.surfaceLip,
            }}>
            <Preview theme={theme} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 }}>
              <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={selected ? c.brand : c.textSecondary} />
              <AppText variant="caption" style={{ fontWeight: '800', flex: 1 }}>
                {theme.label}
              </AppText>
            </View>
          </Bouncy>
        );
      })}
    </View>
  );
}
