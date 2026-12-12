import type { SQLiteDatabase } from 'expo-sqlite';

// One connection can hold only one transaction. Two quick taps would otherwise both send BEGIN and the
// second fails with "cannot start a transaction within a transaction". So transactions wait in line.
const queues = new WeakMap<SQLiteDatabase, Promise<unknown>>();

/**
 * Runs `fn` in a transaction, after any transaction already running on this database.
 * Use this instead of `db.withTransactionAsync`. Never call it from inside `fn` (it would wait on itself).
 */
export function inTransaction<T>(db: SQLiteDatabase, fn: () => Promise<T>): Promise<T> {
  const previous = queues.get(db) ?? Promise.resolve();
  const run = previous.then(async () => {
    let result!: T;
    await db.withTransactionAsync(async () => {
      result = await fn();
    });
    return result;
  });
  // A failed transaction must not block the ones after it; the caller still gets the error from `run`.
  queues.set(db, run.catch(() => undefined));
  return run;
}
