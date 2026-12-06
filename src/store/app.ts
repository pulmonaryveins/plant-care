import type { SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';

import { setSetting } from '@/db/repo';
import { DEFAULT_SETTINGS, type Settings } from '@/db/types';
import { rescheduleDigests } from '@/services/notifications/schedule';

interface AppState {
  settings: Settings;
  /** Bumped after every write so screens using useDbQuery reload. */
  version: number;
  /** True once the database is open and today's tasks are ready (the splash waits for this). */
  launched: boolean;
  setLaunched: () => void;
  setSettings: (s: Settings) => void;
  bump: () => void;
}

export const useAppStore = create<AppState>((set) => ({
  settings: DEFAULT_SETTINGS,
  version: 0,
  launched: false,
  setLaunched: () => set({ launched: true }),
  setSettings: (settings) => set({ settings }),
  bump: () => set((s) => ({ version: s.version + 1 })),
}));

export async function saveSetting<K extends keyof Settings>(db: SQLiteDatabase, field: K, value: Settings[K]) {
  await setSetting(db, field, value);
  const { settings, setSettings } = useAppStore.getState();
  setSettings({ ...settings, [field]: value });
  await afterChange(db);
}

/** Call after any write: refresh screens and re-plan reminders. */
export async function afterChange(db: SQLiteDatabase) {
  useAppStore.getState().bump();
  await rescheduleDigests(db).catch((e) => console.warn('rescheduleDigests', e));
}
