import { useIsFocused } from 'expo-router';
import { useSQLiteContext, type SQLiteDatabase } from 'expo-sqlite';
import { useEffect, useEffectEvent, useState } from 'react';

/**
 * Loads data from SQLite whenever the screen gains focus or `key` changes.
 * `key` must change whenever anything `load` depends on changes.
 * ponytail: focus-reload instead of a store; move to Zustand when Phase 2 writes need instant cross-screen updates.
 */
export function useDbQuery<T>(key: string, load: (db: SQLiteDatabase) => Promise<T>): T | undefined {
  const db = useSQLiteContext();
  const focused = useIsFocused();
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
  }, [focused, key]);

  return data;
}
