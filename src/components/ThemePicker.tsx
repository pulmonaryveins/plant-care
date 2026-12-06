import Ionicons from '@expo/vector-icons/Ionicons';
import { useColorScheme, View } from 'react-native';

import { radius, softShadow, space, THEMES, useColors, type ThemeInfo, type ThemeName } from '@/theme';
import { Bouncy } from './motion';
import { AppText } from './ui';

/** A tiny preview of a theme: its header, a card and a button in its colors. */
function Preview({ theme }: { theme: ThemeInfo }) {
  const dark = useColorScheme() === 'dark';
  const t = dark ? theme.dark : theme.light;
  return (
    <View style={{ height: 80, borderRadius: radius.small, overflow: 'hidden', backgroundColor: t.background }}>
      <View style={{ height: 34, backgroundColor: t.header, borderBottomLeftRadius: 14, borderBottomRightRadius: 14 }} />
      <View
        style={{
          position: 'absolute',
          left: 10,
          right: 10,
          top: 22,
          height: 26,
          borderRadius: 9,
          backgroundColor: t.surface,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 7,
          gap: 5,
        }}>
        <View style={{ width: 13, height: 13, borderRadius: 7, backgroundColor: t.brandSoft }} />
        <View style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: t.border }} />
      </View>
      <View style={{ position: 'absolute', left: 10, right: 10, bottom: 8, height: 16, borderRadius: 8, backgroundColor: t.brand }} />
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
            style={[
              {
                flexBasis: '45%',
                flexGrow: 1,
                padding: space.sm,
                gap: space.sm,
                borderRadius: radius.card,
                backgroundColor: c.surface,
                borderWidth: 2,
                borderColor: selected ? c.brand : c.border,
              },
              selected ? softShadow() : null,
            ]}>
            <Preview theme={theme} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 24 }}>
              <Ionicons name={selected ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={selected ? c.brand : c.textSecondary} />
              <AppText variant="caption" style={{ fontWeight: '600', flex: 1 }}>
                {theme.label}
              </AppText>
            </View>
          </Bouncy>
        );
      })}
    </View>
  );
}
