import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { BarChart, SegmentBar, type Bar } from '@/components/charts';
import { Bouncy } from '@/components/motion';
import { PlantImage, STATUS_META, TaskRow } from '@/components/plant';
import { AppText, Card, IconBubble, IconButton, PrimaryButton, ProgressBar, Screen, SectionTitle, type IconName } from '@/components/ui';
import { careLogStampsSince, latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask, DayKey, Plant } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { activityByDay, healthCounts, waterForecast, type DayCount } from '@/services/care/insights';
import { groupTasks, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { setTaskDone, syncTasks } from '@/services/care/tasks';
import { greeting } from '@/services/greeting';
import { addDays, estimateMinutes, formatDay, fromDayKey, toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { glass, radius, space, useColors } from '@/theme';

export default function TodayScreen() {
  const db = useSQLiteContext();
  const settings = useAppStore((s) => s.settings);
  const now = new Date();
  const today = toDayKey(now);
  const data = useDbQuery(`today:${today}`, async (d) => {
    await syncTasks(d, today);
    return {
      plants: await listPlants(d),
      tasks: await listTasksForDay(d, today),
      latest: await latestCheckInDays(d),
      activity: await careLogStampsSince(d, addDays(today, -6)),
    };
  });
  const eyebrow = now.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
  const addButton = <IconButton icon="add" label="Add a plant" onPress={() => router.push('/add-plant')} />;

  if (!data) {
    return (
      <Screen eyebrow={eyebrow} title={greeting(now)} action={addButton}>
        {null}
      </Screen>
    );
  }

  const { plants, tasks, latest, activity } = data;
  const byId = new Map(plants.map((p) => [p.id, p]));
  const open = tasks.filter((t) => t.doneAt === null);
  const done = tasks.length - open.length;
  const groups = groupTasks(tasks);
  const dueCheckIns = plantsDueForCheckIn(plants, latest, settings.checkInCadence, today);
  const minutes = estimateMinutes(open.map((t) => t.kind));
  const subtitle =
    plants.length === 0
      ? 'Add a plant to get started.'
      : tasks.length === 0
        ? 'Nothing to do today.'
        : open.length === 0
          ? 'All care done for today.'
          : `${open.length} ${open.length === 1 ? 'task' : 'tasks'} left · about ${minutes} min`;

  const toggle = async (t: CareTask) => {
    await setTaskDone(db, t, t.doneAt === null, new Date());
    await afterChange(db);
  };
  const markAll = async () => {
    for (const t of open) await setTaskDone(db, t, true, new Date());
    await afterChange(db);
  };

  return (
    <Screen eyebrow={eyebrow} title={greeting(now)} subtitle={subtitle} action={addButton}>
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
          <Kpis plants={plants} done={done} total={tasks.length} />
          <QuickActions checkInDue={dueCheckIns.length > 0} />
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

          {tasks.length > 0 ? (
            <View style={{ gap: space.md }}>
              <SectionTitle caption={`${done} of ${tasks.length} done`}>Today&apos;s tasks</SectionTitle>
              <TaskGroup title="Water" hint="Feel the soil first. Water only if the top is dry." tasks={groups.water} byId={byId} onToggle={toggle} />
              <TaskGroup title="Plan steps" tasks={groups.planSteps} byId={byId} onToggle={toggle} />
              <TaskGroup title="Other care" tasks={groups.other} byId={byId} onToggle={toggle} />
              {open.length > 1 ? (
                <View style={{ flexDirection: 'row' }}>
                  <PrimaryButton label="Mark all done" icon="checkmark-done" variant="secondary" onPress={markAll} />
                </View>
              ) : null}
            </View>
          ) : null}

          {dueCheckIns.length > 0 ? <CheckInsDue plants={dueCheckIns} /> : null}

          <View style={{ gap: space.md }}>
            <SectionTitle caption="How your garden is doing" action={{ label: 'Calendar', onPress: () => router.push('/calendar') }}>
              Overview
            </SectionTitle>
            <HealthCard plants={plants} />
            <WaterCard plants={plants} today={today} />
            <ActivityCard stamps={activity} today={today} />
          </View>
        </>
      )}
    </Screen>
  );
}

/** One card, three numbers side by side, and today's progress underneath. */
function Kpis({ plants, done, total }: { plants: Plant[]; done: number; total: number }) {
  const c = useColors();
  const health = healthCounts(plants);
  const items = [
    { value: String(plants.length), label: plants.length === 1 ? 'Plant' : 'Plants' },
    { value: String(health.watch + health.attention), label: 'Need care' },
    { value: `${done}/${total}`, label: 'Tasks done' },
  ];
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row' }}>
        {items.map((k, i) => (
          <View
            key={k.label}
            accessible
            accessibilityLabel={`${k.label}: ${k.value}`}
            style={{ flex: 1, minWidth: 0, gap: 2, paddingLeft: i === 0 ? 0 : space.md, borderLeftWidth: i === 0 ? 0 : 1, borderLeftColor: c.border }}>
            <AppText variant="title" numberOfLines={1} style={{ fontSize: 26, lineHeight: 32, fontWeight: '700' }}>
              {k.value}
            </AppText>
            <AppText variant="caption" color="textSecondary" numberOfLines={1}>
              {k.label}
            </AppText>
          </View>
        ))}
      </View>
      <ProgressBar value={total === 0 ? 1 : done / total} label={total === 0 ? 'Nothing due today' : `${done} of ${total} tasks done`} />
    </Card>
  );
}

/** Four shortcuts; the most useful one right now is filled. */
function QuickActions({ checkInDue }: { checkInDue: boolean }) {
  const c = useColors();
  const actions: { label: string; icon: IconName; go: () => void; hot: boolean }[] = [
    { label: 'Check-in', icon: 'scan-outline', go: () => router.push('/check-in'), hot: checkInDue },
    { label: 'Add plant', icon: 'add-circle-outline', go: () => router.push('/add-plant'), hot: !checkInDue },
    { label: 'Ask', icon: 'chatbubble-ellipses-outline', go: () => router.push('/ask'), hot: false },
    { label: 'Calendar', icon: 'calendar-outline', go: () => router.push('/calendar'), hot: false },
  ];
  return (
    <View style={{ flexDirection: 'row', gap: space.sm }}>
      {actions.map((a) => (
        <Bouncy
          key={a.label}
          onPress={a.go}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          style={[
            a.hot ? { backgroundColor: c.brand, borderWidth: 1, borderColor: c.brand } : glass(c),
            { flex: 1, minWidth: 0, alignItems: 'center', gap: 6, paddingVertical: space.md, paddingHorizontal: 2, borderRadius: radius.small },
          ]}>
          <Ionicons name={a.icon} size={22} color={a.hot ? c.onBrand : c.text} />
          <AppText variant="caption" numberOfLines={1} style={{ fontWeight: '600', color: a.hot ? c.onBrand : c.text }}>
            {a.label}
          </AppText>
        </Bouncy>
      ))}
    </View>
  );
}

function TaskGroup({ title, hint, tasks, byId, onToggle }: { title: string; hint?: string; tasks: CareTask[]; byId: Map<number, Plant>; onToggle: (t: CareTask) => void }) {
  if (tasks.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ gap: 2 }}>
        <AppText variant="headline" accessibilityRole="header" aria-level={3}>
          {title}
        </AppText>
        {hint ? (
          <AppText variant="caption" color="textSecondary">
            {hint}
          </AppText>
        ) : null}
      </View>
      {tasks.map((t) => (
        <TaskRow key={t.id} task={t} plant={byId.get(t.plantId)} onToggle={() => onToggle(t)} />
      ))}
    </View>
  );
}

function CheckInsDue({ plants }: { plants: Plant[] }) {
  const c = useColors();
  return (
    <View style={{ gap: space.md }}>
      <SectionTitle caption="Two quick photos help spot problems early." action={{ label: 'All', onPress: () => router.push('/check-in') }}>
        Photo check-ins due
      </SectionTitle>
      <Card style={{ paddingVertical: space.sm, gap: 0 }}>
        {plants.map((p, i) => (
          <Bouncy
            key={p.id}
            onPress={() => router.push({ pathname: '/check-in/[plantId]', params: { plantId: String(p.id) } })}
            accessibilityRole="button"
            accessibilityLabel={`Start check-in for ${p.nickname}`}
            scaleTo={0.98}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 56, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.border }}>
            <View style={{ width: 40, height: 40 }}>
              <PlantImage plant={p} size={40} round />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <AppText variant="headline" numberOfLines={1}>
                {p.nickname}
              </AppText>
              <AppText variant="caption" color="textSecondary">
                {STATUS_META[p.status].label}
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Bouncy>
        ))}
      </Card>
    </View>
  );
}

/** Card with a chart title, the headline number and the chart. */
function ChartCard({ title, value, unit, children }: { title: string; value: string; unit: string; children: ReactNode }) {
  return (
    <Card style={{ gap: space.md }}>
      <View style={{ gap: 2 }}>
        <AppText variant="headline" accessibilityRole="header" aria-level={3}>
          {title}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <AppText variant="title" style={{ fontSize: 26, lineHeight: 32, fontWeight: '700' }}>
            {value}
          </AppText>
          <AppText variant="caption" color="textSecondary">
            {unit}
          </AppText>
        </View>
      </View>
      {children}
    </Card>
  );
}

function HealthCard({ plants }: { plants: Plant[] }) {
  const c = useColors();
  const h = healthCounts(plants);
  const total = h.healthy + h.watch + h.attention;
  return (
    <ChartCard title="Plant health" value={total === 0 ? '0%' : `${Math.round((h.healthy / total) * 100)}%`} unit="healthy">
      <SegmentBar
        unit="plants"
        segments={(['healthy', 'watch', 'attention'] as const).map((s) => ({
          key: s,
          label: STATUS_META[s].label,
          value: h[s],
          color: c[STATUS_META[s].fg],
          icon: STATUS_META[s].icon,
        }))}
      />
    </ChartCard>
  );
}

const dayName = (day: DayKey, style: 'short' | 'long') => fromDayKey(day).toLocaleDateString('en-US', { weekday: style });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function toBars(days: DayCount[], today: DayKey, describe: (d: DayCount, name: string) => string): Bar[] {
  return days.map((d) => ({
    key: d.day,
    label: d.day === today ? 'Today' : dayName(d.day, 'short'),
    value: d.count,
    description: describe(d, d.day === today ? 'Today' : dayName(d.day, 'long')),
  }));
}

function WaterCard({ plants, today }: { plants: Plant[]; today: DayKey }) {
  const c = useColors();
  const { days, overdue } = waterForecast(plants, today);
  const week = days.reduce((n, d) => n + d.count, 0);
  const bars = toBars(days, today, (d, name) =>
    `${name}: ${plural(d.count, 'plant', 'plants')} to water${d.day === today && overdue > 0 ? ` (${overdue} overdue)` : ''}`,
  );
  return (
    <ChartCard title="Watering, next 7 days" value={String(week)} unit={week === 1 ? 'plant due' : 'plants due'}>
      <BarChart bars={bars} color={c.waterText} initial={0} />
    </ChartCard>
  );
}

function ActivityCard({ stamps, today }: { stamps: string[]; today: DayKey }) {
  const c = useColors();
  const days = activityByDay(stamps, today);
  const week = days.reduce((n, d) => n + d.count, 0);
  const bars = toBars(days, today, (d, name) => `${name}: ${plural(d.count, 'care action', 'care actions')}`);
  return (
    <ChartCard title="Care activity, last 7 days" value={String(week)} unit={week === 1 ? 'action' : 'actions'}>
      <BarChart bars={bars} color={c.brand} />
      <AppText variant="caption" color="textSecondary">
        Watering, plan steps and check-ins you logged.
      </AppText>
    </ChartCard>
  );
}
