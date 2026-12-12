import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { useState } from 'react';
import { View } from 'react-native';

import { Bouncy } from '@/components/motion';
import { PlantImage, STATUS_META, TaskRow } from '@/components/plant';
import { AppText, Card, IconBubble, IconButton, PrimaryButton, ProgressBar, Screen, SectionTitle, type IconName } from '@/components/ui';
import { latestCheckInDays, listPlants, listTasksForDay } from '@/db/repo';
import type { CareTask, Plant } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { getCareProfile } from '@/services/care/careBook';
import { groupTasks, needsAttention, nextTaskLabel, onVacation, plantsDueForCheckIn } from '@/services/care/overview';
import { setTaskDone, syncTasks } from '@/services/care/tasks';
import { greeting } from '@/services/greeting';
import { estimateMinutes, formatDay, toDayKey } from '@/services/scheduling/dates';
import { afterChange, useAppStore } from '@/store/app';
import { glass, glow, hexAlpha, radius, space, useColors } from '@/theme';

const SEVERITY = { attention: 0, watch: 1, healthy: 2 } as const;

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

  const header = (open: number | null) => (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="caption" color="textSecondary">
          {greeting(now)} · {dateLabel}
        </AppText>
        <AppText variant="title" accessibilityRole="header" style={{ fontSize: 26, fontWeight: '700' }}>
          {open === 0 ? 'All done for today' : "It's plant care time!"}
        </AppText>
      </View>
      <IconButton icon="add" label="Add a plant" onPress={() => router.push('/add-plant')} />
    </View>
  );

  if (!data) return <Screen>{header(null)}</Screen>;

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
    <Screen>
      {header(plants.length > 0 ? open.length : null)}
      <QuickActions checkInDue={dueCheckIns.length > 0} />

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
          <Stats plants={plants} done={tasks.length - open.length} total={tasks.length} minutes={estimateMinutes(open.map((t) => t.kind))} />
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
          <FeaturedPlant plants={plants} tasks={open} today={today} onToggle={toggle} />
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
            <IconBubble icon="scan-outline" tone="ai" />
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

/** Glass panel of four shortcuts; the most useful one right now is highlighted. */
function QuickActions({ checkInDue }: { checkInDue: boolean }) {
  const c = useColors();
  const actions: { label: string; icon: IconName; go: () => void; hot: boolean }[] = [
    { label: 'Check-in', icon: 'scan', go: () => router.push('/check-in'), hot: checkInDue },
    { label: 'Add plant', icon: 'add-circle', go: () => router.push('/add-plant'), hot: !checkInDue },
    { label: 'Ask', icon: 'chatbubble-ellipses', go: () => router.push('/ask'), hot: false },
    { label: 'Garden', icon: 'leaf', go: () => router.push('/garden'), hot: false },
  ];
  return (
    <View style={[glass(c), { flexDirection: 'row', gap: space.sm, padding: space.sm, borderRadius: radius.card }]}>
      {actions.map((a) => (
        <Bouncy
          key={a.label}
          onPress={a.go}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          style={[
            {
              flex: 1,
              minWidth: 0,
              alignItems: 'center',
              gap: 6,
              paddingVertical: space.md,
              borderRadius: 18,
              backgroundColor: a.hot ? c.brand : hexAlpha(c.textSecondary, 0.1),
            },
            a.hot ? glow(c) : null,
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

/** Two glass tiles: the garden at a glance, and today's progress. */
function Stats({ plants, done, total, minutes }: { plants: Plant[]; done: number; total: number; minutes: number }) {
  const c = useColors();
  const attention = plants.filter(needsAttention).length;
  const left = total - done;
  return (
    <View style={{ flexDirection: 'row', gap: space.md }}>
      <View
        accessible
        accessibilityLabel={`${plants.length} plants, ${attention} need attention`}
        style={[glass(c), { flex: 1, minWidth: 0, borderRadius: radius.card, padding: space.md, gap: space.sm }]}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
          <AppText variant="largeTitle">{plants.length}</AppText>
          <AppText variant="caption" color="textSecondary">
            {plants.length === 1 ? 'plant' : 'plants'}
          </AppText>
        </View>
        <MiniStat icon="checkmark-circle" text={`${plants.length - attention} healthy`} fg={c.brandText} bg={c.brandSoft} />
        <MiniStat icon="alert-circle" text={`${attention} need care`} fg={c.attentionText} bg={c.attentionSoft} />
      </View>
      <View style={[glass(c), { flex: 1, minWidth: 0, borderRadius: radius.card, padding: space.md, gap: space.sm, justifyContent: 'space-between' }]}>
        <View accessible accessibilityLiveRegion="polite" accessibilityLabel={total === 0 ? 'Nothing due today' : `${done} of ${total} tasks done`}>
          <AppText variant="largeTitle">
            {done}
            <AppText variant="title" color="textSecondary">
              /{total}
            </AppText>
          </AppText>
          <AppText variant="caption" color="textSecondary" numberOfLines={2}>
            {total === 0 ? 'Nothing due today' : left === 0 ? 'All care done' : `tasks done · about ${minutes} min left`}
          </AppText>
        </View>
        <ProgressBar value={total === 0 ? 1 : done / total} label={`${done} of ${total} tasks done`} />
      </View>
    </View>
  );
}

function MiniStat({ icon, text, fg, bg }: { icon: IconName; text: string; fg: string; bg: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: bg }}>
      <Ionicons name={icon} size={13} color={fg} />
      <AppText variant="caption" numberOfLines={1} style={{ color: fg, fontWeight: '600' }}>
        {text}
      </AppText>
    </View>
  );
}

/** One plant at a time, big: flip with the arrows, water it with the round button. Plants needing care come first. */
function FeaturedPlant({ plants, tasks, today, onToggle }: { plants: Plant[]; tasks: CareTask[]; today: string; onToggle: (t: CareTask) => void }) {
  const c = useColors();
  const sorted = [...plants].sort((a, b) => SEVERITY[a.status] - SEVERITY[b.status]);
  const [index, setIndex] = useState(0);
  const plant = sorted[index % sorted.length];
  const water = tasks.find((t) => t.plantId === plant.id && t.kind === 'water');
  const meta = STATUS_META[plant.status];
  const species = getCareProfile(plant.speciesKey).commonName;
  const step = (d: number) => setIndex((i) => (i + d + sorted.length) % sorted.length);

  return (
    <View style={[glass(c), { borderRadius: 28, padding: space.lg, gap: space.md, overflow: 'hidden' }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <Tag icon={meta.icon} text={meta.label} fg={c[meta.fg]} bg={c[meta.bg]} />
          <Tag icon="water-outline" text={nextTaskLabel(plant, today)} fg={c.waterText} bg={c.waterSoft} />
        </View>
        {sorted.length > 1 ? (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <IconButton icon="arrow-back" label="Previous plant" onPress={() => step(-1)} />
            <IconButton icon="arrow-forward" label="Next plant" solid onPress={() => step(1)} />
          </View>
        ) : null}
      </View>

      <Bouncy
        onPress={() => router.push(`/plant/${plant.id}`)}
        accessibilityRole="button"
        accessibilityLabel={`${plant.nickname}, ${species}, ${meta.label}`}
        accessibilityHint="Opens plant details"
        scaleTo={0.98}>
        <AppText variant="largeTitle" numberOfLines={2} style={{ fontSize: 30 }}>
          {plant.nickname}
        </AppText>
        <AppText color="textSecondary">{species}</AppText>
      </Bouncy>

      <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
        <View style={{ flex: 1, minWidth: 0, maxWidth: 200 }}>
          <PlantImage plant={plant} size="100%" />
          {water ? (
            <View
              style={[
                glass(c, true),
                { position: 'absolute', left: space.sm, bottom: space.sm, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, transform: [{ rotate: '-6deg' }] },
              ]}>
              <Ionicons name="water" size={14} color={c.waterText} />
              <AppText variant="caption" style={{ fontWeight: '600' }}>
                I need water!
              </AppText>
            </View>
          ) : null}
        </View>
        {water ? (
          <View style={[glass(c), { width: 68, borderRadius: 34, padding: 6, gap: space.sm, alignItems: 'center' }]}>
            <Bouncy
              onPress={() => onToggle(water)}
              accessibilityRole="button"
              accessibilityLabel={`Mark ${plant.nickname} as watered`}
              accessibilityHint="Feel the soil first; water only if the top is dry"
              scaleTo={0.9}
              style={[{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.brand, alignItems: 'center', justifyContent: 'center' }, glow(c)]}>
              <Ionicons name="water" size={26} color={c.onBrand} />
            </Bouncy>
            <AppText variant="caption" color="textSecondary" style={{ textAlign: 'center', paddingBottom: 6 }}>
              Water
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

function Tag({ icon, text, fg, bg }: { icon: IconName; text: string; fg: string; bg: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: radius.pill, backgroundColor: bg }}>
      <Ionicons name={icon} size={13} color={fg} />
      <AppText variant="caption" numberOfLines={1} style={{ color: fg, fontWeight: '600' }}>
        {text}
      </AppText>
    </View>
  );
}

function TaskGroup({ title, tasks, byId, onToggle }: { title: string; tasks: CareTask[]; byId: Map<number, Plant>; onToggle: (t: CareTask) => void }) {
  if (tasks.length === 0) return null;
  return (
    <View style={{ gap: space.sm }}>
      <SectionTitle>{title}</SectionTitle>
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
