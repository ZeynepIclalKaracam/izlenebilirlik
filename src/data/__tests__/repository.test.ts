import { ValidationError } from '../../domain/validation';
import { TraceRepository } from '../repository';
import { seedIfEmpty } from '../seed';
import { createTestRepository } from './helpers/sqljsExecutor';

describe('TraceRepository (SQLite entegrasyon)', () => {
  let repo: TraceRepository;
  let projectId: number;

  beforeEach(async () => {
    repo = await createTestRepository();
    projectId = (await repo.createProject({ name: 'Demo', description: '' })).id;
  });

  const newReq = (code = 'GR-01') =>
    repo.saveRequirement({ projectId, code, title: 'Giriş', description: '', priority: 'MUST' });
  const newTest = (code = 'TC-01') =>
    repo.saveTestCase({ projectId, code, title: 'Giriş testi', steps: '', expected: '', status: 'NOT_RUN' });

  it('gereksinim ve testi bağlayıp kapsamı %100 hesaplar', async () => {
    const r = await newReq();
    const t = await newTest();
    await repo.setLinksForRequirement(r.id, [t.id]);
    const cov = await repo.getCoverage(projectId);
    expect(cov.coveragePct).toBe(100);
    expect(cov.items[0].tests.map((x) => x.code)).toEqual(['TC-01']);
  });

  it('getProject kimliğe göre projeyi, yoksa null döner', async () => {
    expect((await repo.getProject(projectId))?.name).toBe('Demo');
    expect(await repo.getProject(9999)).toBeNull();
  });

  it('kodu normalize ederek kaydeder', async () => {
    const r = await newReq('  gr-07 ');
    expect(r.code).toBe('GR-07');
  });

  it('tekrar eden kodu ValidationError ile reddeder', async () => {
    await newReq();
    await expect(newReq('gr-01')).rejects.toBeInstanceOf(ValidationError);
  });

  it('kendi kodunu koruyarak düzenlemeye izin verir', async () => {
    const r = await newReq();
    const updated = await repo.saveRequirement({ ...r, title: 'Yeni başlık' });
    expect(updated.id).toBe(r.id);
    expect(updated.title).toBe('Yeni başlık');
    expect(await repo.listRequirements(projectId)).toHaveLength(1);
  });

  it('gereksinim silinince bağlantıları da silinir', async () => {
    const r = await newReq();
    const t = await newTest();
    await repo.setLinksForRequirement(r.id, [t.id]);
    await repo.deleteRequirement(r.id);
    expect(await repo.listLinks(projectId)).toEqual([]);
    expect(await repo.listTestCases(projectId)).toHaveLength(1);
  });

  it('test silinince bağlantıları da silinir', async () => {
    const r = await newReq();
    const t = await newTest();
    await repo.setLinksForRequirement(r.id, [t.id]);
    await repo.deleteTestCase(t.id);
    expect(await repo.listLinks(projectId)).toEqual([]);
  });

  it('proje silinince tüm verisi silinir', async () => {
    const r = await newReq();
    const t = await newTest();
    await repo.setLinksForRequirement(r.id, [t.id]);
    await repo.deleteProject(projectId);
    expect(await repo.listProjects()).toEqual([]);
    expect(await repo.listRequirements(projectId)).toEqual([]);
    expect(await repo.listTestCases(projectId)).toEqual([]);
    expect(await repo.listLinks(projectId)).toEqual([]);
  });

  it('setLinksForRequirement önceki bağlantıları değiştirir', async () => {
    const r = await newReq();
    const t1 = await newTest('TC-01');
    const t2 = await newTest('TC-02');
    await repo.setLinksForRequirement(r.id, [t1.id]);
    await repo.setLinksForRequirement(r.id, [t2.id]);
    expect(await repo.listLinks(projectId)).toEqual([{ requirementId: r.id, testCaseId: t2.id }]);
  });

  it('test sonucu girilince lastRunAt dolar, NOT_RUN ile temizlenir', async () => {
    const t = await newTest();
    await repo.setTestStatus(t.id, 'FAILED');
    let [saved] = await repo.listTestCases(projectId);
    expect(saved.status).toBe('FAILED');
    expect(saved.lastRunAt).not.toBeNull();
    await repo.setTestStatus(t.id, 'NOT_RUN');
    [saved] = await repo.listTestCases(projectId);
    expect(saved.lastRunAt).toBeNull();
  });

  it('başka projenin testine bağlantı kurulmaz', async () => {
    const r = await newReq();
    const other = (await repo.createProject({ name: 'Diğer', description: '' })).id;
    const foreign = await repo.saveTestCase({ projectId: other, code: 'TC-01', title: 'x', steps: '', expected: '', status: 'NOT_RUN' });
    await repo.setLinksForRequirement(r.id, [foreign.id]);
    expect(await repo.linkedTestCount(r.id)).toBe(0);
  });

  it('aynı anda iki bağlantı kaydı çakışmadan sırayla uygulanır', async () => {
    const r = await newReq();
    const t1 = await newTest('TC-01');
    const t2 = await newTest('TC-02');
    await Promise.all([repo.setLinksForRequirement(r.id, [t1.id]), repo.setLinksForRequirement(r.id, [t2.id])]);
    expect(await repo.listLinks(projectId)).toEqual([{ requirementId: r.id, testCaseId: t2.id }]);
  });

  it('linkedTestCount bağlı test sayısını döner', async () => {
    const r = await newReq();
    const t = await newTest();
    await repo.setLinksForRequirement(r.id, [t.id]);
    expect(await repo.linkedTestCount(r.id)).toBe(1);
  });

  it('seedIfEmpty yalnızca boş veritabanında 6 örnek proje ekler', async () => {
    const fresh = await createTestRepository();
    await seedIfEmpty(fresh);
    await seedIfEmpty(fresh);
    const projects = await fresh.listProjects();
    expect(projects).toHaveLength(6);
    expect(new Set(projects.map((p) => p.name)).size).toBe(6);
    expect(projects[0].name).toBe('Örnek: E-Ticaret Mobil');
    const statuses = new Set<string>();
    for (const p of projects) {
      const cov = await fresh.getCoverage(p.id);
      expect(cov.total).toBeGreaterThanOrEqual(5);
      expect((await fresh.listTestCases(p.id)).length).toBeGreaterThanOrEqual(5);
      cov.items.forEach((i) => statuses.add(i.status));
    }
    expect([...statuses].sort()).toEqual(['FAILING', 'NOT_RUN', 'PASSING', 'UNCOVERED']);
  });

  it('seedIfEmpty proje varsa örnek eklemez', async () => {
    const fresh = await createTestRepository();
    await fresh.createProject({ name: 'Benim projem', description: '' });
    await seedIfEmpty(fresh);
    expect(await fresh.listProjects()).toHaveLength(1);
  });
});
