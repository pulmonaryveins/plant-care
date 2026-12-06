import type { Plant } from '@/db/types';
import { nextWaterDate } from './tasks';

const plant = (id: number, over: Partial<Plant> = {}): Plant => ({
  id,
  nickname: `P${id}`,
  speciesKey: 'pothos',
  location: null,
  status: 'healthy',
  photoFile: null,
  addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7,
  nextWaterDate: '2026-12-07',
  recovered: false,
  archived: false,
  ...over,
});

const today = '2026-12-07'; // Monday

test('next watering = interval from today, snapped to a care day', () => {
  const everyDay = [0, 1, 2, 3, 4, 5, 6];
  expect(nextWaterDate(plant(1), everyDay, today)).toBe('2026-12-14');
  // Pothos (tropical) due Mon 14th, care days Sun/Wed → one day earlier, Sunday 13th.
  expect(nextWaterDate(plant(1), [0, 3], today)).toBe('2026-12-13');
  // Aloe (succulent) prefers later: due Mon 21st → Tue 22nd.
  expect(nextWaterDate(plant(1, { speciesKey: 'aloe-vera', waterIntervalDays: 14 }), [0, 2], today)).toBe('2026-12-22');
});
