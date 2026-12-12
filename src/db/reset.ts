import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from '@/db/transaction';
import { deleteAllPhotos } from '@/services/photos/photoStore';

const TABLES = ['care_tasks', 'plan_steps', 'care_log', 'check_ins', 'chat_messages', 'plants', 'settings'];

/** Deletes every plant, photo, log entry and setting. */
export async function wipeAllData(db: SQLiteDatabase): Promise<void> {
  await inTransaction(db, async () => {
    for (const t of TABLES) await db.runAsync(`DELETE FROM ${t}`);
  });
  await deleteAllPhotos();
}
