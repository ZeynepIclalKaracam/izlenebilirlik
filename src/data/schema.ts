import { SqlExecutor } from './sql';

/** Veritabanı şemasını oluşturur. Tekrar çağrılması güvenlidir (IF NOT EXISTS). */
export async function migrate(db: SqlExecutor): Promise<void> {
  await db.exec(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS projects (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      name        TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      created_at  TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS requirements (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      code        TEXT NOT NULL,
      title       TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      priority    TEXT NOT NULL CHECK (priority IN ('MUST','SHOULD','COULD','WONT')),
      created_at  TEXT NOT NULL,
      UNIQUE (project_id, code)
    );

    CREATE TABLE IF NOT EXISTS test_cases (
      id          INTEGER PRIMARY KEY AUTOINCREMENT,
      project_id  INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      code        TEXT NOT NULL,
      title       TEXT NOT NULL,
      steps       TEXT NOT NULL DEFAULT '',
      expected    TEXT NOT NULL DEFAULT '',
      status      TEXT NOT NULL DEFAULT 'NOT_RUN' CHECK (status IN ('PASSED','FAILED','NOT_RUN')),
      last_run_at TEXT,
      UNIQUE (project_id, code)
    );

    CREATE TABLE IF NOT EXISTS links (
      requirement_id INTEGER NOT NULL REFERENCES requirements(id) ON DELETE CASCADE,
      test_case_id   INTEGER NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
      PRIMARY KEY (requirement_id, test_case_id)
    );
  `);
}
