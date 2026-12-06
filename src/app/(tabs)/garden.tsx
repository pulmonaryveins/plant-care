import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { PlantCard } from '@/components/plant';
import { AppText, Card, Chip, PrimaryButton, Screen } from '@/components/ui';
import { listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { gardenInsight, needsAttention, nextTaskLabel } from '@/services/care/overview';
import { toDayKey } from '@/services/scheduling/dates';
import { space, useColors } from '@/theme';

export default function GardenScreen() {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<'all' | 'attention'>('all');
  const today = toDayKey(new Date());
  const plants = useDbQuery('garden', listPlants) ?? [];

  const attentionCount = plants.filter(needsAttention).length;
  const shown = filter === 'all' ? plants : plants.filter(needsAttention);
  const columns = width >= 700 ? 3 : 2;
  const rows = Array.from({ length: Math.ceil(shown.length / columns) }, (_, i) =>
    shown.slice(i * columns, (i + 1) * columns),
  );

  return (
    <Screen
      title="Garden"
      subtitle={`${plants.length} ${plants.length === 1 ? 'plant' : 'plants'} · ${attentionCount} need attention`}>
      <Card tone="ai">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Ionicons name="sparkles-outline" size={18} color={c.aiText} />
          <AppText variant="headline" color="aiText">
            Insight
          </AppText>
        </View>
        <AppText color="aiText">{gardenInsight(plants, today)}</AppText>
      </Card>

      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Chip label="All" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip
          label={`Needs attention (${attentionCount})`}
          selected={filter === 'attention'}
          onPress={() => setFilter('attention')}
        />
      </View>

      {shown.length === 0 ? (
        <AppText color="textSecondary">
          {plants.length === 0 ? 'No plants yet.' : 'Every plant is healthy right now.'}
        </AppText>
      ) : (
        rows.map((row, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space.md }}>
            {row.map((p) => (
              <PlantCard key={p.id} plant={p} nextTask={nextTaskLabel(p, today)} onPress={() => router.push(`/plant/${p.id}`)} />
            ))}
            {/* keep the last row's cards the same width as the others */}
            {Array.from({ length: columns - row.length }, (_, k) => (
              <View key={`pad${k}`} style={{ flex: 1 }} />
            ))}
          </View>
        ))
      )}
      <View style={{ flexDirection: 'row' }}>
        <PrimaryButton label="Add a plant" onPress={() => router.push('/add-plant')} />
      </View>
    </Screen>
  );
}
