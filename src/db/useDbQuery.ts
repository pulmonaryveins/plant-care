import { useIsFocused } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useEffectEvent, useState } from 'react';

import { useAppStore } from '@/store/app';

/**
 * Loads data from SQLite when the screen gains focus, when `key` changes, or after any write (store `version`).
 * `key` must change whenever anything `load` depends on changes.
 */
export function useDbQuery<T>(key: string, load: (db: SQLiteDatabase) => Promise<T>): T | undefined {
  const db = useSQLiteContext();
  const focused = useIsFocused();
  const version = useAppStore((s) => s.version);
  const [data, setData] = useState<T>();
  const run = useEffectEvent(() => load(db));

  useEffect(() => {
    if (!focused) return;
    let alive = true;
    run().then(
      (d) => alive && setData(d),
      (e) => console.error(`useDbQuery(${key})`, e),
    );
    return () => {
      alive = false;
    };
  }, [focused, key, version]);

  return data;
}
