import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from '@/db/transaction';
import { getPlant, getSettings, listPlants } from '@/db/repo';
import type { CareTask, DayKey, Plant, TaskKind } from '@/db/types';
import { getCareProfile } from '@/services/care/careBook';
import { addDays, snapToCareDay, toDayKey, toLocalStamp } from '@/services/scheduling/dates';

/** Next watering after watering today, moved onto a care day when safe for the plant. */
export function nextWaterDate(plant: Pick<Plant, 'speciesKey' | 'waterIntervalDays'>, careDays: number[], today: DayKey) {
  const { category } = getCareProfile(plant.speciesKey);
  return snapToCareDay(addDays(today, plant.waterIntervalDays), careDays, category, today);
}

const LOG_TEXT: Record<TaskKind, (t: CareTask) => string> = {
  water: () => 'Watered',
  plan_step: (t) => t.title,
  feed: () => 'Fed',
  rotate: () => 'Turned the pot',
};

/**
 * Creates a water task for every plant that is due and has no open one.
 * Plan-step tasks come only from "Add steps to Today".
 * One statement, so two callers running at once can't create duplicates.
 */
export async function syncTasks(db: SQLiteDatabase, today: DayKey): Promise<void> {
  await db.runAsync(
    `INSERT INTO care_tasks (plant_id, kind, title, due_date)
     SELECT p.id, 'water', 'Water ' || p.nickname, p.next_water_date FROM plants p
     WHERE p.archived = 0 AND p.next_water_date <= ? AND NOT EXISTS (
       SELECT 1 FROM care_tasks t WHERE t.plant_id = p.id AND t.kind = 'water' AND t.done_at IS NULL)`,
    today,
  );
}

/** Marks a task done or not done, keeping plan steps, the water schedule and the care log in step. */
export async function setTaskDone(db: SQLiteDatabase, task: CareTask, done: boolean, now: Date): Promise<void> {
  const stamp = toLocalStamp(now);
  const today = toDayKey(now);
  const logText = LOG_TEXT[task.kind](task);
  await inTransaction(db, async () => {
    await db.runAsync('UPDATE care_tasks SET done_at = ? WHERE id = ?', done ? stamp : null, task.id);
    if (task.kind === 'plan_step' && task.stepIndex !== null) {
      await db.runAsync('UPDATE plan_steps SET done = ? WHERE plant_id = ? AND ord = ?', done ? 1 : 0, task.plantId, task.stepIndex);
    }
    if (task.kind === 'water') {
      const plant = await getPlant(db, task.plantId);
      const { careDays } = await getSettings(db);
      // Undo restores the date this task was due, which is the schedule before watering.
      const next = done && plant ? nextWaterDate(plant, careDays, today) : task.dueDate;
      await db.runAsync('UPDATE plants SET next_water_date = ? WHERE id = ?', next, task.plantId);
    }
    if (done) {
      await db.runAsync('INSERT INTO care_log (plant_id, date, text) VALUES (?, ?, ?)', task.plantId, stamp, logText);
    } else {
      await db.runAsync(
        `DELETE FROM care_log WHERE id = (SELECT id FROM care_log
           WHERE plant_id = ? AND text = ? AND substr(date, 1, 10) = ? ORDER BY id DESC LIMIT 1)`,
        task.plantId, logText, today,
      );
    }
  });
}

/** Re-snaps every plant's next watering after the care days change. */
export async function resnapWaterDates(db: SQLiteDatabase, careDays: number[], today: DayKey): Promise<void> {
  for (const p of await listPlants(db)) {
    const snapped = snapToCareDay(p.nextWaterDate, careDays, getCareProfile(p.speciesKey).category, today);
    if (snapped !== p.nextWaterDate) {
      await db.runAsync('UPDATE plants SET next_water_date = ? WHERE id = ?', snapped, p.id);
    }
  }
}
