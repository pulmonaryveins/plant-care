import { getCareProfile } from '@/services/care/careBook';
import { buildSampleRows } from './sampleData';

const today = '2026-12-07';

test('sample data: 6 known species, dated relative to today', () => {
  const rows = buildSampleRows(today);
  expect(rows).toHaveLength(6);
  for (const r of rows) {
    expect(getCareProfile(r.plant.speciesKey).scientificName).not.toBeNull();
    for (const c of r.checkIns) expect(c.date < `${today}T23`).toBe(true);
  }
});

test('sample data: water tasks only for due plants, one plan task for the next open step', () => {
  const byName = Object.fromEntries(buildSampleRows(today).map((r) => [r.plant.nickname, r]));
  expect(byName.Pesto.tasks).toEqual([expect.objectContaining({ kind: 'water', dueDate: today })]);
  expect(byName.Sid.tasks[0]).toMatchObject({ kind: 'water', dueDate: '2026-12-06' });
  expect(byName.Ollie.tasks).toEqual([expect.objectContaining({ kind: 'plan_step', stepIndex: 1 })]);
  expect(byName['Aloe vera'].tasks).toEqual([]);
});

test('care book falls back to category defaults for unknown species', () => {
  const p = getCareProfile('mystery-cactus', 'succulent');
  expect(p.waterIntervalDays).toBe(14);
  expect(p.scientificName).toBeNull();
});
