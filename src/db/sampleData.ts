import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from '@/db/transaction';
import sample from '@/data/sampleData.json';
import { getCareProfile } from '@/services/care/careBook';
import { addDays } from '@/services/scheduling/dates';
import type { CareTask, CheckIn, PlantStatus, Plant } from './types';

type SamplePlant = (typeof sample.plants)[number];

export interface SampleBundle {
  plant: Omit<Plant, 'id'>;
  checkIns: Omit<CheckIn, 'id' | 'plantId'>[];
  planSteps: { ord: number; text: string; done: boolean }[];
  tasks: Omit<CareTask, 'id' | 'plantId'>[];
  log: { date: string; text: string }[];
}

/** Turns relative sample entries into rows dated around `today`. Pure, so it is unit-tested. */
export function buildSampleRows(today: string, plants: SamplePlant[] = sample.plants): SampleBundle[] {
  const at = (daysAgo: number) => `${addDays(today, -daysAgo)}T09:00:00`;
  return plants.map((p) => {
    const nextWaterDate = addDays(today, p.waterInDays);
    const planSteps = p.planSteps.map((s, ord) => ({ ord, text: s.text, done: s.done }));
    const nextStep = planSteps.find((s) => !s.done);
    const tasks: SampleBundle['tasks'] = [];
    if (p.waterInDays <= 0) {
      tasks.push({ kind: 'water', title: `Water ${p.nickname}`, stepIndex: null, dueDate: nextWaterDate, doneAt: null });
    }
    if (nextStep) {
      tasks.push({ kind: 'plan_step', title: nextStep.text, stepIndex: nextStep.ord, dueDate: today, doneAt: null });
    }
    return {
      plant: {
        nickname: p.nickname,
        speciesKey: p.speciesKey,
        location: p.location,
        status: p.status as PlantStatus,
        photoFile: null,
        addedAt: at(p.addedDaysAgo),
        waterIntervalDays: getCareProfile(p.speciesKey).waterIntervalDays,
        nextWaterDate,
        recovered: false,
        archived: false,
      },
      checkIns: p.checkIns.map((c) => ({
        date: at(c.daysAgo),
        plantPhotoFile: null,
        rootPhotoFile: null,
        resultStatus: c.status as PlantStatus,
        title: c.title,
        body: c.body,
        confidence: c.confidence,
        symptomTags: c.symptomTags,
        followUpAnswer: null,
      })),
      planSteps,
      tasks,
      log: p.log.map((l) => ({ date: at(l.daysAgo), text: l.text })),
    };
  });
}

export async function loadSampleData(db: SQLiteDatabase, today: string): Promise<void> {
  await inTransaction(db, async () => {
    for (const b of buildSampleRows(today)) {
      const p = b.plant;
      const { lastInsertRowId: id } = await db.runAsync(
        `INSERT INTO plants (nickname, species_key, location, status, photo_file, added_at, water_interval_days,
           next_water_date, recovered, archived) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0)`,
        p.nickname, p.speciesKey, p.location, p.status, p.photoFile, p.addedAt, p.waterIntervalDays, p.nextWaterDate,
      );
      for (const c of b.checkIns) {
        await db.runAsync(
          `INSERT INTO check_ins (plant_id, date, result_status, title, body, confidence, symptom_tags)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          id, c.date, c.resultStatus, c.title, c.body, c.confidence, JSON.stringify(c.symptomTags),
        );
      }
      for (const s of b.planSteps) {
        await db.runAsync('INSERT INTO plan_steps (plant_id, ord, text, done) VALUES (?, ?, ?, ?)',
          id, s.ord, s.text, s.done ? 1 : 0);
      }
      for (const t of b.tasks) {
        await db.runAsync(
          'INSERT INTO care_tasks (plant_id, kind, title, step_index, due_date) VALUES (?, ?, ?, ?, ?)',
          id, t.kind, t.title, t.stepIndex, t.dueDate,
        );
      }
      for (const l of b.log) {
        await db.runAsync('INSERT INTO care_log (plant_id, date, text) VALUES (?, ?, ?)', id, l.date, l.text);
      }
    }
  });
}
