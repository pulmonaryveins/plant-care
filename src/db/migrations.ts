import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from '@/db/transaction';
import { Platform } from 'react-native';

/** Append-only. Never edit a shipped migration; add a new one. Index + 1 = schema version. */
const MIGRATIONS: string[] = [
  `
  CREATE TABLE plants (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nickname TEXT NOT NULL,
    species_key TEXT NOT NULL,
    location TEXT,
    status TEXT NOT NULL DEFAULT 'healthy' CHECK (status IN ('healthy','watch','attention')),
    photo_file TEXT,
    added_at TEXT NOT NULL,
    water_interval_days INTEGER NOT NULL,
    next_water_date TEXT NOT NULL,
    recovered INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE check_ins (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    plant_photo_file TEXT,
    root_photo_file TEXT,
    result_status TEXT NOT NULL CHECK (result_status IN ('healthy','watch','attention')),
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    confidence REAL NOT NULL CHECK (confidence BETWEEN 0 AND 1),
    symptom_tags TEXT NOT NULL DEFAULT '[]',
    follow_up_answer TEXT
  );
  CREATE TABLE care_tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
    kind TEXT NOT NULL CHECK (kind IN ('water','plan_step','feed','rotate')),
    title TEXT NOT NULL,
    step_index INTEGER,
    due_date TEXT NOT NULL,
    done_at TEXT
  );
  CREATE TABLE plan_steps (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
    ord INTEGER NOT NULL,
    text TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE care_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    plant_id INTEGER NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    text TEXT NOT NULL
  );
  CREATE TABLE chat_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    date TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('user','assistant')),
    text TEXT NOT NULL,
    plant_context INTEGER REFERENCES plants(id) ON DELETE SET NULL,
    action TEXT
  );
  CREATE TABLE settings (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
  CREATE INDEX idx_check_ins_plant ON check_ins(plant_id, date);
  CREATE INDEX idx_tasks_due ON care_tasks(due_date);
  CREATE INDEX idx_log_plant ON care_log(plant_id, date);
  `,
];

export async function migrate(db: SQLiteDatabase): Promise<void> {
  // WAL needs shared memory, which the web (OPFS) storage layer doesn't have.
  if (Platform.OS !== 'web') await db.execAsync('PRAGMA journal_mode = WAL');
  await db.execAsync('PRAGMA foreign_keys = ON');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  for (let v = current; v < MIGRATIONS.length; v++) {
    await inTransaction(db, async () => {
      await db.execAsync(MIGRATIONS[v]);
      await db.execAsync(`PRAGMA user_version = ${v + 1}`);
    });
  }
}
