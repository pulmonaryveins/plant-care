import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { View } from 'react-native';

import { GardenScene } from '@/components/GardenScene';
import { Bouncy } from '@/components/motion';
import { PlantImage, TaskRow } from '@/components/plant';
import { AppText, Card, IconBubble, PrimaryButton, Screen, SectionTitle } from '@/components/ui';
import { latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask, Plant } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { groupTasks, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { setTaskDone, syncTasks } from '@/services/care/tasks';
import { estimateMinutes, formatDay, toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { lip, radius, space, useColors } from '@/theme';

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

  if (!data) {
    return <Screen hero={<GardenScene plants={[]} onOpenPlant={() => {}} now={now} />}>{null}</Screen>;
  }

  const { plants, tasks, latest } = data;
  const byId = new Map(plants.map((p) => [p.id, p]));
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
    <Screen hero={<GardenScene plants={plants} onOpenPlant={(p) => router.push(`/plant/${p.id}`)} now={now} />}>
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
          <CareProgress done={tasks.length - open.length} total={tasks.length} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }} accessible accessibilityLiveRegion="polite">
            <Ionicons name="calendar" size={20} color={c.brandText} />
            <AppText variant="title" style={{ flex: 1, fontSize: 19 }}>
              {open.length === 0
                ? tasks.length === 0
                  ? 'Nothing due today. Enjoy your plants.'
                  : 'All done for today'
                : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left · about ${estimateMinutes(open.map((t) => t.kind))} min`}
            </AppText>
          </View>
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
          <TaskGroup title="Water" tasks={groups.water} byId={byId} onToggle={toggle} />
          <TaskGroup title="Plan steps" tasks={groups.planSteps} byId={byId} onToggle={toggle} />
          <TaskGroup title="Other care" tasks={groups.other} byId={byId} onToggle={toggle} />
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

/** Game-style track: a watering can walks toward the finish flag as tasks get done. */
function CareProgress({ done, total }: { done: number; total: number }) {
  const c = useColors();
  const finished = done === total;
  const share = total === 0 ? 1 : done / total;
  const DOTS = 12;
  const label = total === 0 ? 'Nothing due today' : finished ? 'All care done' : 'Caring today';
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${label}. ${done} of ${total} tasks done`}
      accessibilityValue={{ min: 0, max: Math.max(total, 1), now: total === 0 ? 1 : done }}
      style={{
        gap: space.md,
        padding: space.lg,
        borderRadius: radius.card,
        backgroundColor: c.header,
        borderBottomWidth: lip,
        borderBottomColor: c.brandEdge,
      }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="headline" style={{ color: c.onHeader, fontSize: 18 }}>
          {label}
        </AppText>
        <AppText variant="headline" style={{ color: c.onHeader }}>
          {done} / {total}
        </AppText>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', height: 40 }}>
        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginRight: space.sm }}>
          {Array.from({ length: DOTS }, (_, i) => (
            <View
              key={i}
              style={{ width: 9, height: 6, borderRadius: 3, backgroundColor: c.onHeader, opacity: (i + 0.5) / DOTS <= share ? 0.95 : 0.3 }}
            />
          ))}
          <View
            style={{
              position: 'absolute',
              left: `${share * 100}%`,
              marginLeft: -40 * share,
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: c.surface,
              borderBottomWidth: 3,
              borderBottomColor: c.brandEdge,
            }}>
            <Ionicons name="water" size={20} color={c.waterText} />
          </View>
        </View>
        <View
          style={{
            width: 40,
            height: 40,
            borderRadius: 20,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: finished ? '#FFD45E' : 'rgba(255,255,255,0.18)',
          }}>
          <Ionicons name={finished ? 'trophy' : 'flag'} size={20} color={finished ? '#6B4A00' : c.onHeader} />
        </View>
      </View>
    </View>
  );
}

function TaskGroup({
  title,
  tasks,
  byId,
  onToggle,
}: {
  title: string;
  tasks: CareTask[];
  byId: Map<number, Plant>;
  onToggle: (t: CareTask) => void;
}) {
  if (tasks.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="caption" color="textSecondary" accessibilityRole="header" style={{ fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase' }}>
        {title}
      </AppText>
      {title === 'Water' ? (
        <AppText variant="caption" color="textSecondary">
          Feel the soil first. Water only if the top is dry; skip it if it is still damp.
        </AppText>
      ) : null}
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} plant={byId.get(t.plantId)} onToggle={() => onToggle(t)} />
      ))}
    </View>
  );
}
