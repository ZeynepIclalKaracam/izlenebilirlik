import { Priority, TestStatus } from '../domain/types';
import { TraceRepository } from './repository';

const REQS: [string, string, Priority][] = [
  ['GR-01', 'Kullanıcı e-posta ve şifre ile giriş yapabilmeli', 'MUST'],
  ['GR-02', 'Kullanıcı ürünleri kategoriye göre listeleyebilmeli', 'MUST'],
  ['GR-03', 'Kullanıcı sepete ürün ekleyip çıkarabilmeli', 'MUST'],
  ['GR-04', 'Kullanıcı siparişini kartla ödeyebilmeli', 'SHOULD'],
  ['GR-05', 'Kullanıcı sipariş geçmişini görebilmeli', 'COULD'],
  ['GR-06', 'Uygulama karanlık tema desteklemeli', 'WONT'],
];

const TESTS: [string, string, TestStatus, string[]][] = [
  ['TC-01', 'Geçerli bilgilerle giriş', 'PASSED', ['GR-01']],
  ['TC-02', 'Hatalı şifre ile giriş reddedilir', 'PASSED', ['GR-01']],
  ['TC-03', 'Kategori filtresi doğru ürünleri gösterir', 'PASSED', ['GR-02']],
  ['TC-04', 'Sepete ekle / çıkar', 'FAILED', ['GR-03']],
  ['TC-05', 'Kart ile ödeme', 'NOT_RUN', ['GR-04']],
  ['TC-06', 'Boş sepette ödeme butonu pasif', 'PASSED', ['GR-03', 'GR-04']],
];

/** İlk açılışta, demo için örnek bir proje oluşturur. Veritabanında proje varsa hiçbir şey yapmaz. */
export async function seedIfEmpty(repo: TraceRepository): Promise<void> {
  if ((await repo.listProjects()).length > 0) return;
  const p = await repo.createProject({
    name: 'Örnek: E-Ticaret Mobil',
    description: 'Demo amaçlı otomatik oluşturulan örnek proje',
  });
  const reqIds = new Map<string, number>();
  for (const [code, title, priority] of REQS) {
    const r = await repo.saveRequirement({ projectId: p.id, code, title, description: '', priority });
    reqIds.set(code, r.id);
  }
  const linksByReq = new Map<number, number[]>();
  for (const [code, title, status, reqCodes] of TESTS) {
    const t = await repo.saveTestCase({ projectId: p.id, code, title, steps: '', expected: '', status: 'NOT_RUN' });
    if (status !== 'NOT_RUN') await repo.setTestStatus(t.id, status);
    for (const rc of reqCodes) {
      const rid = reqIds.get(rc)!;
      linksByReq.set(rid, [...(linksByReq.get(rid) ?? []), t.id]);
    }
  }
  for (const [rid, tids] of linksByReq) await repo.setLinksForRequirement(rid, tids);
}
