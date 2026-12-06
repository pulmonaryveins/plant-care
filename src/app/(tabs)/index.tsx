import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { Bouncy } from '@/components/motion';
import { PlantImage, TaskRow } from '@/components/plant';
import { AppText, Card, HeroHeader, IconBubble, IconButton, PrimaryButton, ProgressBar, Screen, SectionTitle } from '@/components/ui';
import { latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { groupTasks, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { setTaskDone, syncTasks } from '@/services/care/tasks';
import { estimateMinutes, formatDay, toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { space, useColors } from '@/theme';

/** How far the summary card reaches up into the green header. */
const OVERLAP = 56;

function greeting(now: Date): string {
  const h = now.getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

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

  const hero = (
    <HeroHeader bottomSpace={OVERLAP + space.lg}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="largeTitle" accessibilityRole="header" style={{ color: c.onHeader }}>
            {greeting(now)}
          </AppText>
          <AppText style={{ color: c.onHeaderSecondary }}>{dateLabel}</AppText>
        </View>
        <IconButton icon="add" label="Add a plant" onHeader onPress={() => router.push('/add-plant')} />
      </View>
    </HeroHeader>
  );

  if (!data) {
    return (
      <Screen hero={hero} overlap={OVERLAP}>
        {null}
      </Screen>
    );
  }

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

  return (
    <Screen hero={hero} overlap={OVERLAP}>
      {plants.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: space.xl }}>
          <IconBubble icon="leaf" size={72} />
          <AppText variant="title" style={{ textAlign: 'center' }}>
            No plants yet
          </AppText>
          <AppText color="textSecondary" style={{ textAlign: 'center' }}>
            Add your first plant and you will get one simple task a day.
          </AppText>
          <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
            <PrimaryButton label="Add a plant" icon="add" onPress={() => router.push('/add-plant')} />
          </View>
        </Card>
      ) : (
        <>
          <Summary done={tasks.length - open.length} total={tasks.length} minutes={estimateMinutes(open.map((t) => t.kind))} />
          {onVacation(settings, today) ? (
            <Card tone="brand" style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
              <IconBubble icon="airplane-outline" tone="solid" />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline" color="brandText">
                  Vacation mode is on
                </AppText>
                <AppText color="brandText">Until {formatDay(settings.vacationUntil!)}. Tasks wait here for when you are back.</AppText>
              </View>
            </Card>
          ) : null}
          <TaskGroup title="Water" icon="water-outline" tasks={groups.water} names={names} onToggle={toggle} />
          <TaskGroup title="Plan steps" icon="clipboard-outline" tasks={groups.planSteps} names={names} onToggle={toggle} />
          <TaskGroup title="Other care" icon="leaf-outline" tasks={groups.other} names={names} onToggle={toggle} />
          {open.length > 1 ? (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Mark all done" icon="checkmark-done" onPress={markAll} />
            </View>
          ) : null}
        </>
      )}

      {dueCheckIns.length > 0 ? (
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <IconBubble icon="camera-outline" tone="ai" />
            <View style={{ flex: 1 }}>
              <SectionTitle>Photo check-in due</SectionTitle>
              <AppText variant="caption" color="textSecondary">
                Two quick photos help spot problems early.
              </AppText>
            </View>
          </View>
          {dueCheckIns.map((p) => (
            <Bouncy
              key={p.id}
              onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(p.id) } })}
              accessibilityRole="button"
              accessibilityLabel={`Start check-in for ${p.nickname}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 }}>
              <PlantImage plant={p} size={44} round />
              <AppText variant="headline" style={{ flex: 1 }}>
                {p.nickname}
              </AppText>
              <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
            </Bouncy>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

/** The day at a glance: tasks left, time it takes, and progress. */
function Summary({ done, total, minutes }: { done: number; total: number; minutes: number }) {
  const c = useColors();
  const left = total - done;
  const allDone = left === 0;
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }} accessible accessibilityLiveRegion="polite">
        {allDone ? (
          <IconBubble icon="checkmark" tone="solid" size={56} />
        ) : (
          <AppText variant="largeTitle" style={{ fontSize: 48, lineHeight: 54, color: c.brandText, minWidth: 40 }}>
            {left}
          </AppText>
        )}
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title">
            {allDone ? (total === 0 ? 'Nothing due today' : 'All done for today') : left === 1 ? 'task left today' : 'tasks left today'}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {total === 0 ? 'Enjoy your plants.' : allDone ? 'Your plants are looked after.' : `About ${minutes} min`}
          </AppText>
        </View>
        {!allDone ? <Ionicons name="time-outline" size={22} color={c.textSecondary} /> : null}
      </View>
      {total > 0 ? (
        <View style={{ gap: space.xs }}>
          <ProgressBar value={done / total} label={`${done} of ${total} tasks done`} />
          <AppText variant="caption" color="textSecondary">
            {done} of {total} done
          </AppText>
        </View>
      ) : null}
    </Card>
  );
}

function TaskGroup({
  title,
  icon,
  tasks,
  names,
  onToggle,
}: {
  title: string;
  icon: 'water-outline' | 'clipboard-outline' | 'leaf-outline';
  tasks: CareTask[];
  names: Map<number, string>;
  onToggle: (t: CareTask) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <IconBubble icon={icon} size={32} />
        <SectionTitle>{title}</SectionTitle>
      </View>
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
