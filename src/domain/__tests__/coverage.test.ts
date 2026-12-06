import { buildCoverage, requirementStatus } from '../coverage';
import { Link, Requirement, TestCase, TestStatus } from '../types';

const req = (id: number, code: string): Requirement => ({
  id,
  projectId: 1,
  code,
  title: `Gereksinim ${code}`,
  description: '',
  priority: 'MUST',
  createdAt: '2026-12-06T00:00:00.000Z',
});

const tc = (id: number, status: TestStatus): TestCase => ({
  id,
  projectId: 1,
  code: `TC-0${id}`,
  title: `Test ${id}`,
  steps: '',
  expected: '',
  status,
  lastRunAt: null,
});

describe('requirementStatus', () => {
  it('bağlı test yoksa UNCOVERED', () => {
    expect(requirementStatus([])).toBe('UNCOVERED');
  });
  it('bağlı testlerden biri kalmışsa FAILING (öncelik en yüksek)', () => {
    expect(requirementStatus([tc(1, 'PASSED'), tc(2, 'NOT_RUN'), tc(3, 'FAILED')])).toBe('FAILING');
  });
  it('kalan yok ama çalıştırılmamış varsa NOT_RUN', () => {
    expect(requirementStatus([tc(1, 'PASSED'), tc(2, 'NOT_RUN')])).toBe('NOT_RUN');
  });
  it('hepsi geçtiyse PASSING', () => {
    expect(requirementStatus([tc(1, 'PASSED'), tc(2, 'PASSED')])).toBe('PASSING');
  });
});

describe('buildCoverage', () => {
  it('kapsam ve başarı yüzdelerini hesaplar, koda göre sıralar', () => {
    const reqs = [req(3, 'GR-03'), req(1, 'GR-01'), req(2, 'GR-02')];
    const tests = [tc(1, 'FAILED'), tc(2, 'PASSED')];
    const links: Link[] = [
      { requirementId: 1, testCaseId: 1 },
      { requirementId: 2, testCaseId: 2 },
    ];
    const r = buildCoverage(reqs, tests, links);
    expect(r.total).toBe(3);
    expect(r.covered).toBe(2);
    expect(r.passing).toBe(1);
    expect(r.failing).toBe(1);
    expect(r.coveragePct).toBe(67);
    expect(r.passPct).toBe(33);
    expect(r.items.map((i) => i.requirement.code)).toEqual(['GR-01', 'GR-02', 'GR-03']);
    expect(r.items.map((i) => i.status)).toEqual(['FAILING', 'PASSING', 'UNCOVERED']);
  });

  it('gereksinim yoksa yüzdeler 0 olur (NaN değil)', () => {
    const r = buildCoverage([], [tc(1, 'PASSED')], []);
    expect(r.coveragePct).toBe(0);
    expect(r.passPct).toBe(0);
  });

  it('var olmayan teste bağlantıyı yok sayar', () => {
    const r = buildCoverage([req(1, 'GR-01')], [], [{ requirementId: 1, testCaseId: 99 }]);
    expect(r.items[0].status).toBe('UNCOVERED');
    expect(r.covered).toBe(0);
  });
});
