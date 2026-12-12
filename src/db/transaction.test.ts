import type { SQLiteDatabase } from 'expo-sqlite';

import { inTransaction } from './transaction';

/** Behaves like one SQLite connection: a second BEGIN while one is open fails. */
function fakeDb() {
  let open = false;
  const order: string[] = [];
  const db = {
    async withTransactionAsync(task: () => Promise<void>) {
      if (open) throw new Error('cannot start a transaction within a transaction');
      open = true;
      try {
        await task();
      } finally {
        open = false;
      }
    },
  } as unknown as SQLiteDatabase;
  return { db, order };
}

const tick = () => new Promise((r) => setTimeout(r, 5));

test('two transactions started at the same moment both succeed, one after the other', async () => {
  const { db, order } = fakeDb();
  const results = await Promise.all([
    inTransaction(db, async () => {
      order.push('a start');
      await tick();
      order.push('a end');
      return 1;
    }),
    inTransaction(db, async () => {
      order.push('b start');
      return 2;
    }),
  ]);
  expect(results).toEqual([1, 2]);
  expect(order).toEqual(['a start', 'a end', 'b start']);
});

test('a failed transaction reports its error and does not block the next one', async () => {
  const { db } = fakeDb();
  const failing = inTransaction(db, async () => {
    throw new Error('boom');
  });
  const next = inTransaction(db, async () => 'ok');
  await expect(failing).rejects.toThrow('boom');
  await expect(next).resolves.toBe('ok');
});
