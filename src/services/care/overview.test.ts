import { DEFAULT_SETTINGS, type Plant } from '@/db/types';
import { gardenInsight, nextTaskLabel, onVacation, plantsDueForCheckIn } from './overview';

const today = '2026-12-07';
const plant = (id: number, over: Partial<Plant> = {}): Plant => ({
  id,
  nickname: `P${id}`,
  speciesKey: 'pothos',
  location: null,
  status: 'healthy',
  photoFile: null,
  addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7,
  nextWaterDate: '2026-12-10',
  recovered: false,
  archived: false,
  ...over,
});

test('check-in due: never checked, overdue healthy, watch after 2 days; not a fresh healthy one', () => {
  const plants = [plant(1), plant(2), plant(3, { status: 'watch' }), plant(4)];
  const latest = new Map([
    [2, '2026-11-30'],
    [3, '2026-12-05'],
    [4, '2026-12-06'],
  ]);
  expect(plantsDueForCheckIn(plants, latest, 'weekly', today).map((p) => p.id)).toEqual([1, 2, 3]);
});

test('vacation includes the last day', () => {
  expect(onVacation({ ...DEFAULT_SETTINGS, vacationUntil: today }, today)).toBe(true);
  expect(onVacation({ ...DEFAULT_SETTINGS, vacationUntil: '2026-12-06' }, today)).toBe(false);
  expect(onVacation(DEFAULT_SETTINGS, today)).toBe(false);
});

test('next task label', () => {
  expect(nextTaskLabel(plant(1, { nextWaterDate: '2026-12-06' }), today)).toBe('Water overdue');
  expect(nextTaskLabel(plant(1, { nextWaterDate: today }), today)).toBe('Water today');
  expect(nextTaskLabel(plant(1, { nextWaterDate: '2026-12-08' }), today)).toBe('Water tomorrow');
  expect(nextTaskLabel(plant(1), today)).toBe('Water in 3 days');
});

test('garden insight', () => {
  expect(gardenInsight([], today)).toMatch(/first plant/);
  expect(gardenInsight([plant(1)], today)).toMatch(/Nothing to do/);
  expect(gardenInsight([plant(1, { nextWaterDate: today }), plant(2, { status: 'attention' })], today)).toBe(
    '1 plant needs water today, and 1 is being watched closely.',
  );
});
