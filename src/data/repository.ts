import { buildCoverage, CoverageReport } from '../domain/coverage';
import { Link, Project, Requirement, TestCase, TestStatus } from '../domain/types';
import {
  normalizeCode,
  validateProjectInput,
  validateRequirementInput,
  validateTestCaseInput,
} from '../domain/validation';
import { SqlExecutor } from './sql';

export type RequirementInput = Omit<Requirement, 'id' | 'createdAt'> & { id?: number };
export type TestCaseInput = Omit<TestCase, 'id' | 'lastRunAt'> & { id?: number; lastRunAt?: string | null };

const PROJECT_COLS = 'id, name, description, created_at AS createdAt';
const REQ_COLS = 'id, project_id AS projectId, code, title, description, priority, created_at AS createdAt';
const TEST_COLS =
  'id, project_id AS projectId, code, title, steps, expected, status, last_run_at AS lastRunAt';

const now = () => new Date().toISOString();

/** Uygulamanın tüm veri erişimi bu sınıftan geçer; iş kuralları domain katmanından çağrılır. */
export class TraceRepository {
  constructor(private db: SqlExecutor) {}

  // ---------- Projeler ----------
  listProjects(): Promise<Project[]> {
    return this.db.all<Project>(`SELECT ${PROJECT_COLS} FROM projects ORDER BY id DESC`);
  }

  async getProject(id: number): Promise<Project | null> {
    const [p] = await this.db.all<Project>(`SELECT ${PROJECT_COLS} FROM projects WHERE id = ?`, [id]);
    return p ?? null;
  }

  async createProject(input: { name: string; description: string }): Promise<Project> {
    validateProjectInput(input);
    const r = await this.db.run('INSERT INTO projects (name, description, created_at) VALUES (?, ?, ?)', [
      input.name.trim(),
      input.description.trim(),
      now(),
    ]);
    const [p] = await this.db.all<Project>(`SELECT ${PROJECT_COLS} FROM projects WHERE id = ?`, [r.lastInsertRowId]);
    return p;
  }

  async deleteProject(id: number): Promise<void> {
    await this.db.run('DELETE FROM projects WHERE id = ?', [id]);
  }

  // ---------- Gereksinimler ----------
  listRequirements(projectId: number): Promise<Requirement[]> {
    return this.db.all<Requirement>(`SELECT ${REQ_COLS} FROM requirements WHERE project_id = ? ORDER BY code`, [
      projectId,
    ]);
  }

  async getRequirement(id: number): Promise<Requirement | null> {
    const [r] = await this.db.all<Requirement>(`SELECT ${REQ_COLS} FROM requirements WHERE id = ?`, [id]);
    return r ?? null;
  }

  async saveRequirement(input: RequirementInput): Promise<Requirement> {
    const others = await this.db.all<{ code: string }>(
      'SELECT code FROM requirements WHERE project_id = ? AND id <> ?',
      [input.projectId, input.id ?? -1],
    );
    validateRequirementInput(input, others.map((o) => o.code));
    const code = normalizeCode(input.code);
    const values = [code, input.title.trim(), input.description.trim(), input.priority];
    let id = input.id;
    if (id) {
      await this.db.run('UPDATE requirements SET code = ?, title = ?, description = ?, priority = ? WHERE id = ?', [
        ...values,
        id,
      ]);
    } else {
      const r = await this.db.run(
        'INSERT INTO requirements (code, title, description, priority, project_id, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [...values, input.projectId, now()],
      );
      id = r.lastInsertRowId;
    }
    return (await this.getRequirement(id))!;
  }

  async deleteRequirement(id: number): Promise<void> {
    await this.db.run('DELETE FROM requirements WHERE id = ?', [id]);
  }

  async linkedTestCount(requirementId: number): Promise<number> {
    const [r] = await this.db.all<{ n: number }>('SELECT COUNT(*) AS n FROM links WHERE requirement_id = ?', [
      requirementId,
    ]);
    return r.n;
  }

  // ---------- Test senaryoları ----------
  listTestCases(projectId: number): Promise<TestCase[]> {
    return this.db.all<TestCase>(`SELECT ${TEST_COLS} FROM test_cases WHERE project_id = ? ORDER BY code`, [
      projectId,
    ]);
  }

  async getTestCase(id: number): Promise<TestCase | null> {
    const [t] = await this.db.all<TestCase>(`SELECT ${TEST_COLS} FROM test_cases WHERE id = ?`, [id]);
    return t ?? null;
  }

  async saveTestCase(input: TestCaseInput): Promise<TestCase> {
    const others = await this.db.all<{ code: string }>(
      'SELECT code FROM test_cases WHERE project_id = ? AND id <> ?',
      [input.projectId, input.id ?? -1],
    );
    validateTestCaseInput(input, others.map((o) => o.code));
    const code = normalizeCode(input.code);
    const values = [code, input.title.trim(), input.steps.trim(), input.expected.trim()];
    let id = input.id;
    if (id) {
      await this.db.run('UPDATE test_cases SET code = ?, title = ?, steps = ?, expected = ? WHERE id = ?', [
        ...values,
        id,
      ]);
    } else {
      const r = await this.db.run(
        'INSERT INTO test_cases (code, title, steps, expected, project_id, status, last_run_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [...values, input.projectId, input.status, input.lastRunAt ?? null],
      );
      id = r.lastInsertRowId;
    }
    return (await this.getTestCase(id))!;
  }

  async setTestStatus(id: number, status: TestStatus): Promise<void> {
    await this.db.run('UPDATE test_cases SET status = ?, last_run_at = ? WHERE id = ?', [
      status,
      status === 'NOT_RUN' ? null : now(),
      id,
    ]);
  }

  async deleteTestCase(id: number): Promise<void> {
    await this.db.run('DELETE FROM test_cases WHERE id = ?', [id]);
  }

  // ---------- Bağlantılar ----------
  listLinks(projectId: number): Promise<Link[]> {
    return this.db.all<Link>(
      `SELECT l.requirement_id AS requirementId, l.test_case_id AS testCaseId
         FROM links l JOIN requirements r ON r.id = l.requirement_id
        WHERE r.project_id = ?
        ORDER BY l.requirement_id, l.test_case_id`,
      [projectId],
    );
  }

  /**
   * Gereksinimin bağlı test listesini verilen listeyle değiştirir (tek işlem içinde).
   * Yalnızca gereksinimle aynı projedeki testler bağlanır. Tek SQLite bağlantısı paylaşıldığı için
   * işlemler bir kuyrukta sıraya alınır; aynı anda gelen iki çağrı iç içe BEGIN üretmez.
   */
  setLinksForRequirement(requirementId: number, testCaseIds: number[]): Promise<void> {
    return this.serialize(async () => {
      await this.db.exec('BEGIN');
      try {
        await this.db.run('DELETE FROM links WHERE requirement_id = ?', [requirementId]);
        for (const tid of new Set(testCaseIds)) {
          await this.db.run(
            `INSERT INTO links (requirement_id, test_case_id)
             SELECT r.id, t.id FROM requirements r JOIN test_cases t ON t.project_id = r.project_id
              WHERE r.id = ? AND t.id = ?`,
            [requirementId, tid],
          );
        }
        await this.db.exec('COMMIT');
      } catch (e) {
        await this.db.exec('ROLLBACK');
        throw e;
      }
    });
  }

  private queue: Promise<unknown> = Promise.resolve();

  /** Verilen işi önceki işler bitince çalıştırır (önceki işin hatası sonrakini engellemez). */
  private serialize<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task, task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  // ---------- Rapor ----------
  async getCoverage(projectId: number): Promise<CoverageReport> {
    const [reqs, tests, links] = await Promise.all([
      this.listRequirements(projectId),
      this.listTestCases(projectId),
      this.listLinks(projectId),
    ]);
    return buildCoverage(reqs, tests, links);
  }
}
