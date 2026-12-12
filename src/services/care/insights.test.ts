import type { Plant } from '@/db/types';
import { activityByDay, healthCounts, waterForecast } from './insights';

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
  nextWaterDate: today,
  recovered: false,
  archived: false,
  ...over,
});

test('activity: last 7 days oldest first, ignores older and future entries', () => {
  const days = activityByDay(['2026-12-07T08:00:00', '2026-12-07T09:00:00', '2026-12-01T10:00:00', '2026-11-30T10:00:00', '2026-12-08T10:00:00'], today);
  expect(days.map((d) => d.day)).toEqual(['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06', '2026-12-07']);
  expect(days.map((d) => d.count)).toEqual([1, 0, 0, 0, 0, 0, 2]);
});

test('water forecast: overdue folds into today, beyond the window and archived are left out', () => {
  const f = waterForecast(
    [plant(1, { nextWaterDate: '2026-12-01' }), plant(2), plant(3, { nextWaterDate: '2026-12-09' }), plant(4, { nextWaterDate: '2026-12-20' }), plant(5, { archived: true })],
    today,
  );
  expect(f.overdue).toBe(1);
  expect(f.days.map((d) => d.count)).toEqual([2, 0, 1, 0, 0, 0, 0]);
});

test('health counts', () => {
  expect(healthCounts([plant(1), plant(2, { status: 'watch' }), plant(3, { status: 'attention' }), plant(4)])).toEqual({ healthy: 2, watch: 1, attention: 1 });
});
