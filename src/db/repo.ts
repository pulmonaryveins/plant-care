import type { SQLiteDatabase } from 'expo-sqlite';

import {
  DEFAULT_SETTINGS,
  type CareLogEntry,
  type ChatMessage,
  type Appearance,
  type CareTask,
  type CheckIn,
  type DayKey,
  type PlanStep,
  type Plant,
  type Settings,
} from './types';

// Column aliases map snake_case rows straight onto the camelCase types; only booleans/JSON need fixing up.

const PLANT_COLS = `id, nickname, species_key AS speciesKey, location, status, photo_file AS photoFile,
  added_at AS addedAt, water_interval_days AS waterIntervalDays, next_water_date AS nextWaterDate,
  recovered, archived`;

type PlantRow = Omit<Plant, 'recovered' | 'archived'> & { recovered: number; archived: number };
const toPlant = (r: PlantRow): Plant => ({ ...r, recovered: !!r.recovered, archived: !!r.archived });

export async function listPlants(db: SQLiteDatabase): Promise<Plant[]> {
  const rows = await db.getAllAsync<PlantRow>(
    `SELECT ${PLANT_COLS} FROM plants WHERE archived = 0 ORDER BY added_at, id`,
  );
  return rows.map(toPlant);
}

export async function getPlant(db: SQLiteDatabase, id: number): Promise<Plant | null> {
  const row = await db.getFirstAsync<PlantRow>(`SELECT ${PLANT_COLS} FROM plants WHERE id = ?`, id);
  return row ? toPlant(row) : null;
}

type CheckInRow = Omit<CheckIn, 'symptomTags'> & { symptomTags: string };

/** Newest first. */
export async function listCheckIns(db: SQLiteDatabase, plantId?: number): Promise<CheckIn[]> {
  const rows = await db.getAllAsync<CheckInRow>(
    `SELECT id, plant_id AS plantId, date, plant_photo_file AS plantPhotoFile, root_photo_file AS rootPhotoFile,
       result_status AS resultStatus, title, body, confidence, symptom_tags AS symptomTags,
       follow_up_answer AS followUpAnswer
     FROM check_ins ${plantId === undefined ? '' : 'WHERE plant_id = ?'} ORDER BY date DESC, id DESC`,
    plantId === undefined ? [] : [plantId],
  );
  return rows.map((r) => ({ ...r, symptomTags: JSON.parse(r.symptomTags) as string[] }));
}

/** plantId → day of its latest check-in. */
export async function latestCheckInDays(db: SQLiteDatabase): Promise<Map<number, DayKey>> {
  const rows = await db.getAllAsync<{ plantId: number; day: DayKey }>(
    'SELECT plant_id AS plantId, substr(max(date), 1, 10) AS day FROM check_ins GROUP BY plant_id',
  );
  return new Map(rows.map((r) => [r.plantId, r.day]));
}

/** Open tasks due on or before `day`, plus tasks completed on `day` (so they stay visible as done). */
export async function listTasksForDay(db: SQLiteDatabase, day: DayKey): Promise<CareTask[]> {
  return db.getAllAsync<CareTask>(
    `SELECT t.id, t.plant_id AS plantId, t.kind, t.title, t.step_index AS stepIndex, t.due_date AS dueDate,
       t.done_at AS doneAt
     FROM care_tasks t JOIN plants p ON p.id = t.plant_id
     WHERE p.archived = 0 AND t.due_date <= ? AND (t.done_at IS NULL OR substr(t.done_at, 1, 10) = ?)
     ORDER BY t.kind, t.due_date, t.id`,
    day,
    day,
  );
}

export async function listPlanSteps(db: SQLiteDatabase, plantId: number): Promise<PlanStep[]> {
  const rows = await db.getAllAsync<Omit<PlanStep, 'done'> & { done: number }>(
    'SELECT id, plant_id AS plantId, ord, text, done FROM plan_steps WHERE plant_id = ? ORDER BY ord',
    plantId,
  );
  return rows.map((r) => ({ ...r, done: !!r.done }));
}

/** Newest first. */
export async function listCareLog(db: SQLiteDatabase, plantId: number): Promise<CareLogEntry[]> {
  return db.getAllAsync<CareLogEntry>(
    'SELECT id, plant_id AS plantId, date, text FROM care_log WHERE plant_id = ? ORDER BY date DESC, id DESC',
    plantId,
  );
}

const APPEARANCES = ['system', 'light', 'dark'] as const satisfies readonly Appearance[];

const SETTING_KEYS: Record<keyof Settings, string> = {
  onboardingDone: 'onboarding_done',
  cameraAllowed: 'camera_allowed',
  notificationsAllowed: 'notifications_allowed',
  digestTime: 'digest_time',
  careDays: 'care_days',
  checkInCadence: 'check_in_cadence',
  vacationUntil: 'vacation_until',
  onlineRecognition: 'online_recognition',
  smartChat: 'smart_chat',
  appearance: 'appearance',
  weatherLocation: 'weather_location',
};

/** Values are stored as JSON so every type round-trips. */
export async function getSettings(db: SQLiteDatabase): Promise<Settings> {
  const rows = await db.getAllAsync<{ key: string; value: string }>('SELECT key, value FROM settings');
  const stored = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS } as Record<keyof Settings, unknown>;
  for (const [field, column] of Object.entries(SETTING_KEYS) as [keyof Settings, string][]) {
    const raw = stored.get(column);
    if (raw === undefined) continue;
    try {
      out[field] = JSON.parse(raw);
    } catch {
      // A damaged value (e.g. from an edited backup) falls back to the default instead of stopping the app.
    }
  }
  const settings = out as unknown as Settings;
  if (!(APPEARANCES as readonly string[]).includes(settings.appearance)) settings.appearance = DEFAULT_SETTINGS.appearance;
  return settings;
}

export async function setSetting<K extends keyof Settings>(
  db: SQLiteDatabase,
  field: K,
  value: Settings[K],
): Promise<void> {
  await db.runAsync(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    SETTING_KEYS[field],
    JSON.stringify(value),
  );
}

export async function listChatMessages(db: SQLiteDatabase): Promise<ChatMessage[]> {
  return db.getAllAsync<ChatMessage>(
    'SELECT id, date, role, text, plant_context AS plantContext, action FROM chat_messages ORDER BY id',
  );
}

export async function addChatMessage(db: SQLiteDatabase, m: Omit<ChatMessage, 'id'>): Promise<number> {
  const r = await db.runAsync(
    'INSERT INTO chat_messages (date, role, text, plant_context, action) VALUES (?, ?, ?, ?, ?)',
    m.date, m.role, m.text, m.plantContext, m.action,
  );
  return r.lastInsertRowId;
}

export async function clearChat(db: SQLiteDatabase): Promise<void> {
  await db.runAsync('DELETE FROM chat_messages');
}

/** Care log entries (all plants) with a date between `from` and `to` (day keys, inclusive), oldest first. */
export async function listCareLogBetween(db: SQLiteDatabase, from: DayKey, to: DayKey): Promise<CareLogEntry[]> {
  return db.getAllAsync<CareLogEntry>(
    'SELECT id, plant_id AS plantId, date, text FROM care_log WHERE substr(date, 1, 10) BETWEEN ? AND ? ORDER BY date, id',
    from,
    to,
  );
}

/** Timestamps of care actions (all plants) since `fromDay`, for the activity chart. Skips "Added to your garden". */
export async function careLogStampsSince(db: SQLiteDatabase, fromDay: DayKey): Promise<string[]> {
  const rows = await db.getAllAsync<{ date: string }>(
    "SELECT date FROM care_log WHERE date >= ? AND text != 'Added to your garden'",
    fromDay,
  );
  return rows.map((r) => r.date);
}

/** plantId → day of the last "Watered" log entry. */
export async function lastWateredDays(db: SQLiteDatabase): Promise<Map<number, DayKey>> {
  const rows = await db.getAllAsync<{ plantId: number; day: DayKey }>(
    "SELECT plant_id AS plantId, substr(max(date), 1, 10) AS day FROM care_log WHERE text = 'Watered' GROUP BY plant_id",
  );
  return new Map(rows.map((r) => [r.plantId, r.day]));
}
