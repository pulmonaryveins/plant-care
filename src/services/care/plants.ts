import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from '@/db/transaction';
import { listPlanSteps } from '@/db/repo';
import type { DayKey, Plant } from '@/db/types';
import type { CareProfile } from '@/services/care/careBook';
import type { HealthResult } from '@/services/care/rulesEngine';
import { addDays, daysBetween, snapToCareDay, toLocalStamp } from '@/services/scheduling/dates';

export type Light = 'low' | 'medium' | 'bright';
export type Drainage = 'yes' | 'no' | 'unsure';

export interface CarePlan {
  waterIntervalDays: number;
  nextWaterDate: DayKey;
  steps: string[];
}

const SUN_LOVERS = new Set(['succulent', 'herb', 'flowering', 'orchid']);

/** Starting plan for a new plant from its species plus the user's light and drainage answers. */
export function buildCarePlan(profile: CareProfile, light: Light, drainage: Drainage, careDays: number[], today: DayKey): CarePlan {
  // Less light → soil dries slower → water less often.
  const waterIntervalDays = light === 'low' ? Math.round(profile.waterIntervalDays * 1.3) : profile.waterIntervalDays;
  const steps: string[] = [];
  if (drainage === 'no') steps.push('Repot into a pot with a drainage hole, so roots never sit in water');
  if (drainage === 'unsure') steps.push('Check the bottom of the pot for a drainage hole');
  if (light === 'low' && SUN_LOVERS.has(profile.category)) steps.push(`Move it closer to a window. ${profile.lightText}`);
  // We don't know when it was last watered: start halfway through the interval.
  const first = addDays(today, Math.max(1, Math.ceil(waterIntervalDays / 2)));
  return {
    waterIntervalDays,
    nextWaterDate: snapToCareDay(first, careDays, profile.category, today),
    steps,
  };
}

export async function createPlant(
  db: SQLiteDatabase,
  input: { nickname: string; speciesKey: string; photoFile: string | null; plan: CarePlan },
  now: Date,
): Promise<number> {
  const stamp = toLocalStamp(now);
  let id = 0;
  await inTransaction(db, async () => {
    const res = await db.runAsync(
      `INSERT INTO plants (nickname, species_key, status, photo_file, added_at, water_interval_days, next_water_date)
       VALUES (?, ?, 'healthy', ?, ?, ?, ?)`,
      input.nickname, input.speciesKey, input.photoFile, stamp, input.plan.waterIntervalDays, input.plan.nextWaterDate,
    );
    id = res.lastInsertRowId;
    await replacePlan(db, id, input.plan.steps);
    await addStepsToToday(db, id, stamp.slice(0, 10));
    await db.runAsync('INSERT INTO care_log (plant_id, date, text) VALUES (?, ?, ?)', id, stamp, 'Added to your garden');
  });
  return id;
}

async function replacePlan(db: SQLiteDatabase, plantId: number, steps: string[]) {
  await db.runAsync("DELETE FROM care_tasks WHERE plant_id = ? AND kind = 'plan_step' AND done_at IS NULL", plantId);
  await db.runAsync('DELETE FROM plan_steps WHERE plant_id = ?', plantId);
  for (const [ord, text] of steps.entries()) {
    await db.runAsync('INSERT INTO plan_steps (plant_id, ord, text) VALUES (?, ?, ?)', plantId, ord, text);
  }
}

/** One task per open plan step that isn't on the list yet, due today. */
export async function addStepsToToday(db: SQLiteDatabase, plantId: number, today: DayKey): Promise<void> {
  await db.runAsync(
    `INSERT INTO care_tasks (plant_id, kind, title, step_index, due_date)
     SELECT s.plant_id, 'plan_step', s.text, s.ord, ? FROM plan_steps s
     WHERE s.plant_id = ? AND s.done = 0 AND NOT EXISTS (
       SELECT 1 FROM care_tasks t WHERE t.plant_id = s.plant_id AND t.kind = 'plan_step'
         AND t.step_index = s.ord AND t.done_at IS NULL)`,
    today, plantId,
  );
}

/** Inputs the rules engine needs from this plant's history. */
export async function healthContext(db: SQLiteDatabase, plant: Plant, today: DayKey) {
  const watered = await db.getFirstAsync<{ day: string | null }>(
    "SELECT substr(max(date), 1, 10) AS day FROM care_log WHERE plant_id = ? AND text = 'Watered'",
    plant.id,
  );
  const steps = await listPlanSteps(db, plant.id);
  return {
    previousStatus: plant.status,
    lastWateredDaysAgo: watered?.day ? daysBetween(watered.day, today) : null,
    planCompleted: steps.length > 0 && steps.every((s) => s.done),
  };
}

export async function saveCheckIn(
  db: SQLiteDatabase,
  plantId: number,
  photos: { plant: string; root: string | null },
  result: HealthResult,
  followUpAnswer: string | null,
  addSteps: boolean,
  now: Date,
): Promise<void> {
  const stamp = toLocalStamp(now);
  await inTransaction(db, async () => {
    await db.runAsync(
      `INSERT INTO check_ins (plant_id, date, plant_photo_file, root_photo_file, result_status, title, body, confidence,
         symptom_tags, follow_up_answer) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      plantId, stamp, photos.plant, photos.root, result.status, result.title, result.body, result.confidence,
      JSON.stringify(result.symptomTags), followUpAnswer,
    );
    await db.runAsync('UPDATE plants SET status = ?, recovered = ? WHERE id = ?', result.status, result.recovered ? 1 : 0, plantId);
    if (result.steps.length > 0) await replacePlan(db, plantId, result.steps);
    if (addSteps) await addStepsToToday(db, plantId, stamp.slice(0, 10));
    await db.runAsync('INSERT INTO care_log (plant_id, date, text) VALUES (?, ?, ?)', plantId, stamp, `Photo check-in: ${result.title}`);
  });
}
