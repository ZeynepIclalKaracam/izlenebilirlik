// Testlerde gerçek SQLite motorunu (sql.js, WebAssembly derlemesi) SqlExecutor arayüzüyle sarar.
import { SqlExecutor } from '../../sql';
import { migrate } from '../../schema';
import { TraceRepository } from '../../repository';
// sql.js'in bu derlemesinin tip tanımı yok; require ile yüklenir.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const initSqlJs = require('sql.js/dist/sql-wasm-inline.js');

export async function createSqlJsExecutor(): Promise<SqlExecutor> {
  const SQL = await initSqlJs();
  const db = new SQL.Database();
  return {
    async exec(sql) {
      db.exec(sql);
    },
    async run(sql, params = []) {
      db.run(sql, params as never[]);
      const id = db.exec('SELECT last_insert_rowid() AS id')[0].values[0][0] as number;
      return { lastInsertRowId: id, changes: db.getRowsModified() };
    },
    async all<T>(sql: string, params: unknown[] = []) {
      const stmt = db.prepare(sql);
      stmt.bind(params as never[]);
      const rows: T[] = [];
      while (stmt.step()) rows.push(stmt.getAsObject() as T);
      stmt.free();
      return rows;
    },
  };
}

export async function createTestRepository(): Promise<TraceRepository> {
  const db = await createSqlJsExecutor();
  await migrate(db);
  return new TraceRepository(db);
}
