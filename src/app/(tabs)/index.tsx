import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useEffect, useRef } from 'react';
import { View } from 'react-native';

import { PlantImage, TaskRow } from '@/components/plant';
import { Bouncy, LeafBurst, Sway, useBurstTrigger } from '@/components/motion';
import { AppText, Card, IconBubble, PrimaryButton, ProgressBar, Screen, SectionTitle } from '@/components/ui';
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
          <View style={{ alignItems: 'center', paddingVertical: space.sm }}>
            <Sway>
              <IconBubble icon="leaf" size={72} />
            </Sway>
          </View>
          <AppText variant="headline">No plants yet</AppText>
          <AppText color="textSecondary">Add your first plant and you will get one simple task a day.</AppText>
          <View style={{ flexDirection: 'row', paddingTop: space.sm }}>
            <PrimaryButton label="Add a plant" icon="add" onPress={() => router.push('/add-plant')} />
          </View>
        </Card>
      ) : (
        <>
          <DailyGrowth done={tasks.length - open.length} total={tasks.length} summary={summary} />
          <TaskGroup title="Water" tasks={groups.water} names={names} onToggle={toggle} />
          <TaskGroup title="Plan steps" tasks={groups.planSteps} names={names} onToggle={toggle} />
          <TaskGroup title="Other care" tasks={groups.other} names={names} onToggle={toggle} />
          {open.length > 1 ? (
            <View style={{ flexDirection: 'row' }}>
              <PrimaryButton label="Mark all done" icon="checkmark-done" onPress={markAll} />
            </View>
          ) : null}
        </>
      )}

      {dueCheckIns.length > 0 ? (
        <Card tone="ai">
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <IconBubble icon="camera" tone="ai" size={36} />
            <AppText variant="headline" color="aiText">
              Photo check-in due
            </AppText>
          </View>
          <AppText color="aiText">Two quick photos let the app spot problems early.</AppText>
          {dueCheckIns.map((p) => (
            <Bouncy
              key={p.id}
              scaleTo={0.97}
              onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(p.id) } })}
              accessibilityRole="button"
              accessibilityLabel={`Start check-in for ${p.nickname}`}
              style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 44 }}>
              <PlantImage plant={p} size={36} round />
              <AppText color="aiText" style={{ flex: 1, fontWeight: '600' }}>
                {p.nickname}
              </AppText>
              <Ionicons name="chevron-forward" size={18} color={c.aiText} />
            </Bouncy>
          ))}
        </Card>
      ) : null}
    </Screen>
  );
}

type IconName = keyof typeof Ionicons.glyphMap;

/** Growth stage for the day's progress: seed → sprout → leafy → in bloom. */
function stageFor(fraction: number): { icon: IconName; label: string } {
  if (fraction >= 1) return { icon: 'flower', label: 'In bloom' };
  if (fraction >= 0.5) return { icon: 'leaf', label: 'Growing' };
  if (fraction > 0) return { icon: 'leaf-outline', label: 'Sprouting' };
  return { icon: 'ellipse', label: 'Seed' };
}

/** The day as a little plant that grows while tasks get done, with a burst when it blooms. */
function DailyGrowth({ done, total, summary }: { done: number; total: number; summary: string }) {
  const fraction = total === 0 ? 1 : done / total;
  const stage = stageFor(fraction);
  const [burst, fire] = useBurstTrigger();
  const wasComplete = useRef(fraction >= 1);
  useEffect(() => {
    if (fraction >= 1 && !wasComplete.current && total > 0) fire();
    wasComplete.current = fraction >= 1;
  }, [fraction, total, fire]);

  return (
    <Card tone="sun">
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View>
          <Sway>
            <IconBubble icon={stage.icon} tone={fraction >= 1 ? 'sun' : 'brand'} size={56} />
          </Sway>
          <LeafBurst trigger={burst} size={56} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="title" accessibilityLiveRegion="polite">
            {summary}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {total === 0 ? 'Nothing to water today. Enjoy your plants.' : `Today's plant: ${stage.label} · ${done} of ${total} done`}
          </AppText>
        </View>
      </View>
      {total > 0 ? <ProgressBar value={fraction} label={`${done} of ${total} tasks done`} /> : null}
    </Card>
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <IconBubble icon={title === 'Water' ? 'water' : title === 'Plan steps' ? 'clipboard' : 'sparkles'} size={32} />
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
