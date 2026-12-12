import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { hexAlpha, space, useColors } from '@/theme';
import { AppText, type IconName } from './ui';

export interface Bar {
  key: string;
  /** Axis label under the bar, e.g. "Mon". */
  label: string;
  value: number;
  /** Full sentence for screen readers and the readout, e.g. "Monday, Dec 7: 2 care actions". */
  description: string;
}

const PLOT = 112;

/**
 * Single-series bar chart drawn with Views (no chart package). Bars sit on a baseline with rounded tops and a
 * recessive gridline at the top value. Tapping (or hovering on web) a bar selects it; the readout above the plot
 * names the selected value, so only one number is shown at a time.
 */
export function BarChart({ bars, color, initial }: { bars: Bar[]; color: string; initial?: number }) {
  const c = useColors();
  const [selected, setSelected] = useState(initial ?? bars.length - 1);
  const max = Math.max(1, ...bars.map((b) => b.value));
  const current = bars[selected];
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" color="textSecondary" aria-live="polite" numberOfLines={1}>
        {current?.description}
      </AppText>
      <View style={{ height: PLOT, justifyContent: 'flex-end' }}>
        {/* Gridlines: top value and baseline. */}
        <View aria-hidden style={{ position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <View style={{ flex: 1, height: 1, backgroundColor: hexAlpha(c.textSecondary, 0.18) }} />
          <AppText variant="caption" color="textSecondary" style={{ fontSize: 11 }}>
            {max}
          </AppText>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: PLOT - 18, gap: 2 }}>
          {bars.map((b, i) => {
            const on = i === selected;
            const h = b.value === 0 ? 2 : Math.max(6, (b.value / max) * (PLOT - 18));
            return (
              <Pressable
                key={b.key}
                onPress={() => setSelected(i)}
                onHoverIn={() => setSelected(i)}
                accessibilityRole="button"
                accessibilityLabel={b.description}
                aria-selected={on}
                style={{ flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' }}>
                <View
                  style={{
                    width: '62%',
                    maxWidth: 28,
                    height: h,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: b.value === 0 ? hexAlpha(c.textSecondary, 0.25) : on ? color : hexAlpha(color, 0.45),
                  }}
                />
              </Pressable>
            );
          })}
        </View>
        <View aria-hidden style={{ height: 1, backgroundColor: hexAlpha(c.textSecondary, 0.3) }} />
      </View>
      <View aria-hidden style={{ flexDirection: 'row', gap: 2 }}>
        {bars.map((b, i) => (
          <AppText
            key={b.key}
            variant="caption"
            color={i === selected ? 'text' : 'textSecondary'}
            numberOfLines={1}
            style={{ flex: 1, textAlign: 'center', fontSize: 11, fontWeight: i === selected ? '600' : '400' }}>
            {b.label}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export interface Segment {
  key: string;
  label: string;
  value: number;
  color: string;
  icon: IconName;
}

/** Part-to-whole bar (e.g. plant health) with a legend that repeats each part as icon + words + count. */
export function SegmentBar({ segments, unit }: { segments: Segment[]; unit: string }) {
  const c = useColors();
  const total = segments.reduce((n, s) => n + s.value, 0);
  const shown = segments.filter((s) => s.value > 0);
  return (
    <View style={{ gap: space.md }}>
      <View aria-hidden style={{ flexDirection: 'row', height: 12, gap: 2 }}>
        {shown.length === 0 ? <View style={{ flex: 1, borderRadius: 4, backgroundColor: hexAlpha(c.textSecondary, 0.18) }} /> : null}
        {shown.map((s, i) => (
          <View
            key={s.key}
            style={{
              flex: s.value,
              backgroundColor: s.color,
              borderTopLeftRadius: i === 0 ? 4 : 0,
              borderBottomLeftRadius: i === 0 ? 4 : 0,
              borderTopRightRadius: i === shown.length - 1 ? 4 : 0,
              borderBottomRightRadius: i === shown.length - 1 ? 4 : 0,
            }}
          />
        ))}
      </View>
      <View style={{ gap: space.sm }}>
        {segments.map((s) => (
          <View
            key={s.key}
            accessible
            accessibilityLabel={`${s.label}: ${s.value} ${unit}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 28 }}>
            <View style={{ width: 10, height: 10, borderRadius: 3, backgroundColor: s.color }} />
            <Ionicons name={s.icon} size={16} color={c.textSecondary} />
            <AppText style={{ flex: 1 }} numberOfLines={1}>
              {s.label}
            </AppText>
            <AppText variant="headline">{s.value}</AppText>
            <AppText variant="caption" color="textSecondary" style={{ width: 40, textAlign: 'right' }}>
              {total === 0 ? '0%' : `${Math.round((s.value / total) * 100)}%`}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}
