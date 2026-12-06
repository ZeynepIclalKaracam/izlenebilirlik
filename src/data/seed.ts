import { Priority, TestStatus } from '../domain/types';
import { TraceRepository } from './repository';

interface SampleProject {
  name: string;
  description: string;
  reqs: [code: string, title: string, priority: Priority][];
  tests: [code: string, title: string, status: TestStatus, reqCodes: string[]][];
}

/** Demo için örnek projeler; listede bu sırayla (üstten alta) görünür. */
const SAMPLES: SampleProject[] = [
  {
    name: 'Örnek: E-Ticaret Mobil',
    description: 'Demo amaçlı otomatik oluşturulan örnek proje',
    reqs: [
      ['GR-01', 'Kullanıcı e-posta ve şifre ile giriş yapabilmeli', 'MUST'],
      ['GR-02', 'Kullanıcı ürünleri kategoriye göre listeleyebilmeli', 'MUST'],
      ['GR-03', 'Kullanıcı sepete ürün ekleyip çıkarabilmeli', 'MUST'],
      ['GR-04', 'Kullanıcı siparişini kartla ödeyebilmeli', 'SHOULD'],
      ['GR-05', 'Kullanıcı sipariş geçmişini görebilmeli', 'COULD'],
      ['GR-06', 'Uygulama karanlık tema desteklemeli', 'WONT'],
    ],
    tests: [
      ['TC-01', 'Geçerli bilgilerle giriş', 'PASSED', ['GR-01']],
      ['TC-02', 'Hatalı şifre ile giriş reddedilir', 'PASSED', ['GR-01']],
      ['TC-03', 'Kategori filtresi doğru ürünleri gösterir', 'PASSED', ['GR-02']],
      ['TC-04', 'Sepete ekle / çıkar', 'FAILED', ['GR-03']],
      ['TC-05', 'Kart ile ödeme', 'NOT_RUN', ['GR-04']],
      ['TC-06', 'Boş sepette ödeme butonu pasif', 'PASSED', ['GR-03', 'GR-04']],
    ],
  },
  {
    name: 'Örnek: Mobil Bankacılık',
    description: 'Hesap, havale ve güvenlik gereksinimleri',
    reqs: [
      ['GR-01', 'Kullanıcı PIN veya biyometri ile giriş yapabilmeli', 'MUST'],
      ['GR-02', 'Kullanıcı hesap bakiyesini ve hareketlerini görebilmeli', 'MUST'],
      ['GR-03', 'Kullanıcı IBAN ile havale yapabilmeli', 'MUST'],
      ['GR-04', 'Oturum 5 dakika işlem yapılmazsa kapanmalı', 'MUST'],
      ['GR-05', 'Kullanıcı hesap dökümünü PDF olarak indirebilmeli', 'SHOULD'],
      ['GR-06', 'Kullanıcı harcamalarını kategorilere göre görebilmeli', 'COULD'],
    ],
    tests: [
      ['TC-01', 'Doğru PIN ile giriş', 'PASSED', ['GR-01']],
      ['TC-02', '3 hatalı PIN sonrası hesap kilitlenir', 'PASSED', ['GR-01']],
      ['TC-03', 'Bakiye ve son 30 gün hareketleri listelenir', 'PASSED', ['GR-02']],
      ['TC-04', 'Geçerli IBAN ile havale', 'PASSED', ['GR-03']],
      ['TC-05', 'Geçersiz IBAN reddedilir', 'FAILED', ['GR-03']],
      ['TC-06', 'Hareketsiz oturum 5 dakikada kapanır', 'PASSED', ['GR-04']],
      ['TC-07', 'Hesap dökümü PDF indirme', 'NOT_RUN', ['GR-05']],
    ],
  },
  {
    name: 'Örnek: Hastane Randevu',
    description: 'Randevu alma, iptal ve hatırlatma akışları',
    reqs: [
      ['GR-01', 'Hasta T.C. kimlik numarası ile kayıt olabilmeli', 'MUST'],
      ['GR-02', 'Hasta bölüm ve doktora göre boş saatleri görebilmeli', 'MUST'],
      ['GR-03', 'Hasta randevu alabilmeli', 'MUST'],
      ['GR-04', 'Hasta randevusunu 24 saat öncesine kadar iptal edebilmeli', 'SHOULD'],
      ['GR-05', 'Randevudan bir gün önce bildirim gönderilmeli', 'SHOULD'],
      ['GR-06', 'Hasta tahlil sonuçlarını görüntüleyebilmeli', 'COULD'],
    ],
    tests: [
      ['TC-01', 'Geçerli T.C. no ile kayıt', 'PASSED', ['GR-01']],
      ['TC-02', 'Geçersiz T.C. no reddedilir', 'PASSED', ['GR-01']],
      ['TC-03', 'Kardiyoloji için boş saatler listelenir', 'PASSED', ['GR-02']],
      ['TC-04', 'Boş saate randevu alma', 'PASSED', ['GR-03']],
      ['TC-05', 'Dolu saate randevu alınamaz', 'PASSED', ['GR-03']],
      ['TC-06', '24 saatten az kala iptal engellenir', 'FAILED', ['GR-04']],
    ],
  },
  {
    name: 'Örnek: Yemek Siparişi',
    description: 'Restoran listeleme, sipariş ve kurye takibi',
    reqs: [
      ['GR-01', 'Kullanıcı konumuna yakın restoranları görebilmeli', 'MUST'],
      ['GR-02', 'Kullanıcı menüden ürün seçip sipariş verebilmeli', 'MUST'],
      ['GR-03', 'Kullanıcı siparişinin durumunu takip edebilmeli', 'MUST'],
      ['GR-04', 'Kullanıcı kupon kodu kullanabilmeli', 'SHOULD'],
      ['GR-05', 'Kullanıcı restoranı puanlayıp yorum yapabilmeli', 'COULD'],
      ['GR-06', 'Kurye canlı haritada gösterilmeli', 'WONT'],
    ],
    tests: [
      ['TC-01', 'Konum izniyle yakın restoranlar listelenir', 'PASSED', ['GR-01']],
      ['TC-02', 'Sepetteki ürünlerle sipariş verme', 'NOT_RUN', ['GR-02']],
      ['TC-03', 'Minimum tutar altında sipariş engellenir', 'NOT_RUN', ['GR-02']],
      ['TC-04', 'Sipariş durumu "Yolda" olarak güncellenir', 'NOT_RUN', ['GR-03']],
      ['TC-05', 'Süresi geçmiş kupon reddedilir', 'FAILED', ['GR-04']],
      ['TC-06', 'Geçerli kupon indirimi uygular', 'NOT_RUN', ['GR-04']],
    ],
  },
  {
    name: 'Örnek: Fitness Takip',
    description: 'Antrenman kaydı, adım sayar ve hedefler',
    reqs: [
      ['GR-01', 'Kullanıcı antrenmanını süre ve türüyle kaydedebilmeli', 'MUST'],
      ['GR-02', 'Uygulama günlük adım sayısını göstermeli', 'MUST'],
      ['GR-03', 'Kullanıcı haftalık hedef belirleyebilmeli', 'SHOULD'],
      ['GR-04', 'Hedefe ulaşınca bildirim gösterilmeli', 'SHOULD'],
      ['GR-05', 'Kullanıcı haftalık ilerleme grafiğini görebilmeli', 'COULD'],
    ],
    tests: [
      ['TC-01', '30 dakikalık koşu kaydı', 'PASSED', ['GR-01']],
      ['TC-02', 'Süresi 0 olan antrenman reddedilir', 'PASSED', ['GR-01']],
      ['TC-03', 'Adım sayısı sensörden okunur', 'PASSED', ['GR-02']],
      ['TC-04', 'Haftalık 10.000 adım hedefi kaydedilir', 'PASSED', ['GR-03']],
      ['TC-05', 'Hedef tamamlanınca bildirim', 'PASSED', ['GR-03', 'GR-04']],
      ['TC-06', 'Grafik son 7 günü gösterir', 'PASSED', ['GR-05']],
    ],
  },
  {
    name: 'Örnek: Kampüs Kütüphanesi',
    description: 'Kitap arama, ödünç alma ve iade',
    reqs: [
      ['GR-01', 'Öğrenci kitabı ad, yazar veya ISBN ile arayabilmeli', 'MUST'],
      ['GR-02', 'Öğrenci kitabın rafta olup olmadığını görebilmeli', 'MUST'],
      ['GR-03', 'Öğrenci kitabı rezerve edebilmeli', 'SHOULD'],
      ['GR-04', 'İade tarihi yaklaşınca hatırlatma gönderilmeli', 'SHOULD'],
      ['GR-05', 'Geciken iadeler için ceza hesaplanmalı', 'COULD'],
      ['GR-06', 'Öğrenci okuduğu kitapları listeleyebilmeli', 'COULD'],
    ],
    tests: [
      ['TC-01', 'ISBN ile arama tek sonuç döner', 'PASSED', ['GR-01']],
      ['TC-02', 'Yazar adıyla kısmi arama', 'PASSED', ['GR-01']],
      ['TC-03', 'Ödünçteki kitap "Rafta değil" gösterilir', 'PASSED', ['GR-02']],
      ['TC-04', 'Rezerve edilen kitap başkasına verilemez', 'NOT_RUN', ['GR-03']],
      ['TC-05', 'Gecikme cezası günlük tutarla hesaplanır', 'FAILED', ['GR-05']],
    ],
  },
];

async function createSample(repo: TraceRepository, sample: SampleProject): Promise<void> {
  const p = await repo.createProject({ name: sample.name, description: sample.description });
  const reqIds = new Map<string, number>();
  for (const [code, title, priority] of sample.reqs) {
    const r = await repo.saveRequirement({ projectId: p.id, code, title, description: '', priority });
    reqIds.set(code, r.id);
  }
  const linksByReq = new Map<number, number[]>();
  for (const [code, title, status, reqCodes] of sample.tests) {
    const t = await repo.saveTestCase({ projectId: p.id, code, title, steps: '', expected: '', status: 'NOT_RUN' });
    if (status !== 'NOT_RUN') await repo.setTestStatus(t.id, status);
    for (const rc of reqCodes) {
      const rid = reqIds.get(rc)!;
      linksByReq.set(rid, [...(linksByReq.get(rid) ?? []), t.id]);
    }
  }
  for (const [rid, tids] of linksByReq) await repo.setLinksForRequirement(rid, tids);
}

/** İlk açılışta, demo için örnek projeleri oluşturur. Veritabanında proje varsa hiçbir şey yapmaz. */
export async function seedIfEmpty(repo: TraceRepository): Promise<void> {
  if ((await repo.listProjects()).length > 0) return;
  // Liste en yeni projeyi üstte gösterdiği için ters sırada oluşturulur.
  for (const sample of [...SAMPLES].reverse()) await createSample(repo, sample);
}
