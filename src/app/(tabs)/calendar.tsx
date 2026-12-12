import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { Bouncy } from '@/components/motion';
import { PlantImage } from '@/components/plant';
import { WeatherPanel } from '@/components/WeatherPanel';
import { AppText, Card, IconButton, Pill, Screen, SectionTitle, Segmented } from '@/components/ui';
import { APP_NAME } from '@/config/app';
import { latestCheckInDays, listCareLogBetween, listPlants } from '@/db/repo';
import type { CareLogEntry, DayKey, Plant } from '@/db/types';
import { useDbQuery } from '@/db/useDbQuery';
import { buildIcs, monthGrid, projectCare, shiftMonth, type CalendarItem } from '@/services/care/calendar';
import { getCareProfile } from '@/services/care/careBook';
import { downloadIcs, usesCalendarReminder } from '@/services/notifications/calendar';
import { addDays, daysBetween, fromDayKey, toDayKey, toLocalStamp } from '@/services/scheduling/dates';
import { useAppStore } from '@/store/app';
import { hexAlpha, space, useColors } from '@/theme';

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const EXPORT_WEEKS = 8;

const longDay = (day: DayKey) => fromDayKey(day).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Calendar tab with two sections: the care calendar (month view of upcoming care, projected like Today
 * schedules it, plus what was done on past days) and the weather forecast with plant tips.
 */
export default function CalendarScreen() {
  const c = useColors();
  const settings = useAppStore((s) => s.settings);
  const today = toDayKey(new Date());
  const [month, setMonth] = useState(() => shiftMonth(today, 0));
  const [selected, setSelected] = useState(today);
  const [tab, setTab] = useState<'calendar' | 'weather'>('calendar');
  const grid = monthGrid(month);
  const gridEnd = grid[grid.length - 1];
  const exportEnd = addDays(today, EXPORT_WEEKS * 7 - 1);

  const data = useDbQuery(`calendar:${today}:${grid[0]}`, async (d) => ({
    plants: await listPlants(d),
    latest: await latestCheckInDays(d),
    log: await listCareLogBetween(d, grid[0], today),
  }));

  const tabs = (
    <Segmented
      value={tab}
      onChange={setTab}
      options={[
        { value: 'calendar', label: 'Calendar', icon: 'calendar-outline' },
        { value: 'weather', label: 'Weather', icon: 'partly-sunny-outline' },
      ]}
    />
  );
  if (tab === 'weather') {
    return (
      <Screen title="Calendar" subtitle="Weather near you, and what it means for your plants">
        {tabs}
        <WeatherPanel />
      </Screen>
    );
  }
  if (!data) {
    return (
      <Screen title="Calendar" subtitle="What each plant needs, day by day">
        {tabs}
      </Screen>
    );
  }

  const { plants, latest, log } = data;
  const byId = new Map(plants.map((p) => [p.id, p]));
  const opts = { careDays: settings.careDays, cadence: settings.checkInCadence };
  const upcoming = projectCare(plants, latest, opts, today, daysBetween(gridEnd, exportEnd) > 0 ? exportEnd : gridEnd);
  const done = new Map<DayKey, CareLogEntry[]>();
  for (const e of log) {
    if (e.text === 'Added to your garden') continue;
    const day = e.date.slice(0, 10);
    done.set(day, [...(done.get(day) ?? []), e]);
  }

  const exportToCalendar = () => {
    const cal = projectCare(plants, latest, opts, today, exportEnd);
    downloadIcs(buildIcs(cal, plants, settings.digestTime, toLocalStamp(new Date()), APP_NAME), 'plant-care.ics');
  };

  const monthLabel = fromDayKey(month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const items = upcoming.get(selected) ?? [];
  const doneItems = done.get(selected) ?? [];
  // One row per plant, even when it needs water and a check-in the same day.
  const grouped = new Map<number, CalendarItem[]>();
  for (const i of items) grouped.set(i.plantId, [...(grouped.get(i.plantId) ?? []), i]);
  const dueByPlant = [...grouped];
  const waterCount = items.filter((i) => i.kind === 'water').length;
  const checkCount = items.length - waterCount;
  const summary = [waterCount ? plural(waterCount, 'plant to water', 'plants to water') : '', checkCount ? plural(checkCount, 'check-in', 'check-ins') : '', doneItems.length ? `${doneItems.length} done` : '']
    .filter(Boolean)
    .join(' · ');

  return (
    <Screen title="Calendar" subtitle="What each plant needs, day by day">
      {tabs}
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <AppText variant="headline" accessibilityRole="header" aria-level={2} style={{ flex: 1, fontSize: 18 }}>
            {monthLabel}
          </AppText>
          <IconButton icon="chevron-back" label="Previous month" onPress={() => setMonth(shiftMonth(month, -1))} />
          <IconButton icon="chevron-forward" label="Next month" onPress={() => setMonth(shiftMonth(month, 1))} />
        </View>

        <View aria-hidden style={{ flexDirection: 'row' }}>
          {WEEKDAYS.map((w, i) => (
            <AppText key={i} variant="caption" color="textSecondary" style={{ flex: 1, textAlign: 'center', fontWeight: '600' }}>
              {w}
            </AppText>
          ))}
        </View>

        <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
          {grid.map((day) => (
            <DayCell
              key={day}
              day={day}
              inMonth={day.slice(0, 7) === month.slice(0, 7)}
              isToday={day === today}
              isSelected={day === selected}
              items={upcoming.get(day) ?? []}
              doneCount={(done.get(day) ?? []).length}
              onPress={() => {
                setSelected(day);
                if (day.slice(0, 7) !== month.slice(0, 7)) setMonth(shiftMonth(day, 0));
              }}
            />
          ))}
        </View>

        <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md, paddingTop: space.xs, borderTopWidth: 1, borderTopColor: c.border }}>
          <Legend kind="water" label="Water" />
          <Legend kind="check" label="Check-in" />
          <Legend kind="done" label="Done" />
        </View>
      </Card>

      {usesCalendarReminder && plants.length ? (
        <Bouncy
          onPress={exportToCalendar}
          accessibilityRole="button"
          accessibilityLabel="Sync to iPhone Calendar"
          accessibilityHint={`Adds the next ${EXPORT_WEEKS} weeks of care to your Calendar with an alert at ${settings.digestTime}`}
          scaleTo={0.98}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
            <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: c.brandSoft, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name="notifications-outline" size={20} color={c.brandText} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <AppText variant="headline">Sync to iPhone Calendar</AppText>
              <AppText variant="caption" color="textSecondary">
                Next {EXPORT_WEEKS} weeks, alerts at {settings.digestTime}. Made on this phone. Sync again after changes.
              </AppText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
          </Card>
        </Bouncy>
      ) : null}

      <View style={{ gap: space.md }}>
        <SectionTitle caption={summary || (daysBetween(today, selected) < 0 ? 'Nothing logged' : 'Nothing due')}>
          {selected === today ? `Today, ${fromDayKey(selected).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}` : longDay(selected)}
        </SectionTitle>
        {items.length || doneItems.length ? (
          <Card style={{ paddingVertical: space.sm, gap: 0 }}>
            {dueByPlant.map(([plantId, list], i) => {
              const plant = byId.get(plantId);
              return plant ? <DueRow key={plantId} plant={plant} items={list} first={i === 0} /> : null;
            })}
            {doneItems.map((e, i) => {
              const plant = byId.get(e.plantId);
              return plant ? <DoneRow key={e.id} plant={plant} entry={e} first={dueByPlant.length === 0 && i === 0} /> : null;
            })}
          </Card>
        ) : (
          <Card style={{ alignItems: 'center', paddingVertical: space.lg }}>
            <Ionicons name="leaf-outline" size={24} color={c.textSecondary} />
            <AppText color="textSecondary" style={{ textAlign: 'center' }}>
              {daysBetween(today, selected) < 0 ? 'No care was logged this day.' : 'A day off for you and your plants.'}
            </AppText>
          </Card>
        )}
        {daysBetween(today, selected) > 0 && items.length ? (
          <AppText variant="caption" color="textSecondary">
            Future days assume you do each task on the day it is due. Dates move when you water early or late.
          </AppText>
        ) : null}
      </View>

    </Screen>
  );
}

function DayCell({
  day,
  inMonth,
  isToday,
  isSelected,
  items,
  doneCount,
  onPress,
}: {
  day: DayKey;
  inMonth: boolean;
  isToday: boolean;
  isSelected: boolean;
  items: CalendarItem[];
  doneCount: number;
  onPress: () => void;
}) {
  const c = useColors();
  const water = items.filter((i) => i.kind === 'water').length;
  const check = items.length - water;
  const label = [
    longDay(day),
    isToday ? 'today' : '',
    water ? plural(water, 'plant to water', 'plants to water') : '',
    check ? plural(check, 'check-in', 'check-ins') : '',
    doneCount ? `${doneCount} done` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const fg = isSelected ? c.onBrand : inMonth ? c.text : hexAlpha(c.textSecondary, 0.6);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      aria-selected={isSelected}
      style={{ width: `${100 / 7}%`, height: 52, alignItems: 'center', justifyContent: 'center', gap: 3 }}>
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: isSelected ? c.brand : 'transparent',
          borderWidth: isToday && !isSelected ? 1.5 : 0,
          borderColor: c.brand,
        }}>
        <AppText style={{ color: fg, fontSize: 15, fontWeight: isToday || isSelected ? '700' : '400' }}>{Number(day.slice(8))}</AppText>
      </View>
      <View aria-hidden style={{ flexDirection: 'row', gap: 1, height: 12 }}>
        {water ? <Marker kind="water" /> : null}
        {check ? <Marker kind="check" /> : null}
        {doneCount ? <Marker kind="done" /> : null}
      </View>
    </Pressable>
  );
}

const MARKERS = {
  water: { icon: 'water', color: 'waterText' },
  check: { icon: 'camera', color: 'aiText' },
  done: { icon: 'checkmark-circle', color: 'brandText' },
} as const;

/** Day marker: a small colored icon, so the kinds differ by shape as well as color. */
function Marker({ kind, size = 12 }: { kind: keyof typeof MARKERS; size?: number }) {
  const c = useColors();
  const m = MARKERS[kind];
  return <Ionicons name={m.icon} size={size} color={c[m.color]} />;
}

function Legend({ kind, label }: { kind: keyof typeof MARKERS; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: space.sm }}>
      <Marker kind={kind} size={15} />
      <AppText variant="caption" color="textSecondary">
        {label}
      </AppText>
    </View>
  );
}

function Row({ plant, first, children, label }: { plant: Plant; first: boolean; children: ReactNode; label: string }) {
  const c = useColors();
  return (
    <Bouncy
      onPress={() => router.push(`/plant/${plant.id}`)}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Opens plant details"
      scaleTo={0.98}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 60, borderTopWidth: first ? 0 : 1, borderTopColor: c.border }}>
      <View style={{ width: 40, height: 40 }}>
        <PlantImage plant={plant} size={40} round />
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
        <AppText variant="headline" numberOfLines={1}>
          {plant.nickname}
        </AppText>
        {children}
      </View>
      <Ionicons name="chevron-forward" size={18} color={c.textSecondary} />
    </Bouncy>
  );
}

function DueRow({ plant, items, first }: { plant: Plant; items: CalendarItem[]; first: boolean }) {
  const c = useColors();
  const water = items.find((i) => i.kind === 'water');
  const check = items.find((i) => i.kind === 'check_in');
  const overdue = items.some((i) => i.overdue);
  const label = [water ? `water${water.overdue ? ' (overdue)' : ''}` : '', check ? `photo check-in${check.overdue ? ' (overdue)' : ''}` : ''].filter(Boolean).join(' and ');
  return (
    <Row plant={plant} first={first} label={`${plant.nickname}: ${label}`}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {water ? <Pill icon="water-outline" text="Water" fg={c.waterText} bg={c.waterSoft} /> : null}
        {check ? <Pill icon="scan-outline" text="Check-in" fg={c.aiText} bg={c.aiSoft} /> : null}
        {overdue ? <Pill icon="alert-circle-outline" text="Overdue" fg={c.attentionText} bg={c.attentionSoft} /> : null}
      </View>
    </Row>
  );
}

function DoneRow({ plant, entry, first }: { plant: Plant; entry: CareLogEntry; first: boolean }) {
  const c = useColors();
  const time = entry.date.length > 10 ? fromStampTime(entry.date) : '';
  return (
    <Row plant={plant} first={first} label={`${plant.nickname}: ${entry.text}, done`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name="checkmark-circle" size={14} color={c.brandText} />
        <AppText variant="caption" color="textSecondary" numberOfLines={1} style={{ flexShrink: 1 }}>
          {entry.text}
          {time ? ` · ${time}` : ''} · {getCareProfile(plant.speciesKey).commonName}
        </AppText>
      </View>
    </Row>
  );
}

/** "2026-12-07T08:30:00" → "8:30 AM" */
function fromStampTime(stamp: string): string {
  const [h, m] = stamp.slice(11, 16).split(':').map(Number);
  if (Number.isNaN(h)) return '';
  return new Date(2000, 0, 1, h, m).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
