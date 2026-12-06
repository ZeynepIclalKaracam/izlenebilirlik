import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';

/**
 * Depo katmanının ihtiyaç duyduğu en küçük SQL arayüzü.
 * Uygulamada expo-sqlite, testlerde sql.js bu arayüzü sağlar.
 */
export interface SqlExecutor {
  run(sql: string, params?: unknown[]): Promise<{ lastInsertRowId: number; changes: number }>;
  all<T>(sql: string, params?: unknown[]): Promise<T[]>;
  exec(sql: string): Promise<void>;
}

type Bind = SQLiteBindValue[];

export function expoExecutor(db: SQLiteDatabase): SqlExecutor {
  return {
    async run(sql, params = []) {
      const r = await db.runAsync(sql, params as Bind);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    all<T>(sql: string, params: unknown[] = []) {
      return db.getAllAsync<T>(sql, params as Bind);
    },
    exec(sql) {
      return db.execAsync(sql);
    },
  };
}
