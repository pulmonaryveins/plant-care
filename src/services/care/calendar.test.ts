import type { Plant } from '@/db/types';
import { buildIcs, monthGrid, projectCare, shiftMonth } from './calendar';

const today = '2026-12-07'; // Monday
const plant = (id: number, over: Partial<Plant> = {}): Plant => ({
  id,
  nickname: `P${id}`,
  speciesKey: 'pothos',
  location: null,
  status: 'healthy',
  photoFile: null,
  addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7,
  nextWaterDate: '2026-12-09',
  recovered: false,
  archived: false,
  ...over,
});
const opts = { careDays: [], cadence: 'weekly' as const };
const kinds = (cal: ReturnType<typeof projectCare>, day: string) => (cal.get(day) ?? []).map((i) => `${i.plantId}:${i.kind}${i.overdue ? '!' : ''}`);

test('watering repeats every interval from the next date', () => {
  const cal = projectCare([plant(1)], new Map([[1, today]]), opts, today, '2026-12-31');
  const days = [...cal.entries()].filter(([, v]) => v.some((i) => i.kind === 'water')).map(([d]) => d).sort();
  expect(days).toEqual(['2026-12-09', '2026-12-16', '2026-12-23', '2026-12-30']);
});

test('overdue water and check-in land on today, marked overdue', () => {
  const cal = projectCare([plant(1, { nextWaterDate: '2026-12-01' })], new Map([[1, '2026-11-20']]), opts, today, '2026-12-14');
  expect(kinds(cal, today)).toEqual(['1:water!', '1:check_in!']);
  expect(kinds(cal, '2026-12-14')).toEqual(['1:water', '1:check_in']);
});

test('attention plants get a check-in every day; archived plants are left out', () => {
  const cal = projectCare([plant(1, { status: 'attention' }), plant(2, { archived: true })], new Map([[1, today]]), opts, today, '2026-12-10');
  expect(['2026-12-08', '2026-12-09', '2026-12-10'].map((d) => kinds(cal, d).includes('1:check_in'))).toEqual([true, true, true]);
  expect([...cal.values()].flat().some((i) => i.plantId === 2)).toBe(false);
});

test('watering snaps to care days', () => {
  // Care day Tuesday only: Wednesday the 9th moves back to Tuesday the 8th (tropical may go 1 day early).
  const cal = projectCare([plant(1)], new Map([[1, today]]), { careDays: [2], cadence: 'weekly' }, today, '2026-12-20');
  expect(kinds(cal, '2026-12-15')).toContain('1:water');
});

test('month grid covers whole weeks, Sunday first', () => {
  const grid = monthGrid('2026-12-07');
  expect(grid[0]).toBe('2026-11-29');
  expect(grid.length % 7).toBe(0);
  expect(grid).toContain('2026-12-31');
  expect(shiftMonth('2026-12-07', 1)).toBe('2027-01-01');
  expect(shiftMonth('2026-01-15', -1)).toBe('2025-12-01');
});

test('ics: one event per day, names listed, commas escaped', () => {
  const cal = projectCare([plant(1, { nickname: 'Sid, the snake' })], new Map([[1, today]]), opts, today, '2026-12-09');
  const ics = buildIcs(cal, [plant(1, { nickname: 'Sid, the snake' })], '08:00', '2026-12-07T10:00:00', 'PlantCare');
  expect(ics).toContain('DTSTART:20261209T080000');
  expect(ics).toContain('DTEND:20261209T081500');
  expect(ics).toContain('Water: Sid\\, the snake');
  expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
});
