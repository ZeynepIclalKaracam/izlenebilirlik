import { buildCoverage } from '../coverage';
import { coverageToCsv } from '../csv';
import { Requirement, TestCase } from '../types';

const r: Requirement = {
  id: 1,
  projectId: 1,
  code: 'GR-01',
  title: 'Giriş, "hızlı"',
  description: '',
  priority: 'MUST',
  createdAt: '',
};
const t1: TestCase = { id: 1, projectId: 1, code: 'TC-01', title: '', steps: '', expected: '', status: 'PASSED', lastRunAt: null };
const t2: TestCase = { ...t1, id: 2, code: 'TC-02' };

describe('coverageToCsv', () => {
  const csv = coverageToCsv(
    buildCoverage([r], [t1, t2], [
      { requirementId: 1, testCaseId: 1 },
      { requirementId: 1, testCaseId: 2 },
    ]),
  );
  const lines = csv.split('\r\n');

  it('Türkçe başlık satırı üretir', () => {
    expect(lines[0]).toBe('Gereksinim Kodu,Başlık,Öncelik,Durum,Bağlı Testler');
  });

  it('virgül ve tırnak içeren alanları RFC 4180 ile tırnaklar', () => {
    expect(lines[1]).toBe('GR-01,"Giriş, ""hızlı""",Must,Geçti,TC-01;TC-02');
  });
});
