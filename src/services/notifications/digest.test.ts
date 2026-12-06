import { DEFAULT_SETTINGS, type Plant } from '@/db/types';
import { planDigests } from './digest';

const plant = (id: number, nextWaterDate: string): Plant => ({
  id,
  nickname: `P${id}`,
  speciesKey: 'pothos',
  location: null,
  status: 'healthy',
  photoFile: null,
  addedAt: '2026-11-01T09:00:00',
  waterIntervalDays: 7,
  nextWaterDate,
  recovered: false,
  archived: false,
});

// Every plant checked in today, so only watering drives the digests.
const latest = new Map([[1, '2026-12-07'], [2, '2026-12-07'], [3, '2026-12-07']]);
const morning = new Date(2026, 11, 7, 7, 0); // Mon 07:00, digest at 08:00

test('one digest per day with tasks, counting due plants', () => {
  const plants = [plant(1, '2026-12-07'), plant(2, '2026-12-06'), plant(3, '2026-12-09')];
  const d = planDigests(plants, 0, latest, DEFAULT_SETTINGS, morning);
  expect(d[0]).toEqual({ at: new Date(2026, 11, 7, 8, 0), body: '2 plants need water today' });
  // Tue: same two still due (nothing done yet), Wed: all three.
  expect(d.map((x) => x.body)).toEqual([
    '2 plants need water today',
    '2 plants need water today',
    '3 plants need water today',
    '3 plants need water today',
    '3 plants need water today',
    '3 plants need water today',
    '3 plants need water today',
  ]);
});

test('skips days with nothing to do, past times and vacation days', () => {
  const plants = [plant(1, '2026-12-10'), plant(2, '2026-12-20'), plant(3, '2026-12-20')];
  const afterDigest = new Date(2026, 11, 7, 9, 0);
  const d = planDigests(plants, 0, latest, { ...DEFAULT_SETTINGS, vacationUntil: '2026-12-11' }, afterDigest);
  expect(d.map((x) => x.at.getDate())).toEqual([12, 13]);
});

test('mentions plan steps and check-ins', () => {
  const d = planDigests([plant(1, '2026-12-20')], 2, new Map(), DEFAULT_SETTINGS, morning);
  expect(d[0].body).toBe('2 care steps, 1 photo check-in today');
});
