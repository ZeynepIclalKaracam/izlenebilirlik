import { Link, Requirement, RequirementStatus, TestCase } from './types';

export interface RequirementCoverage {
  requirement: Requirement;
  tests: TestCase[];
  status: RequirementStatus;
}

export interface CoverageReport {
  total: number;
  covered: number;
  passing: number;
  failing: number;
  coveragePct: number;
  passPct: number;
  items: RequirementCoverage[];
}

/**
 * Bir gereksinimin durumunu bağlı testlerinden türetir.
 * Öncelik: bağlı test yok > en az bir KALDI > en az bir ÇALIŞTIRILMADI > hepsi GEÇTİ.
 */
export function requirementStatus(tests: TestCase[]): RequirementStatus {
  if (tests.length === 0) return 'UNCOVERED';
  if (tests.some((t) => t.status === 'FAILED')) return 'FAILING';
  if (tests.some((t) => t.status === 'NOT_RUN')) return 'NOT_RUN';
  return 'PASSING';
}

const pct = (part: number, total: number) => (total === 0 ? 0 : Math.round((part / total) * 100));

export function buildCoverage(reqs: Requirement[], tests: TestCase[], links: Link[]): CoverageReport {
  const testById = new Map(tests.map((t) => [t.id, t]));
  const testsByReq = new Map<number, TestCase[]>();
  for (const l of links) {
    const t = testById.get(l.testCaseId);
    if (!t) continue;
    const list = testsByReq.get(l.requirementId) ?? [];
    list.push(t);
    testsByReq.set(l.requirementId, list);
  }

  const items = [...reqs]
    .sort((a, b) => a.code.localeCompare(b.code, 'tr', { numeric: true }))
    .map((requirement) => {
      const linked = (testsByReq.get(requirement.id) ?? []).sort((a, b) =>
        a.code.localeCompare(b.code, 'tr', { numeric: true }),
      );
      return { requirement, tests: linked, status: requirementStatus(linked) };
    });

  const total = items.length;
  const covered = items.filter((i) => i.status !== 'UNCOVERED').length;
  const passing = items.filter((i) => i.status === 'PASSING').length;
  const failing = items.filter((i) => i.status === 'FAILING').length;

  return {
    total,
    covered,
    passing,
    failing,
    coveragePct: pct(covered, total),
    passPct: pct(passing, total),
    items,
  };
}
