import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { View } from 'react-native';

import { TaskRow } from '@/components/plant';
import { AppText, Card, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { getSettings, latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { groupTasks, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { estimateMinutes, formatDay, toDayKey } from '@/services/scheduling/dates';
import { useColors } from '@/theme';

export default function TodayScreen() {
  const c = useColors();
  const now = new Date();
  const today = toDayKey(now);
  const data = useDbQuery(`today:${today}`, async (db) => ({
    plants: await listPlants(db),
    tasks: await listTasksForDay(db, today),
    latest: await latestCheckInDays(db),
    settings: await getSettings(db),
  }));
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  if (!data) return <Screen title="Today" subtitle={dateLabel}>{null}</Screen>;

  const { plants, tasks, latest, settings } = data;
  const names = new Map(plants.map((p) => [p.id, p.nickname]));
  const open = tasks.filter((t) => t.doneAt === null);
  const groups = groupTasks(tasks);
  const dueCheckIns = plantsDueForCheckIn(plants, latest, settings.checkInCadence, today);
  const vacation = onVacation(settings, today);

  const summary =
    open.length === 0
      ? 'All done for today'
      : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left · about ${estimateMinutes(open.map((t) => t.kind))} min`;

  return (
    <Screen title="Today" subtitle={dateLabel}>
      {vacation ? (
        <Card tone="brand">
          <AppText variant="headline" color="brandText">
            Vacation mode is on
          </AppText>
          <AppText color="brandText">No reminders until {formatDay(settings.vacationUntil!)}. Your plants&apos; schedule pauses too.</AppText>
        </Card>
      ) : null}

      {plants.length === 0 ? (
        <Card>
          <AppText variant="headline">No plants yet</AppText>
          <AppText color="textSecondary">Add your first plant and you will get one simple task a day.</AppText>
        </Card>
      ) : (
        <>
          <AppText variant="title">{summary}</AppText>
          <TaskGroup title="Water" tasks={groups.water} names={names} />
          <TaskGroup title="Plan steps" tasks={groups.planSteps} names={names} />
          <TaskGroup title="Other care" tasks={groups.other} names={names} />
          {open.length > 0 ? (
            <View style={{ flexDirection: 'row' }}>
              {/* ponytail: wired up in Phase 2 (toggle + care log). */}
              <PrimaryButton label="Mark all done" />
            </View>
          ) : null}
        </>
      )}

      {dueCheckIns.length > 0 ? (
        <Card tone="ai">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Ionicons name="camera-outline" size={20} color={c.aiText} />
            <AppText variant="headline" color="aiText">
              Photo check-in due
            </AppText>
          </View>
          <AppText color="aiText">Two quick photos let the app spot problems early.</AppText>
          {dueCheckIns.map((p) => (
            <AppText
              key={p.id}
              color="aiText"
              accessibilityRole="link"
              onPress={() => router.push(`/plant/${p.id}`)}
              style={{ fontWeight: '600', paddingVertical: 6 }}>
              {p.nickname}
            </AppText>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function TaskGroup({ title, tasks, names }: { title: string; tasks: CareTask[]; names: Map<number, string> }) {
  if (tasks.length === 0) return null;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} plantName={names.get(t.plantId) ?? ''} />
      ))}
    </Card>
  );
}
