import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { SQLiteDatabase } from 'expo-sqlite';
import { Platform } from 'react-native';

import { inTransaction } from '@/db/transaction';
import { APP_NAME } from '@/config/app';
import { deleteAllPhotos, readPhotoBase64, writePhotoBase64 } from '@/services/photos/photoStore';
import { toDayKey, toLocalStamp } from '@/services/scheduling/dates';

// Parents before children, so foreign keys hold while inserting.
const TABLES = ['plants', 'check_ins', 'care_tasks', 'plan_steps', 'care_log', 'chat_messages', 'settings'] as const;
const PHOTO_NAME = /^[a-z0-9-]+\.jpg$/;
const FORMAT = 1;

type Row = Record<string, string | number | null>;

export interface Backup {
  app: string;
  format: number;
  schemaVersion: number;
  exportedAt: string;
  tables: Record<string, Row[]>;
  /** file name → base64 JPEG */
  photos: Record<string, string>;
}

/**
 * ponytail: one JSON file with photos as base64 instead of a zip (no extra package).
 * Fine for dozens of plants; switch to a zip library if backups get too big to hold in memory.
 */
export async function exportBackup(db: SQLiteDatabase): Promise<void> {
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  const tables: Record<string, Row[]> = {};
  for (const t of TABLES) tables[t] = await db.getAllAsync<Row>(`SELECT * FROM ${t}`);

  const names = new Set<string>();
  for (const p of tables.plants) if (p.photo_file) names.add(String(p.photo_file));
  for (const c of tables.check_ins) {
    if (c.plant_photo_file) names.add(String(c.plant_photo_file));
    if (c.root_photo_file) names.add(String(c.root_photo_file));
  }
  const photos: Record<string, string> = {};
  for (const n of names) {
    const data = await readPhotoBase64(n);
    if (data) photos[n] = data;
  }

  const backup: Backup = { app: APP_NAME, format: FORMAT, schemaVersion: version, exportedAt: toLocalStamp(new Date()), tables, photos };
  const fileName = `${APP_NAME}-${toDayKey(new Date())}.plantbackup`;
  const json = JSON.stringify(backup);
  if (Platform.OS === 'web') return saveOnWeb(fileName, json);
  const out = new File(Paths.cache, fileName);
  if (out.exists) out.delete();
  out.create();
  await out.write(json);
  await Sharing.shareAsync(out.uri, { mimeType: 'application/json', UTI: 'public.json', dialogTitle: 'Save your backup' });
}

/** iPhone Safari: share sheet ("Save to Files"); elsewhere a normal download. */
async function saveOnWeb(fileName: string, json: string): Promise<void> {
  const file = new globalThis.File([json], fileName, { type: 'application/json' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'PlantCare backup' });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return; // user closed the share sheet
    }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Checks the shape of an untrusted backup file. Throws a readable message if it is not usable. */
export function validateBackup(data: unknown, currentSchema: number): Backup {
  const b = data as Partial<Backup> | null;
  if (!b || typeof b !== 'object' || b.format !== FORMAT || typeof b.tables !== 'object' || !b.tables) {
    throw new Error('This file is not a plant backup.');
  }
  if (typeof b.schemaVersion !== 'number' || b.schemaVersion > currentSchema) {
    throw new Error('This backup comes from a newer version of the app. Update the app first.');
  }
  for (const t of TABLES) {
    if (!Array.isArray(b.tables[t])) throw new Error('The backup is incomplete.');
  }
  const photos = b.photos ?? {};
  for (const name of Object.keys(photos)) {
    if (!PHOTO_NAME.test(name) || typeof photos[name] !== 'string') throw new Error('The backup contains an invalid photo.');
  }
  return { ...(b as Backup), photos };
}

/** Lets the user pick a backup file. Returns null if they cancel. */
export async function pickBackup(db: SQLiteDatabase): Promise<Backup | null> {
  const r = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (r.canceled) return null;
  let parsed: unknown;
  try {
    const uri = r.assets[0].uri;
    const text = Platform.OS === 'web' ? await (await fetch(uri)).text() : await new File(uri).text();
    parsed = JSON.parse(text);
  } catch {
    throw new Error('This file is not a plant backup.');
  }
  const version = (await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version'))?.user_version ?? 0;
  return validateBackup(parsed, version);
}

/** Replaces everything on this iPhone with the backup. */
export async function restoreBackup(db: SQLiteDatabase, backup: Backup): Promise<void> {
  await inTransaction(db, async () => {
    for (const t of [...TABLES].reverse()) await db.runAsync(`DELETE FROM ${t}`);
    for (const t of TABLES) {
      // Only columns that exist in this schema; names come from SQLite, never from the file.
      const cols = (await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${t})`)).map((c) => c.name);
      for (const row of backup.tables[t]) {
        const keys = cols.filter((c) => c in row);
        if (keys.length === 0) continue;
        await db.runAsync(
          `INSERT INTO ${t} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`,
          keys.map((k) => row[k] ?? null),
        );
      }
    }
  });
  await deleteAllPhotos();
  for (const [name, data] of Object.entries(backup.photos)) await writePhotoBase64(name, data);
}
