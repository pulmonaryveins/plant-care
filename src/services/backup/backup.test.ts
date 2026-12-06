import { validateBackup } from './backup';

const tables = Object.fromEntries(
  ['plants', 'check_ins', 'care_tasks', 'plan_steps', 'care_log', 'chat_messages', 'settings'].map((t) => [t, []]),
);
const good = { app: 'PlantCare', format: 1, schemaVersion: 1, exportedAt: '2026-12-07T09:00:00', tables, photos: {} };

test('accepts a valid backup', () => {
  expect(validateBackup(good, 1).format).toBe(1);
});

test('rejects junk, newer schema, missing tables', () => {
  expect(() => validateBackup(null, 1)).toThrow(/not a plant backup/);
  expect(() => validateBackup({ ...good, schemaVersion: 2 }, 1)).toThrow(/newer version/);
  expect(() => validateBackup({ ...good, tables: { plants: [] } }, 1)).toThrow(/incomplete/);
});

test('rejects photo names that could escape the photo folder', () => {
  expect(() => validateBackup({ ...good, photos: { '../../evil.jpg': 'x' } }, 1)).toThrow(/invalid photo/);
});
