import { router } from 'expo-router';
import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { PlantCard } from '@/components/plant';
import { AppText, Card, Chip, IconBubble, IconButton, PrimaryButton, Screen } from '@/components/ui';
import { listPlants } from '@/db/repo';
import { useDbQuery } from '@/db/useDbQuery';
import { gardenInsight, needsAttention, nextTaskLabel } from '@/services/care/overview';
import { toDayKey } from '@/services/scheduling/dates';
import { space } from '@/theme';

export default function GardenScreen() {
  const { width } = useWindowDimensions();
  const [filter, setFilter] = useState<'all' | 'attention'>('all');
  const today = toDayKey(new Date());
  const plants = useDbQuery('garden', listPlants) ?? [];

  const attentionCount = plants.filter(needsAttention).length;
  const shown = filter === 'all' ? plants : plants.filter(needsAttention);
  // One column on very narrow phones so the status pill fits on the card image.
  const columns = width >= 700 ? 3 : width < 360 ? 1 : 2;
  const rows = Array.from({ length: Math.ceil(shown.length / columns) }, (_, i) =>
    shown.slice(i * columns, (i + 1) * columns),
  );

  return (
    <Screen
      title="My garden"
      subtitle={`${plants.length} ${plants.length === 1 ? 'plant' : 'plants'} · ${attentionCount} need attention`}
      action={<IconButton icon="add" label="Add a plant" solid onPress={() => router.push('/add-plant')} />}>
      <Card tone="ai">
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconBubble icon="sparkles-outline" tone="ai" />
          <View style={{ flex: 1, gap: 2 }}>
            <AppText variant="headline" color="aiText">
              Insight
            </AppText>
            <AppText color="aiText">{gardenInsight(plants, today)}</AppText>
          </View>
        </View>
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        <Chip kind="radio" label="All" icon="leaf-outline" selected={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip kind="radio"
          icon="alert-circle-outline"
          label={`Needs attention (${attentionCount})`}
          selected={filter === 'attention'}
          onPress={() => setFilter('attention')}
        />
      </View>

      {shown.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
          <IconBubble icon={plants.length === 0 ? 'leaf' : 'checkmark-circle'} size={64} />
          <AppText color="textSecondary" style={{ textAlign: 'center' }}>
            {plants.length === 0 ? 'No plants yet.' : 'Every plant is healthy right now.'}
          </AppText>
        </Card>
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
        <PrimaryButton label="Add a plant" icon="add" onPress={() => router.push('/add-plant')} />
      </View>
    </Screen>
  );
}
