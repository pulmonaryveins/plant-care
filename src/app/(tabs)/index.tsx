import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Pressable, View } from 'react-native';

import { PlantImage, TaskRow } from '@/components/plant';
import { AppText, Card, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { groupTasks, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { setTaskDone, syncTasks } from '@/services/care/tasks';
import { estimateMinutes, formatDay, toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { space, useColors } from '@/theme';

export default function TodayScreen() {
  const db = useSQLiteContext();
  const c = useColors();
  const settings = useAppStore((s) => s.settings);
  const now = new Date();
  const today = toDayKey(now);
  const data = useDbQuery(`today:${today}`, async (d) => {
    await syncTasks(d, today);
    return { plants: await listPlants(d), tasks: await listTasksForDay(d, today), latest: await latestCheckInDays(d) };
  });
  const dateLabel = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  if (!data) return <Screen title="Today" subtitle={dateLabel}>{null}</Screen>;

  const { plants, tasks, latest } = data;
  const names = new Map(plants.map((p) => [p.id, p.nickname]));
  const open = tasks.filter((t) => t.doneAt === null);
  const groups = groupTasks(tasks);
  const dueCheckIns = plantsDueForCheckIn(plants, latest, settings.checkInCadence, today);

  const toggle = async (t: CareTask) => {
    await setTaskDone(db, t, t.doneAt === null, new Date());
    await afterChange(db);
  };
  const markAll = async () => {
    for (const t of open) await setTaskDone(db, t, true, new Date());
    await afterChange(db);
  };

  const summary =
    open.length === 0
      ? 'All done for today'
      : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left · about ${estimateMinutes(open.map((t) => t.kind))} min`;

  return (
    <Screen title="Today" subtitle={dateLabel}>
      {onVacation(settings, today) ? (
        <Card tone="brand">
          <AppText variant="headline" color="brandText">
            Vacation mode is on
          </AppText>
          <AppText color="brandText">
            On until {formatDay(settings.vacationUntil!)}. Tasks wait here for when you are back.
          </AppText>
        </Card>
      ) : null}

      {plants.length === 0 ? (
        <Card>
          <AppText variant="headline">No plants yet</AppText>
          <AppText color="textSecondary">Add your first plant and you will get one simple task a day.</AppText>
          <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
            <PrimaryButton label="Add a plant" onPress={() => router.push('/add-plant')} />
          </View>
        </Card>
      ) : (
        <>
          <AppText variant="title" accessibilityLiveRegion="polite">
            {summary}
          </AppText>
          {tasks.length === 0 ? (
            <AppText color="textSecondary">Nothing to water today. Enjoy your plants.</AppText>
          ) : null}
          <TaskGroup title="Water" tasks={groups.water} names={names} onToggle={toggle} />
          <TaskGroup title="Plan steps" tasks={groups.planSteps} names={names} onToggle={toggle} />
          <TaskGroup title="Other care" tasks={groups.other} names={names} onToggle={toggle} />
          {open.length > 1 ? (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Mark all done" onPress={markAll} />
            </View>
          ) : null}
        </>
      )}

      {dueCheckIns.length > 0 ? (
        <Card tone="ai">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Ionicons name="camera-outline" size={20} color={c.aiText} />
            <AppText variant="headline" color="aiText">
              Photo check-in due
            </AppText>
          </View>
          <AppText color="aiText">Two quick photos let the app spot problems early.</AppText>
          {dueCheckIns.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(p.id) } })}
              accessibilityRole="button"
              accessibilityLabel={`Start check-in for ${p.nickname}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
              <PlantImage plant={p} size={36} round />
              <AppText color="aiText" style={{ flex: 1, fontWeight: '600' }}>
                {p.nickname}
              </AppText>
              <Ionicons name="chevron-forward" size={18} color={c.aiText} />
            </Pressable>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

function TaskGroup({
  title,
  tasks,
  names,
  onToggle,
}: {
  title: string;
  tasks: CareTask[];
  names: Map<number, string>;
  onToggle: (t: CareTask) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <Card>
      <SectionTitle>{title}</SectionTitle>
      {title === 'Water' ? (
        <AppText variant="caption" color="textSecondary">
          Feel the soil first. Water only if the top is dry; skip it if it is still damp.
        </AppText>
      ) : null}
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} plantName={names.get(t.plantId) ?? ''} onToggle={() => onToggle(t)} />
      ))}
    </Card>
  );
}
