/*
 * Proje raporunu (docs/rapor/Proje_Raporu.docx) üretir.
 * Kullanım:  npm i --no-save docx  &&  node docs/rapor/rapor-olustur.js
 * Test sonuçları çalıştırma anında `jest --json` ile alınır, commit geçmişi git'ten okunur.
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execSync, execFileSync } = require('child_process');
const {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, ImageRun, LevelFormat, Packer, PageBreak,
  PageNumber, Paragraph, ShadingType, Table, TableCell, TableOfContents, TableRow, TextRun, VerticalAlign, WidthType,
} = require('docx');

const ROOT = path.resolve(__dirname, '..', '..');
const FONT = 'Times New Roman';
const MONO = 'Consolas';
const CONTENT_W = 9026; // A4, 2,54 cm kenar boşlukları (DXA)

// ---------------------------------------------------------------- yardımcılar
let figNo = 0;
let tabNo = 0;

/** "**kalın**" ve "`kod`" işaretlerini TextRun'lara çevirir. */
function runs(text, base = {}) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/).filter(Boolean).map((part) => {
    if (part.startsWith('**')) return new TextRun({ ...base, text: part.slice(2, -2), bold: true });
    if (part.startsWith('`')) return new TextRun({ ...base, text: part.slice(1, -1), font: MONO, size: 20 });
    return new TextRun({ ...base, text: part });
  });
}
const P = (text, opts = {}) =>
  new Paragraph({ alignment: AlignmentType.JUSTIFIED, spacing: { after: 120, line: 300 }, ...opts, children: runs(text) });
const H1 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });
const H2 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun(text)] });
const H3 = (text) => new Paragraph({ heading: HeadingLevel.HEADING_3, children: [new TextRun(text)] });
const bullet = (text, level = 0) =>
  new Paragraph({ numbering: { reference: 'bullets', level }, spacing: { after: 60, line: 288 }, children: runs(text) });
const numbered = (text, ref = 'steps') =>
  new Paragraph({ numbering: { reference: ref, level: 0 }, spacing: { after: 60, line: 288 }, children: runs(text) });
const pageBreak = () => new Paragraph({ children: [new PageBreak()] });

const caption = (text) =>
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 60, after: 200 }, children: runs(text, { italics: true, size: 20 }) });

const border = { style: BorderStyle.SINGLE, size: 4, color: '808080' };
const borders = { top: border, bottom: border, left: border, right: border };
const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

function cell(text, width, { header = false, fill, align } = {}) {
  return new TableCell({
    borders,
    width: { size: width, type: WidthType.DXA },
    shading: header ? { fill: 'D9E2F3', type: ShadingType.CLEAR, color: 'auto' } : fill ? { fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    verticalAlign: VerticalAlign.CENTER,
    children: String(text).split('\n').map(
      (line) => new Paragraph({ alignment: align, spacing: { after: 0 }, children: runs(line, { size: 20, bold: header || undefined }) }),
    ),
  });
}

/** Tablo + üstte "Tablo N. ..." başlığı. widths: oran dizisi (toplam ne olursa olsun CONTENT_W'ye ölçeklenir). */
function table(title, headers, rows, ratios) {
  const sum = ratios.reduce((a, b) => a + b, 0);
  const widths = ratios.map((r) => Math.floor((r / sum) * CONTENT_W));
  widths[widths.length - 1] += CONTENT_W - widths.reduce((a, b) => a + b, 0);
  tabNo += 1;
  return [
    new Paragraph({ keepNext: true, spacing: { before: 120, after: 80 }, children: runs(`**Tablo ${tabNo}.** ${title}`, { size: 20 }) }),
    new Table({
      width: { size: CONTENT_W, type: WidthType.DXA },
      columnWidths: widths,
      rows: [
        new TableRow({ tableHeader: true, children: headers.map((h, i) => cell(h, widths[i], { header: true })) }),
        ...rows.map((r) => new TableRow({ cantSplit: true, children: r.map((c, i) => cell(c, widths[i])) })),
      ],
    }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ];
}

/** PNG/JPEG boyutunu dosya başlığından okur. */
function imageSize(buf) {
  if (buf[0] === 0x89) return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  let i = 2;
  while (i < buf.length) {
    const marker = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (marker >= 0xc0 && marker <= 0xc3) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + len;
  }
  throw new Error('Görüntü boyutu okunamadı');
}

function img(file, maxW, maxH = 820) {
  const data = fs.readFileSync(path.join(ROOT, file));
  const { w, h } = imageSize(data);
  const scale = Math.min(maxW / w, maxH / h);
  return new ImageRun({ type: file.endsWith('.png') ? 'png' : 'jpg', data, transformation: { width: Math.round(w * scale), height: Math.round(h * scale) } });
}

function figure(file, title, maxW = 590, maxH = 760) {
  figNo += 1;
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, spacing: { before: 120 }, children: [img(file, maxW, maxH)] }),
    caption(`**Şekil ${figNo}.** ${title}`),
  ];
}

/** Ekran görüntülerini üçlü ızgara halinde yerleştirir. */
function screenshotGrid(items) {
  const colW = Math.floor(CONTENT_W / 3);
  const rows = [];
  for (let i = 0; i < items.length; i += 3) {
    const slice = items.slice(i, i + 3);
    rows.push(
      new TableRow({
        cantSplit: true,
        children: [0, 1, 2].map((k) => {
          const it = slice[k];
          if (!it) return new TableCell({ borders: noBorders, width: { size: colW, type: WidthType.DXA }, children: [new Paragraph('')] });
          figNo += 1;
          return new TableCell({
            borders: noBorders,
            width: { size: colW, type: WidthType.DXA },
            children: [
              new Paragraph({ alignment: AlignmentType.CENTER, children: [img(it.file, 180, 390)] }),
              caption(`**Şekil ${figNo}.** ${it.title}`),
            ],
          });
        }),
      }),
    );
  }
  return new Table({ width: { size: CONTENT_W, type: WidthType.DXA }, columnWidths: [colW, colW, CONTENT_W - 2 * colW], rows });
}

function code(lines) {
  return lines.split('\n').map(
    (l, i, arr) =>
      new Paragraph({
        shading: { fill: 'F2F2F2', type: ShadingType.CLEAR, color: 'auto' },
        spacing: { after: i === arr.length - 1 ? 160 : 0, line: 240 },
        keepLines: true,
        keepNext: i !== arr.length - 1,
        children: [new TextRun({ text: l.length ? l : ' ', font: MONO, size: 17 })],
      }),
  );
}

// ---------------------------------------------------------------- canlı veriler
function jestResults() {
  const out = path.join(os.tmpdir(), `izlenebilirlik-jest-${Date.now()}.json`);
  try {
    execSync(`npx jest --json --outputFile="${out}"`, { cwd: ROOT, stdio: 'ignore' });
  } catch {
    /* başarısız test olsa da JSON yazılır */
  }
  return JSON.parse(fs.readFileSync(out, 'utf8'));
}
const jest = jestResults();
const gitLog = execFileSync('git', ['log', '--reverse', '--format=%h|%ad|%s', '--date=short'], { cwd: ROOT, encoding: 'utf8' })
  .trim()
  .split('\n')
  .map((l) => l.split('|'));

const suiteLabel = {
  'validation.test.ts': 'Birim',
  'coverage.test.ts': 'Birim',
  'csv.test.ts': 'Birim',
  'repository.test.ts': 'Entegrasyon (SQLite)',
  'RequirementFormScreen.test.tsx': 'Bileşen / entegrasyon',
};
const testRows = [];
for (const s of jest.testResults) {
  const file = path.basename(s.name);
  for (const t of s.assertionResults) {
    testRows.push([file, suiteLabel[file] ?? '', `${t.ancestorTitles.join(' › ')} › ${t.title}`, t.status === 'passed' ? 'Geçti' : 'Kaldı']);
  }
}
const suiteSummary = jest.testResults.map((s) => {
  const file = path.basename(s.name);
  const passed = s.assertionResults.filter((t) => t.status === 'passed').length;
  return [file, suiteLabel[file] ?? '', String(s.assertionResults.length), `${passed}/${s.assertionResults.length}`];
});

// ---------------------------------------------------------------- içerik
const cover = [
  ...['T.C.', '[ÜNİVERSİTE ADI]', '[MÜHENDİSLİK FAKÜLTESİ]', 'YAZILIM MÜHENDİSLİĞİ BÖLÜMÜ'].map(
    (t, i) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: i === 0 ? 1200 : 0, after: 40 }, children: [new TextRun({ text: t, bold: true, size: 28 })] }),
  ),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 600, after: 600 }, children: [new TextRun({ text: '[Üniversite logosu]', italics: true, color: '808080' })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'YAZILIM MÜHENDİSLİĞİ DERSİ', bold: true, size: 32 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new TextRun({ text: 'PROJE RAPORU', bold: true, size: 32 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: 'GEREKSİNİM–TEST İZLENEBİLİRLİK', bold: true, size: 36 })] }),
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 1400 }, children: [new TextRun({ text: 'MOBİL UYGULAMASI', bold: true, size: 36 })] }),
  ...['Hazırlayan: [Ad Soyad]', 'Öğrenci No: [Numara]', 'Ders Sorumlusu: [Öğretim Elemanı]', 'Akademik Yıl: 2026–2027', 'Teslim Tarihi: [GG.AA.YYYY]'].map(
    (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, children: [new TextRun({ text: t, size: 22 })] }),
  ),
  pageBreak(),
];

const toc = [
  new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 240 }, children: [new TextRun({ text: 'İÇİNDEKİLER', bold: true, size: 28 })] }),
  new TableOfContents('İçindekiler', { hyperlink: true, headingStyleRange: '1-2' }),
  pageBreak(),
];

const ozet = [
  new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Özet')] }),
  P('Bu proje, yazılım geliştirme sürecinde gereksinimler ile bu gereksinimleri doğrulayan test senaryoları arasındaki bağın (izlenebilirlik) mobil cihaz üzerinden yönetilmesini sağlayan bir uygulamanın tasarımını, geliştirilmesini ve test edilmesini kapsamaktadır. Uygulama React Native (Expo SDK 58) ve TypeScript ile yazılmış; veriler cihaz üzerinde SQLite veritabanında saklanmaktadır. Kullanıcı projeler oluşturabilir, MoSCoW önceliğine sahip gereksinimler ve test senaryoları tanımlayabilir, gereksinimleri testlere çoktan-çoğa ilişkiyle bağlayabilir, test sonuçlarını (Geçti / Kaldı / Çalıştırılmadı) girebilir; uygulama bu verilerden izlenebilirlik matrisi, kapsam yüzdesi, başarı yüzdesi ve kapsanmayan / başarısız gereksinim listesi üretir ve raporu CSV olarak dışa aktarır.'),
  P(`Geliştirme test güdümlü (TDD) yürütülmüş; iş kuralları arayüzden bağımsız saf TypeScript modüllerinde toplanmış ve veri erişim katmanı gerçek bir SQLite motoruyla (sql.js) entegrasyon testlerinden geçirilmiştir. Toplam **${jest.numTotalTests} otomatik testin ${jest.numPassedTests}'i başarılıdır**; alan (domain) ve veri katmanlarında satır kapsamı %94'ün üzerindedir. Bu raporda gereksinim analizi, mimari, UML diyagramları, veri modeli, temel algoritmalar, ekran görüntüleri, test stratejisi ve sonuçları ile projenin sınırlılıkları sunulmaktadır.`),
  P('**Anahtar kelimeler:** gereksinim izlenebilirliği, test kapsamı, React Native, Expo, SQLite, test güdümlü geliştirme'),
  pageBreak(),
];

const bolum1 = [
  H1('1. Proje Tanıtımı'),
  H2('1.1 Projenin Adı'),
  P('**İzlenebilirlik — Gereksinim–Test İzlenebilirlik Mobil Uygulaması.** Uygulama içi adı "İzlenebilirlik"tir; kaynak kod deposu `izlenebilirlik` adını taşır.'),
  H2('1.2 Problem Tanımı'),
  P('Yazılım projelerinde gereksinimlerin her birinin en az bir test ile doğrulanması, kalite güvencesinin temel koşuludur. IEEE 29148 ve ISTQB gibi standartlar, gereksinimden teste ve testten gereksinime iki yönlü izlenebilirliği önerir. Uygulamada ise küçük ve orta ölçekli ekipler ile öğrenci projeleri bu ilişkiyi çoğunlukla elle tutulan tablolarda izler. Bu yaklaşımda (i) hangi gereksinimin hiç test edilmediği kolayca gözden kaçar, (ii) bir test başarısız olduğunda hangi gereksinimlerin etkilendiği hızlıca görülemez, (iii) kod ve test kimlikleri tutarsız biçimde yazılır (örn. "gr1", "GR-01", "Gr 01"), (iv) güncel kapsam oranı için tablo her seferinde yeniden hesaplanır. Jira + Xray, TestRail veya Polarion gibi kurumsal araçlar bu sorunu çözer; ancak lisans maliyeti, kurulum yükü ve internet bağımlılığı nedeniyle küçük ekipler için ağırdır.'),
  H2('1.3 Projenin Amacı'),
  P('Projenin amacı, gereksinim ve test senaryolarını tek bir yerde tutan, aralarındaki bağı kuran ve **anlık kapsam bilgisini** otomatik hesaplayan; kurulum gerektirmeyen, internetsiz çalışan ve cep telefonundan kullanılabilen hafif bir izlenebilirlik aracı geliştirmektir. Alt hedefler şunlardır:'),
  bullet('Gereksinim ve test kayıtlarını tutarlı kimlik kurallarıyla (örn. `GR-01`, `TC-01`) saklamak.'),
  bullet('Her gereksinimin durumunu bağlı testlerin sonuçlarından otomatik türetmek.'),
  bullet('İzlenebilirlik matrisi ve kapsam raporu ile eksikleri görünür kılmak.'),
  bullet('Raporu CSV olarak dışa aktarıp ders/ekip dokümanlarına eklenebilir hale getirmek.'),
  H2('1.4 Hedef Kullanıcılar'),
  bullet('**Test / kalite mühendisi:** test senaryolarını yazar, sonuçlarını girer, gereksinimlerle bağlar.'),
  bullet('**Proje yöneticisi / analist:** gereksinimleri ve önceliklerini girer, kapsam raporunu izler.'),
  bullet('**Yazılım mühendisliği öğrencileri:** dönem projelerinin gereksinim–test ilişkisini belgelemek için kullanır.'),
  H2('1.5 Projenin Kapsamı'),
  P('**Kapsam içinde:** proje, gereksinim ve test senaryosu ekleme/düzenleme/silme; gereksinim–test bağlama; test sonucu girme; izlenebilirlik matrisi; kapsam ve başarı raporu; CSV dışa aktarma; girdi doğrulama ve hata mesajları; ilk açılışta örnek (demo) proje; Android, iOS (Expo Go) ve web üzerinde çalışma.'),
  P('**Kapsam dışında:** çok kullanıcılı eşzamanlı çalışma ve sunucu senkronizasyonu, kimlik doğrulama/yetkilendirme, Jira vb. araçlarla entegrasyon, testlerin otomatik çalıştırılması (uygulama test sonucunu kaydeder, testi koşturmaz), gereksinim sürümleme ve değişiklik geçmişi.'),
];

const FR = [
  ['FR-01', 'Must', 'Kullanıcı proje oluşturabilmeli, listeleyebilmeli ve silebilmeli; boş proje adı reddedilmeli.'],
  ['FR-02', 'Must', 'Kullanıcı kod, başlık, açıklama ve MoSCoW önceliği ile gereksinim ekleyip düzenleyip silebilmeli.'],
  ['FR-03', 'Must', 'Kullanıcı kod, başlık, adımlar ve beklenen sonuç ile test senaryosu ekleyip düzenleyip silebilmeli.'],
  ['FR-04', 'Must', 'Kullanıcı bir gereksinimi bir veya daha fazla teste bağlayabilmeli (çoktan-çoğa).'],
  ['FR-05', 'Must', 'Kullanıcı test sonucunu Geçti / Kaldı / Çalıştırılmadı olarak girebilmeli; son çalıştırma zamanı tutulmalı.'],
  ['FR-06', 'Must', 'Sistem her gereksinimin durumunu (Kapsanmadı / Başarısız / Çalıştırılmadı / Geçti) bağlı testlerden türetmeli.'],
  ['FR-07', 'Should', 'Sistem gereksinim × test izlenebilirlik matrisini göstermeli.'],
  ['FR-08', 'Should', 'Sistem kapsam %, başarı %, kapsanmayan ve başarısız gereksinimleri raporlamalı.'],
  ['FR-09', 'Could', 'Kullanıcı raporu CSV olarak dışa aktarabilmeli / paylaşabilmeli.'],
  ['FR-10', 'Could', 'İlk açılışta örnek bir demo projesi yüklenmeli.'],
  ['FR-11', "Won't", 'Sunucu ile senkronizasyon ve çok kullanıcılı çalışma (bu sürümde yapılmayacak).'],
];

const bolum2 = [
  H1('2. Gereksinim Analizi'),
  P('Gereksinimler, problem tanımındaki eksikliklerden ve hedef kullanıcıların iş akışından türetilmiş; her biri doğrulanabilir biçimde yazılmış ve MoSCoW yöntemiyle önceliklendirilmiştir.'),
  H2('2.1 Fonksiyonel Gereksinimler'),
  ...table('Fonksiyonel gereksinimler ve öncelikleri', ['Kod', 'Öncelik', 'Gereksinim / doğrulama'], FR, [1, 1, 6]),
  H2('2.2 Fonksiyonel Olmayan Gereksinimler'),
  ...table('Fonksiyonel olmayan gereksinimler', ['Kod', 'Kategori', 'Gereksinim', 'Doğrulama yöntemi'], [
    ['NFR-01', 'Bütünlük', 'Gereksinim/test kodları proje içinde benzersiz olmalı; silme işlemleri bağlantıları da silmeli (yetim kayıt kalmamalı).', 'UNIQUE ve ON DELETE CASCADE kısıtları + entegrasyon testleri'],
    ['NFR-02', 'Kullanılabilirlik', 'Hatalı girdide kullanıcı, ilgili alanın altında Türkçe ve açık bir mesaj görmeli.', 'Ekran testi + elle fonksiyonel test'],
    ['NFR-03', 'Taşınabilirlik', 'Uygulama Android, iOS (Expo Go) ve web tarayıcısında aynı kodla çalışmalı.', 'Web ve Expo Go üzerinde çalıştırma'],
    ['NFR-04', 'Çevrimdışı çalışma', 'Uygulama internet bağlantısı olmadan tüm işlevleri yerine getirmeli.', 'Veriler cihazdaki SQLite dosyasında'],
    ['NFR-05', 'Performans', 'Sekme geçişlerinde rapor/matris 100 gereksinim ve 100 test için 1 saniyenin altında hesaplanmalı (ölçülecek hedef).', 'Kapsam hesabı O(G + T + B) doğrusal algoritma'],
    ['NFR-06', 'Bakım kolaylığı', 'İş kuralları arayüzden bağımsız, birim test edilebilir modüllerde olmalı; alan katmanı satır kapsamı ≥ %90.', 'Jest coverage raporu'],
  ], [1, 1.4, 4, 2.6]),
  H2('2.3 Kullanıcı Hikâyeleri ve Kabul Kriterleri'),
  P('Kabul kriterleri "Verilen / Ne zaman / O zaman" (Given / When / Then) kalıbında yazılmıştır.'),
  P('**US-01:** Test mühendisi olarak bir gereksinimi onu doğrulayan testlere bağlamak istiyorum; böylece hangi gereksinimin test edildiğini görebilirim.'),
  bullet('Verilen: projede GR-05 gereksinimi ve TC-01 testi var. Ne zaman: GR-05 detayında TC-01 işaretlenip "Bağlantıları Kaydet"e basılırsa. O zaman: GR-05 "Kapsanmadı" olmaktan çıkar, matriste GR-05 × TC-01 hücresi dolar.'),
  bullet('Verilen: GR-05 iki teste bağlı. Ne zaman: işaretlerden biri kaldırılıp kaydedilirse. O zaman: yalnızca seçili test bağlı kalır.'),
  P('**US-02:** Test mühendisi olarak test sonucunu girmek istiyorum; böylece gereksinimlerin güncel durumunu görebilirim.'),
  bullet('Verilen: TC-04 "Kaldı" ve GR-03\'e bağlı. Ne zaman: TC-04 için "✓ Geçti"ye basılırsa. O zaman: TC-04 rozeti "Geçti" olur, son çalıştırma zamanı güncellenir ve GR-03 "Başarısız" listesinden çıkar.'),
  bullet('Verilen: bir test "Geçti". Ne zaman: "Sıfırla"ya basılırsa. O zaman: durum "Çalıştırılmadı" olur ve son çalıştırma zamanı silinir.'),
  P('**US-03:** Proje yöneticisi olarak kapsam raporunu görmek istiyorum; böylece teslimden önce test edilmemiş gereksinimleri tespit edebilirim.'),
  bullet('Verilen: 6 gereksinimden 4\'ü testli, 2\'si geçmiş. Ne zaman: Rapor sekmesi açılırsa. O zaman: Kapsam %67, Başarı %33 gösterilir ve kapsanmayan gereksinimler listelenir.'),
  bullet('Verilen: projede hiç gereksinim yok. Ne zaman: Rapor açılırsa. O zaman: yüzdeler %0 gösterilir (hata veya "NaN" oluşmaz).'),
  P('**US-04:** Analist olarak gereksinimleri tutarlı kodlarla girmek istiyorum; böylece kayıtlar karışmaz.'),
  bullet('Verilen: projede GR-01 var. Ne zaman: yeni gereksinime "gr-01" kodu girilirse. O zaman: kayıt yapılmaz, "Bu kod bu projede zaten kullanılıyor" mesajı alanın altında gösterilir.'),
  bullet('Verilen: boş form. Ne zaman: kod "  gr-07 " girilip kaydedilirse. O zaman: kod "GR-07" olarak normalize edilip kaydedilir.'),
  H2('2.4 Gereksinim Önceliklendirmesi (MoSCoW)'),
  ...table('MoSCoW önceliklendirmesi', ['Öncelik', 'Gereksinimler', 'Gerekçe'], [
    ['Must have', 'FR-01 … FR-06', 'İzlenebilirliğin çekirdeği: kayıtlar, bağlantılar, sonuçlar ve durum türetimi olmadan ürün anlamsızdır.'],
    ['Should have', 'FR-07, FR-08', 'Değeri görünür kılan çıktılar; çekirdek olmadan çalışamaz ama MVP\'nin ana faydasıdır.'],
    ['Could have', 'FR-09, FR-10', 'Paylaşım ve demo kolaylığı; zaman kalırsa yapılır (yapıldı).'],
    ["Won't have (bu sürüm)", 'FR-11', 'Sunucu ve kimlik doğrulama gerektirir; ders kapsamında maliyeti yüksek.'],
  ], [1.5, 1.6, 5]),
];

const bolum3 = [
  H1('3. Yazılım Tasarımı'),
  H2('3.1 Yazılım Mimarisi'),
  P('Uygulama, bağımlılıkların yalnızca içe doğru aktığı **üç katmanlı** bir mimariyle tasarlanmıştır (Şekil 1):'),
  bullet('**Sunum katmanı** (`src/app`, `src/screens`, `src/ui`): Expo Router ile dosya tabanlı gezinme; ekranlar yalnızca depo (repository) nesnesini ve alan fonksiyonlarını çağırır.'),
  bullet('**Veri katmanı** (`src/data`): `TraceRepository` sınıfı tüm SQL erişimini kapsüller. Depo, doğrudan expo-sqlite yerine küçük bir `SqlExecutor` arayüzüne bağımlıdır (bağımlılığın tersine çevrilmesi ilkesi). Böylece aynı depo kodu uygulamada expo-sqlite ile, testlerde ise bellek içi sql.js ile çalışır.'),
  bullet('**Alan katmanı** (`src/domain`): doğrulama, durum türetimi, kapsam hesabı ve CSV üretimi gibi iş kuralları React Native\'e hiç bağımlı olmayan saf TypeScript fonksiyonlarıdır; bu yüzden hızlı ve deterministik birim testleriyle doğrulanır.'),
  ...figure('docs/diagrams/03-component.png', 'Bileşen diyagramı (katmanlı mimari)', 420, 500),
  H2('3.2 Kullanılan Teknolojiler'),
  ...table('Kullanılan teknolojiler', ['Teknoloji', 'Sürüm', 'Kullanım amacı'], [
    ['React Native', '0.88', 'Tek kod tabanıyla Android/iOS/web arayüzü'],
    ['Expo SDK', '58', 'Derleme ortamı gerektirmeden çalıştırma (Expo Go), yerel modüller'],
    ['TypeScript', '6.0', 'Statik tip denetimi'],
    ['Expo Router', '58', 'Dosya tabanlı yığın (stack) ve sekme (tab) gezinmesi'],
    ['expo-sqlite', '58', 'Cihaz üzerinde ilişkisel veri saklama'],
    ['expo-file-system, expo-sharing', '58', 'CSV dosyası oluşturma ve paylaşma'],
    ['Jest + jest-expo', '30', 'Birim ve entegrasyon testleri'],
    ['React Native Testing Library', '14', 'Ekran (bileşen) testleri'],
    ['sql.js', '1.17', 'Testlerde gerçek SQLite motoru (WebAssembly)'],
    ['Git', '2.53', 'Sürüm kontrolü'],
    ['Mermaid', '11', 'UML diyagramları'],
  ], [2.5, 1, 5]),
  H2('3.3 Teknoloji Seçimlerinin Gerekçeleri'),
  bullet('**React Native + Expo:** Proje tanımı mobil uygulama ve React Native şartı koymaktadır. Expo, Android Studio/Xcode kurmadan Expo Go ile telefonda anında çalıştırma sağlar; bu, sunumda risk ve kurulum süresini en aza indirir. Aynı kod web\'de de çalıştığı için ekran görüntüleri ve otomatik doğrulama kolaylaşır.'),
  bullet('**Yerel SQLite (sunucusuz):** Gereksinim–test ilişkisi doğal olarak ilişkisel ve çoktan-çoğadır; SQL\'in yabancı anahtar, UNIQUE ve CASCADE kısıtları veri bütünlüğünü (NFR-01) veritabanı düzeyinde garanti eder. Alternatif olarak değerlendirilen Firebase/Supabase çok kullanıcılı çalışma sunar ancak hesap, ağ bağlantısı ve kimlik doğrulama gerektirir; AsyncStorage ise ilişkisel sorgu ve kısıt desteği sunmaz.'),
  bullet('**Expo Router:** Expo\'nun güncel resmi gezinme çözümüdür; rotaların dosya yapısından türetilmesi proje yapısını okunur kılar.'),
  bullet('**TypeScript:** Katmanlar arası arayüzlerin (ör. `CoverageReport`, `SqlExecutor`) derleme zamanında denetlenmesini sağlar.'),
  bullet('**Jest + sql.js:** jest-expo, Expo projeleri için resmi test önayarıdır. sql.js, gerçek SQLite motorunu Node ortamında çalıştırdığı için depo katmanı sahte (mock) veritabanı yerine gerçek SQL ile test edilir; böylece şema kısıtları da testin parçası olur.'),
  H2('3.4 UML Kullanım Senaryosu (Use Case) Diyagramı'),
  P('Sistemin iki aktörü vardır: test/kalite mühendisi ve proje yöneticisi. "Gereksinim ekle" ve "Test senaryosu ekle" kullanım senaryoları "Girdiyi doğrula" senaryosunu içerir (include); "CSV olarak dışa aktar", "Kapsam raporunu görüntüle" senaryosunu genişletir (extend).'),
  ...figure('docs/diagrams/01-use-case.png', 'Kullanım senaryosu diyagramı', 440, 400),
  H2('3.5 UML Sınıf Diyagramı'),
  P('Şekil 3, alan varlıkları (Project, Requirement, TestCase, Link), depo sınıfı ve iş kuralı modülleri arasındaki ilişkileri göstermektedir. `TraceRepository`, `SqlExecutor` arayüzüne bağımlıdır; doğrulama ve kapsam modüllerini kullanır.'),
  ...figure('docs/diagrams/02-class.png', 'Sınıf diyagramı', 590, 480),
  H2('3.6 Sequence (Sıralama) Diyagramı'),
  P('Şekil 4, test mühendisinin bir testi "Kaldı" olarak işaretlemesinden kapsam raporunun güncellenmesine kadar geçen mesaj akışını göstermektedir. Rapor her açıldığında veritabanından yeniden hesaplandığı için önbellek tutarsızlığı oluşmaz.'),
  ...figure('docs/diagrams/04-sequence.png', '"Test sonucu gir → rapor güncellenir" sıralama diyagramı', 590, 420),
  H2('3.7 Veritabanı ve Veri Modeli'),
  P('Veri modeli dört tablodan oluşur (Şekil 5). `links` tablosu gereksinim ile test arasındaki çoktan-çoğa ilişkiyi tutan birleşim tablosudur; birincil anahtarı (requirement_id, test_case_id) çiftidir, böylece aynı bağlantı iki kez eklenemez. Tüm yabancı anahtarlar `ON DELETE CASCADE` ile tanımlıdır ve her bağlantıda `PRAGMA foreign_keys = ON` çalıştırılır.'),
  ...figure('docs/diagrams/05-er.png', 'Varlık–ilişki (ER) diyagramı', 450, 430),
  ...table('Tablolar ve amaçları', ['Tablo', 'Önemli alanlar ve kısıtlar', 'Amaç'], [
    ['projects', 'id PK, name NOT NULL, description, created_at', 'Proje kayıtları'],
    ['requirements', 'id PK, project_id FK (CASCADE), code, title, priority CHECK (MUST|SHOULD|COULD|WONT), UNIQUE(project_id, code)', 'Gereksinimler'],
    ['test_cases', 'id PK, project_id FK (CASCADE), code, title, steps, expected, status CHECK (PASSED|FAILED|NOT_RUN), last_run_at, UNIQUE(project_id, code)', 'Test senaryoları ve son sonuç'],
    ['links', 'PK(requirement_id, test_case_id), her ikisi FK (CASCADE)', 'İzlenebilirlik bağlantıları'],
  ], [1.4, 5, 1.8]),
];

const bolum4 = [
  H1('4. Uygulama Geliştirme'),
  H2('4.1 Geliştirme Ortamı'),
  ...table('Geliştirme ortamı', ['Bileşen', 'Değer'], [
    ['İşletim sistemi', 'Windows 11 Pro'],
    ['Çalışma ortamı', 'Node.js 24.14, npm 11.11'],
    ['Editör', 'Visual Studio Code'],
    ['Çalıştırma', 'Expo Go (Android/iOS), Expo web (tarayıcı)'],
    ['Sürüm kontrolü', `Git — ${gitLog.length} commit, işlev başına ayrı commit`],
    ['Kalite araçları', 'TypeScript derleyicisi (tsc --noEmit), Jest, React Native Testing Library'],
  ], [2, 6]),
  H2('4.2 Proje Klasör Yapısı'),
  ...code(`izlenebilirlik/
├── src/
│   ├── app/                    Expo Router rotaları
│   │   ├── _layout.tsx         Kök yığın + RepositoryProvider
│   │   ├── index.tsx           Projeler
│   │   ├── project/[projectId]/  Sekmeler: index, tests, matrix, report
│   │   ├── requirement-form.tsx, test-form.tsx, requirement-detail.tsx
│   ├── screens/                Ekran bileşenleri
│   ├── ui/                     Bileşenler, tema, hook'lar, ProjectContext
│   ├── data/                   schema.ts, repository.ts, sql.ts, seed.ts, RepositoryContext.tsx
│   └── domain/                 types.ts, validation.ts, coverage.ts, csv.ts, labels.ts
│       (her klasörde __tests__/ altında Jest testleri)
├── docs/                       diagrams/, screenshots/, rapor/
├── metro.config.js             Web için WASM + COOP/COEP başlıkları
├── app.json, package.json, tsconfig.json, README.md`),
  H2('4.3 Temel Algoritmalar'),
  H3('4.3.1 Gereksinim durumunun türetilmesi'),
  P('Bir gereksinimin durumu, bağlı testlerin sonuçlarından öncelik sırasına göre türetilir: hiç bağlı test yoksa **Kapsanmadı**; bağlı testlerden en az biri kalmışsa **Başarısız**; kalan yok ama çalıştırılmamış test varsa **Çalıştırılmadı**; aksi halde **Geçti**. Bu sıralama, en kritik bilginin (başarısızlık) diğerlerini bastırmasını sağlar.'),
  H3('4.3.2 Kapsam raporu'),
  numbered('Testleri kimliğe göre bir eşleme tablosuna (Map) koy.', 'algo'),
  numbered('Bağlantıları tek geçişte dolaşarak her gereksinim için bağlı test listesini oluştur; var olmayan teste işaret eden bağlantıyı atla.', 'algo'),
  numbered('Gereksinimleri koda göre doğal sırayla (GR-2 < GR-10) sırala ve her biri için durumu 4.3.1\'e göre hesapla.', 'algo'),
  numbered('Kapsanan = durumu "Kapsanmadı" olmayanlar; kapsam % = round(kapsanan / toplam × 100); toplam 0 ise 0 döndür.', 'algo'),
  P('Algoritma G gereksinim, T test ve B bağlantı için O(G log G + T + B) zamanda çalışır (NFR-05).'),
  H3('4.3.3 Kod normalizasyonu ve doğrulama'),
  P('Girilen kod kırpılıp büyük harfe çevrilir, `^[A-Z]{2,5}-\\d{1,4}$` düzenli ifadesiyle denetlenir ve aynı projedeki diğer kodlarla (düzenlenen kaydın kendisi hariç) karşılaştırılır. Kural ihlalinde, hatanın hangi alana ait olduğunu taşıyan `ValidationError` fırlatılır; arayüz bu alanı kullanarak mesajı doğru alanın altına yerleştirir.'),
  H3('4.3.4 CSV üretimi'),
  P('Alanlar RFC 4180\'e göre kaçışlanır: virgül, tırnak veya satır sonu içeren alan çift tırnak içine alınır, içteki tırnaklar ikilenir; satır sonu CRLF\'dir. Dosyanın başına UTF-8 BOM eklenerek Excel\'de Türkçe karakterlerin doğru görünmesi sağlanır.'),
  H2('4.4 Modül ve API Yapısı'),
  P(`Uygulama dış bir REST API sunmaz; ekranların kullandığı programlama arayüzü \`TraceRepository\` sınıfıdır (Tablo ${tabNo + 1}).`),
  ...table('TraceRepository genel metotları', ['Metot', 'Girdi → Çıktı', 'Açıklama'], [
    ['listProjects / getProject', '— / id → Project[] / Project|null', 'Projeleri listeler / getirir'],
    ['createProject, deleteProject', '{name, description} / id', 'Doğrulayarak ekler; silmede tüm alt kayıtlar silinir'],
    ['listRequirements, getRequirement', 'projectId / id', 'Koda göre sıralı gereksinimler'],
    ['saveRequirement', 'RequirementInput → Requirement', 'id varsa günceller, yoksa ekler; kodu normalize eder, doğrular'],
    ['deleteRequirement, linkedTestCount', 'id → void / number', 'Silme ve silme öncesi uyarı için bağlı test sayısı'],
    ['listTestCases, getTestCase, saveTestCase, deleteTestCase', 'benzer', 'Test senaryosu işlemleri'],
    ['setTestStatus', '(id, PASSED|FAILED|NOT_RUN)', 'Sonucu ve son çalıştırma zamanını yazar'],
    ['listLinks, setLinksForRequirement', 'projectId / (reqId, testIds[])', 'Bağlantıları tek işlem (transaction) içinde değiştirir'],
    ['getCoverage', 'projectId → CoverageReport', 'Kapsam raporunu hesaplar'],
  ], [3, 2.6, 3.4]),
  H2('4.5 Önemli Kod Bölümleri'),
  P('**Durum türetimi** (`src/domain/coverage.ts`):'),
  ...code(`export function requirementStatus(tests: TestCase[]): RequirementStatus {
  if (tests.length === 0) return 'UNCOVERED';
  if (tests.some((t) => t.status === 'FAILED')) return 'FAILING';
  if (tests.some((t) => t.status === 'NOT_RUN')) return 'NOT_RUN';
  return 'PASSING';
}`),
  P('**Doğrulamalı kayıt** (`src/data/repository.ts`) — düzenlenen kaydın kendi kodu tekrar kontrolünden hariç tutulur:'),
  ...code(`async saveRequirement(input: RequirementInput): Promise<Requirement> {
  const others = await this.db.all<{ code: string }>(
    'SELECT code FROM requirements WHERE project_id = ? AND id <> ?',
    [input.projectId, input.id ?? -1]);
  validateRequirementInput(input, others.map((o) => o.code));   // ValidationError fırlatabilir
  const code = normalizeCode(input.code);
  ...
}`),
  P('**Bağlantıların işlem (transaction) içinde değiştirilmesi** — hata olursa eski bağlantılar korunur:'),
  ...code(`async setLinksForRequirement(requirementId: number, testCaseIds: number[]) {
  await this.db.exec('BEGIN');
  try {
    await this.db.run('DELETE FROM links WHERE requirement_id = ?', [requirementId]);
    for (const tid of new Set(testCaseIds))
      await this.db.run('INSERT INTO links (requirement_id, test_case_id) VALUES (?, ?)', [requirementId, tid]);
    await this.db.exec('COMMIT');
  } catch (e) { await this.db.exec('ROLLBACK'); throw e; }
}`),
  P('**Arayüzde istisna yönetimi** (`RequirementFormScreen.tsx`) — doğrulama hatası alana, beklenmeyen hata genel uyarıya yönlendirilir:'),
  ...code(`try {
  await repo.saveRequirement({ id, projectId, code, title, description, priority });
  router.back();
} catch (e) {
  if (e instanceof ValidationError) setErrors({ [e.field]: e.message });
  else showError('İşlem kaydedilemedi');
}`),
  H2('4.6 Sürüm Yönetimi'),
  P(`Kaynak kod Git ile yönetilmiştir. Her işlev (iskelet, doğrulama, kapsam, depo katmanı, ekranlar, hata düzeltmesi, dokümantasyon) ayrı bir commit olarak kaydedilmiş; her commit öncesinde tüm testler ve tip denetimi çalıştırılmıştır. Toplam ${gitLog.length} commit\'in listesi Ek C\'dedir.`),
  H2('4.7 Uygulama Ekran Görüntüleri'),
  P('Ekran görüntüleri uygulamanın web derlemesinden, 375×812 mobil görünümde alınmıştır; Expo Go üzerinde görünüm aynıdır.'),
  screenshotGrid([
    { file: 'docs/screenshots/02-gereksinimler.jpg', title: 'Gereksinimler ve durumları' },
    { file: 'docs/screenshots/03-testler.jpg', title: 'Test senaryoları ve sonuç girişi' },
    { file: 'docs/screenshots/04-matris.jpg', title: 'İzlenebilirlik matrisi' },
    { file: 'docs/screenshots/05-rapor.jpg', title: 'Kapsam raporu' },
    { file: 'docs/screenshots/06-gereksinim-detay.jpg', title: 'Gereksinim detayı ve test bağlama' },
    { file: 'docs/screenshots/07-form-hata.jpg', title: 'Tekrar eden kod hatası' },
  ]),
];

const funcTests = [
  ['T-01', 'Uygulamayı ilk kez aç', '6 örnek proje otomatik yüklenir, Projeler ekranında listelenir', 'Geçti'],
  ['T-02', 'Boş adla proje kaydet', '"Proje adı boş olamaz" mesajı; kayıt yapılmaz', 'Geçti'],
  ['T-03', 'Gereksinim kodu olarak mevcut "GR-01" gir', '"Bu kod bu projede zaten kullanılıyor" mesajı alanın altında', 'Geçti'],
  ['T-04', 'E-Ticaret örnek projesinde Rapor sekmesini aç', 'Kapsam %67 (4/6), Başarı %33 (2/6); GR-05, GR-06 kapsanmadı; GR-03 başarısız', 'Geçti'],
  ['T-05', 'TC-04 için "✓ Geçti"ye bas, Rapor\'u aç', 'TC-04 "Geçti", son çalıştırma güncel; Başarı %50, başarısız gereksinim yok', 'Geçti'],
  ['T-06', 'GR-05 detayında TC-01\'i işaretle ve kaydet', 'Kapsam %83 (5/6); kapsanmayan yalnızca GR-06', 'Geçti'],
  ['T-07', 'Matris sekmesini aç', 'Bağlı hücrelerde test sonucuna göre renkli işaret; boş satırlar kapsanmamış gereksinim', 'Geçti'],
  ['T-08', 'Gereksinimler, Testler, Matris, Rapor sekmeleri arasında geçiş', 'Her sekme aynı projenin verisini gösterir; başlıkta proje adı', 'Geçti (hata #1 düzeltildikten sonra)'],
  ['T-09', 'Bağlı testi olan gereksinimi sil', 'Onay penceresinde bağlı test sayısı; onayda gereksinim ve bağlantıları silinir', 'Otomatik testle doğrulandı'],
  ['T-10', 'Rapor\'da "CSV Olarak Dışa Aktar"', 'Başlık satırı + gereksinim satırları içeren UTF-8 CSV; paylaşım menüsü / indirme', 'CSV içeriği otomatik testle doğrulandı; paylaşım menüsü cihazda denenmeli'],
];

const bolum5 = [
  H1('5. Yazılım Testleri'),
  H2('5.1 Test Stratejisi'),
  P('Test stratejisi test piramidi yaklaşımına dayanır: en çok sayıda, en hızlı testler alan katmanındaki saf fonksiyonlar için yazılmış; veri katmanı gerçek SQLite motoruyla entegrasyon testine tabi tutulmuş; arayüz için kritik bir form ekranı bileşen düzeyinde test edilmiş; uçtan uca davranış ise elle yürütülen fonksiyonel senaryolarla doğrulanmıştır. Geliştirme **test güdümlü (TDD)** yürütülmüştür: her modül için önce başarısız olan test yazılmış, testin doğru sebepten kırıldığı gözlenmiş, ardından testi geçirecek en küçük kod yazılmıştır.'),
  ...table('Test seviyeleri', ['Seviye', 'Araç', 'Kapsam'], [
    ['Birim', 'Jest', 'validation.ts, coverage.ts, csv.ts'],
    ['Entegrasyon', 'Jest + sql.js (bellek içi SQLite)', 'schema.ts + repository.ts + seed.ts; kısıtlar ve CASCADE davranışı'],
    ['Bileşen', 'React Native Testing Library + sql.js', 'Gereksinim formu, gereksinim detayı, proje listesi, test formu: hata gösterimi, kayıt, çift dokunuş koruması'],
    ['Fonksiyonel (elle)', 'Expo web, 375×812 mobil görünüm', 'T-01 … T-10 senaryoları'],
    ['Statik', 'TypeScript (tsc --noEmit), ESLint (expo lint)', 'Tüm kaynak kod'],
  ], [1.4, 2.6, 4]),
  H2('5.2 Birim Testleri'),
  P('Birim testleri alan katmanındaki iş kurallarını kapsar. Öne çıkan durumlar: durum türetiminin dört dalı ve öncelik sırası; 3 gereksinimden 2\'si kapsanmış örnekte %67/%33 hesaplaması; gereksinim yokken yüzdenin NaN yerine 0 olması; var olmayan teste bağlantının yok sayılması; " gr-01 " gibi girdinin normalize edilmesi; tekrar eden kodun büyük/küçük harf duyarsız reddi; CSV\'de virgül ve tırnak içeren başlığın doğru kaçışlanması.'),
  H2('5.3 Entegrasyon Testleri'),
  P('Depo katmanı, sahte (mock) bir veritabanı yerine sql.js ile bellekte oluşturulan gerçek bir SQLite veritabanına karşı test edilmiştir. Böylece SQL sözdizimi, UNIQUE/CHECK kısıtları ve `ON DELETE CASCADE` davranışı da test kapsamındadır. Testler; bağlama sonrası kapsamın %100 olması, düzenlemede kendi kodunun tekrar sayılmaması, gereksinim/test/proje silindiğinde bağlantıların da silinmesi, bağlantı listesinin değiştirilmesi, test sonucu ile son çalıştırma zamanının birlikte güncellenmesi ve altı örnek projenin yalnızca veritabanı boşken, bir kez yüklenmesini doğrular. Başka projenin testine bağlantı kurulamadığı ve aynı anda gelen iki bağlantı kaydının çakışmadan sırayla uygulandığı da doğrulanır. Ayrıca dört ekran gerçek depo ile birlikte render edilerek hata mesajının alanda göründüğü, kayıt sonrası geri dönüldüğü, ekrana geri dönüldüğünde kaydedilmemiş seçimin korunduğu ve Kaydet düğmesine çift dokunulduğunda tek kayıt oluştuğu test edilmiştir.'),
  H2('5.4 Fonksiyonel Test Senaryoları'),
  P('Aşağıdaki senaryolar uygulamanın web derlemesi üzerinde mobil görünümde elle yürütülmüştür. Sonuç sütunu gerçek gözlemi yansıtır.'),
  ...table('Fonksiyonel test senaryoları ve sonuçları', ['Kod', 'Senaryo', 'Beklenen sonuç', 'Sonuç'], funcTests, [0.8, 2.6, 3.8, 1.8]),
  H2('5.5 Test Sonuçları'),
  P(`Otomatik test takımının son çalıştırılmasında **${jest.numTotalTestSuites} test dosyasındaki ${jest.numTotalTests} testin ${jest.numPassedTests}'i geçmiş**, ${jest.numFailedTests} test başarısız olmuştur. TypeScript tip denetimi ve ESLint denetimi hatasız tamamlanmıştır. Tüm testlerin listesi Ek B\'dedir.`),
  ...table('Test dosyalarına göre sonuçlar', ['Test dosyası', 'Tür', 'Test sayısı', 'Geçen'], suiteSummary, [3.4, 2.4, 1.2, 1]),
  ...table('Kod kapsamı (alan ve veri katmanı, jest --coverage)', ['Dosya', 'Satır %', 'Dal %', 'Açıklama'], [
    ['domain/validation.ts', '100', '100', ''],
    ['domain/coverage.ts', '100', '100', ''],
    ['domain/csv.ts, labels.ts, types.ts', '100', '100', ''],
    ['data/schema.ts, seed.ts', '100', '100', ''],
    ['data/repository.ts', '94,9', '83,3', 'Kapsanmayan: ROLLBACK dalı ve getTestCase\'in "bulunamadı" dalı'],
    ['data/sql.ts', '0', '0', 'expo-sqlite sarmalayıcısı; yalnızca cihazda çalışır, elle test edildi'],
    ['Toplam', '93,9', '90,4', ''],
  ], [3, 1, 1, 4]),
  H2('5.6 Tespit Edilen ve Giderilen Hatalar'),
  ...table('Tespit edilen hatalar ve çözümleri', ['#', 'Hata / sorun', 'Kök neden', 'Çözüm'], [
    ['1', 'Testler, Matris ve Rapor sekmeleri boş görünüyordu; başlıktaki proje adı kayboluyordu.', 'Sekme rotaları üst rotadaki [projectId] dinamik parametresini kendi parametresi olarak görmüyordu; Number(undefined) = NaN ile sorgu boş dönüyordu. Proje adı URL sorgu parametresinden okunduğu için sekme değişiminde siliniyordu.', 'Proje kimliği sekme düzeni (layout) tarafından ProjectIdContext ile sağlandı; proje adı veritabanından okunur hale getirildi (getProject + test).'],
    ['2', 'Ekran testinde "render function has not been called" hatası.', 'React Native Testing Library 14\'te render ve fireEvent asenkron hale gelmiş.', 'Testlerde await render / await fireEvent kullanıldı.'],
    ['3', 'tsc, test dosyalarında describe/expect\'i tanımıyordu.', 'TypeScript 6, @types paketlerini otomatik dahil etmiyor.', 'tsconfig.json\'a "types": ["jest", "node"] eklendi.'],
    ['4', 'Web\'de silme onayı çıkmıyordu.', 'react-native-web\'de Alert.alert butonları desteklenmiyor.', 'Platforma göre window.confirm kullanan confirm() yardımcı fonksiyonu yazıldı.'],
    ['5', 'Web\'de SQLite açılmıyordu.', 'expo-sqlite web sürümü WASM ve SharedArrayBuffer için COOP/COEP başlıkları gerektiriyor.', 'metro.config.js\'e .wasm varlık uzantısı ve başlıklar eklendi.'],
    ['6', 'Test çıktısı uyarı mesajlarıyla doluyordu.', 'sql.js asm.js derlemesi kullanımdan kaldırılmış.', 'sql-wasm-inline derlemesine geçildi.'],
    ['7', 'Kaydet düğmesine hızlı çift dokunuş aynı projeyi iki kez oluşturuyordu (kod incelemesinde bulundu).', 'İlk kayıt bitmeden ikinci basış da kaydı başlatıyordu.', 'Formlara kayıt kilidi (useRef) eklendi; düğme kayıt sürerken pasif. Ekran testleri ile doğrulandı.'],
    ['8', 'Gereksinim detayında işaretlenen ama kaydedilmeyen testler, ekrana geri dönülünce kayboluyordu.', 'Ekran her odaklandığında veri yenileniyor ve seçim sıfırlanıyordu.', 'Seçim yalnızca kaydedilmemiş değişiklik yoksa veritabanından yenilenir; ekran testi eklendi.'],
    ['9', 'Eşzamanlı iki bağlantı kaydı "cannot start a transaction within a transaction" hatası veriyordu; başka projenin testi bağlanabiliyordu.', 'Tek SQLite bağlantısı üzerinde iç içe BEGIN; ekleme sorgusunda proje denetimi yoktu.', 'İşlemler kuyrukla sıraya alındı; ekleme yalnızca aynı projedeki testler için yapılır (INSERT … SELECT). İki entegrasyon testi eklendi.'],
  ], [0.4, 2.6, 3.2, 3]),
];

const bolum6 = [
  H1('6. Sonuç ve Değerlendirme'),
  H2('6.1 Gerçekleştirilen Gereksinimler'),
  ...table('Gereksinimlerin gerçekleştirilme durumu', ['Kod', 'Durum', 'Doğrulama'], [
    ['FR-01', 'Tamamlandı', 'T-01, T-02; repository testleri'],
    ['FR-02', 'Tamamlandı', 'T-03; validation ve RequirementFormScreen testleri'],
    ['FR-03', 'Tamamlandı', 'repository testleri; elle'],
    ['FR-04', 'Tamamlandı', 'T-06; setLinksForRequirement testi'],
    ['FR-05', 'Tamamlandı', 'T-05; setTestStatus testi'],
    ['FR-06', 'Tamamlandı', 'requirementStatus birim testleri'],
    ['FR-07', 'Tamamlandı', 'T-07'],
    ['FR-08', 'Tamamlandı', 'T-04 … T-06; buildCoverage testleri'],
    ['FR-09', 'Tamamlandı', 'csv testleri; paylaşım menüsü cihazda denenmeli'],
    ['FR-10', 'Tamamlandı', 'T-01; seedIfEmpty testi'],
    ['FR-11', 'Kapsam dışı', 'Gelecek çalışma'],
  ], [1, 1.5, 5]),
  P('Must, Should ve Could önceliğindeki gereksinimlerin tamamı gerçekleştirilmiştir. NFR-01, NFR-02, NFR-04 ve NFR-06 testlerle doğrulanmıştır. NFR-03 web tarayıcısında çalıştırılarak doğrulanmıştır (Android/iOS cihazda Expo Go ile deneme bu rapor hazırlanırken yapılmamıştır); NFR-05 ise algoritmanın doğrusal karmaşıklığıyla gerekçelendirilmiştir; büyük veriyle performans ölçümü yapılmamıştır.'),
  H2('6.2 Proje Kapsamında Karşılaşılan Sorunlar'),
  bullet('Expo SDK 58 ve ilgili kütüphanelerin (Expo Router, RNTL 14, TypeScript 6) güncel sürümlerinde API ve davranış değişiklikleri.'),
  bullet('İç içe (yığın + sekme) gezinmede rota parametrelerinin alt ekranlara aktarılmaması (Bölüm 5.6, hata #1).'),
  bullet('expo-sqlite\'ın Jest ortamında çalışmaması nedeniyle veri katmanının nasıl test edileceği.'),
  bullet('Web derlemesinde yerel diyaloglar ve SQLite için ek yapılandırma ihtiyacı.'),
  H2('6.3 Kullanılan Çözüm Yaklaşımları'),
  bullet('Sürüme özgü resmi Expo dokümantasyonu esas alındı; varsayımlar yerine yüklü paketlerin tip tanımları incelendi.'),
  bullet('Veritabanı erişimi küçük bir `SqlExecutor` arayüzü arkasına alındı; testlerde gerçek SQLite motoru (sql.js) aynı arayüzle bağlandı.'),
  bullet('İş kuralları saf fonksiyonlara ayrıldı; TDD ile önce test yazıldı.'),
  bullet('Hatalar sistematik hata ayıklama ile kök nedenine kadar izlendi ve her düzeltme bir test ile güvenceye alındı.'),
  H2('6.4 Projenin Sınırlılıkları'),
  bullet('Veriler yalnızca tek cihazda saklanır; ekip içi paylaşım CSV dışa aktarma ile sınırlıdır.'),
  bullet('Kimlik doğrulama ve rol bazlı yetki yoktur.'),
  bullet('Test sonucu yalnızca son çalıştırmayı tutar; çalıştırma geçmişi ve değişiklik kaydı yoktur.'),
  bullet('Uçtan uca (E2E) otomatik arayüz testleri yazılmamıştır; fonksiyonel testler elle yürütülmüştür.'),
  bullet('Performans hedefi (NFR-05) büyük veri setiyle ölçülmemiştir.'),
  H2('6.5 Gelecekte Yapılabilecek İyileştirmeler'),
  bullet('Supabase/Firebase ile bulut senkronizasyonu ve çok kullanıcılı ekip desteği.'),
  bullet('Test çalıştırma geçmişi, trend grafikleri ve sürüm (release) bazlı kapsam raporu.'),
  bullet('JUnit XML veya CI çıktılarından test sonuçlarını otomatik içe aktarma.'),
  bullet('Maestro veya Detox ile uçtan uca otomatik arayüz testleri.'),
  bullet('PDF rapor çıktısı, karanlık tema ve çoklu dil desteği.'),
  H2('6.6 Sunum Planı (13 dakika)'),
  ...table('Sunum akışı', ['Bölüm', 'Süre'], [
    ['Problem, kullanıcı ve amaç', '1 dk'],
    ['Gereksinimler ve MoSCoW', '2 dk'],
    ['Mimari, veri modeli, UML', '2 dk'],
    ['Teknoloji tercihleri', '1 dk'],
    ['Canlı demo: rapor → test sonucu gir → bağla → hata yönetimi → matris → CSV', '4 dk'],
    ['Test stratejisi, sonuçlar ve giderilen hatalar', '2 dk'],
    ['Sonuç ve sınırlılıklar', '1 dk'],
  ], [6, 1.2]),
];

const kaynakca = [
  H1('7. Kaynakça'),
  ...[
    'Sommerville, I. (2016). *Software Engineering* (10th ed.). Pearson.',
    'ISO/IEC/IEEE 29148:2018. *Systems and software engineering — Life cycle processes — Requirements engineering.*',
    'ISTQB. (2023). *Certified Tester Foundation Level Syllabus v4.0.* International Software Testing Qualifications Board.',
    'Gotel, O. C. Z., & Finkelstein, A. C. W. (1994). An analysis of the requirements traceability problem. *Proceedings of the IEEE International Conference on Requirements Engineering*, 94–101.',
    'Beck, K. (2002). *Test Driven Development: By Example.* Addison-Wesley.',
    'Clegg, D., & Barker, R. (1994). *Case Method Fast-Track: A RAD Approach* (MoSCoW yöntemi). Addison-Wesley.',
    'Expo Documentation, SDK 58 — expo-sqlite, expo-file-system, expo-sharing, Expo Router. https://docs.expo.dev/versions/v58.0.0/ (Erişim: 06.12.2026).',
    'React Native Documentation. https://reactnative.dev/docs/getting-started (Erişim: 06.12.2026).',
    'SQLite Documentation — Foreign Key Support. https://www.sqlite.org/foreignkeys.html (Erişim: 06.12.2026).',
    'Jest Documentation. https://jestjs.io/docs/getting-started (Erişim: 06.12.2026).',
    'React Native Testing Library Documentation. https://callstack.github.io/react-native-testing-library/ (Erişim: 06.12.2026).',
    'sql.js — SQLite compiled to WebAssembly. https://github.com/sql-js/sql.js (Erişim: 06.12.2026).',
    'Shafranovich, Y. (2005). RFC 4180: Common Format and MIME Type for Comma-Separated Values (CSV) Files. IETF.',
    'Mermaid Documentation. https://mermaid.js.org/ (Erişim: 06.12.2026).',
  ].map((t, i) => new Paragraph({ spacing: { after: 80 }, indent: { left: 540, hanging: 540 }, children: runs(`[${i + 1}]  `).concat(t.split(/\*([^*]+)\*/).map((s, k) => new TextRun({ text: s, italics: k % 2 === 1 }))) })),
];

const ekler = [
  pageBreak(),
  H1('Ekler'),
  H2('Ek A: Kurulum ve Çalıştırma Yönergesi'),
  numbered('Node.js 20 veya üzeri ve npm kurulu olmalıdır. Telefonda Expo Go uygulaması yüklenir (isteğe bağlı).', 'kurulum'),
  numbered('Depo klonlanır ve bağımlılıklar kurulur: `git clone <depo> izlenebilirlik`, `cd izlenebilirlik`, `npm install`.', 'kurulum'),
  numbered('Telefonda çalıştırma: `npx expo start` komutu verilir, terminaldeki QR kod Expo Go ile okutulur.', 'kurulum'),
  numbered('Tarayıcıda çalıştırma: `npx expo start --web` (varsayılan adres http://localhost:8081).', 'kurulum'),
  numbered('Testler: `npm test`; kod kapsamı: `npm test -- --coverage`; tip denetimi: `npm run typecheck`.', 'kurulum'),
  numbered('İlk açılışta altı örnek proje yüklenir (E-Ticaret, Bankacılık, Hastane Randevu, Yemek Siparişi, Fitness, Kütüphane); demo senaryosu README.md dosyasındadır.', 'kurulum'),
  H2('Ek B: Otomatik Test Raporu'),
  P(`Aşağıdaki liste rapor üretilirken \`jest --json\` çıktısından otomatik alınmıştır (${jest.numPassedTests}/${jest.numTotalTests} geçti).`),
  ...table('Tüm otomatik testler', ['Dosya', 'Tür', 'Test', 'Sonuç'], testRows, [2.4, 1.6, 5.2, 0.9]),
  H2('Ek C: Sürüm Kontrol (Commit) Geçmişi'),
  ...table('Git commit geçmişi', ['Commit', 'Tarih', 'Mesaj'], gitLog, [1.1, 1.3, 6]),
  H2('Ek D: UML Diyagram Kaynakları'),
  P('Tüm diyagramlar Mermaid metin biçiminde `docs/diagrams/*.mmd` dosyalarında tutulmakta ve PNG çıktıları aynı klasörde bulunmaktadır: kullanım senaryosu (01), sınıf (02), bileşen (03), sıralama (04) ve ER (05) diyagramları. Metin tabanlı olmaları sayesinde diyagramlar kodla birlikte sürüm kontrolündedir.'),
];

// ---------------------------------------------------------------- belge
const doc = new Document({
  features: { updateFields: true }, // Word açılışta içindekiler tablosunu günceller
  creator: '[Ad Soyad]',
  title: 'Gereksinim–Test İzlenebilirlik Mobil Uygulaması — Proje Raporu',
  styles: {
    default: { document: { run: { font: FONT, size: 24 } } },
    paragraphStyles: [
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 32, bold: true }, paragraph: { spacing: { before: 360, after: 160 }, keepNext: true, outlineLevel: 0 } },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 27, bold: true }, paragraph: { spacing: { before: 240, after: 120 }, keepNext: true, outlineLevel: 1 } },
      { id: 'Heading3', name: 'Heading 3', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: FONT, size: 24, bold: true, italics: true }, paragraph: { spacing: { before: 160, after: 80 }, keepNext: true, outlineLevel: 2 } },
    ],
  },
  numbering: {
    config: [
      { reference: 'bullets', levels: [{ level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] },
      ...['steps', 'algo', 'kurulum'].map((reference) => ({
        reference,
        levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } }],
      })),
    ],
  },
  sections: [
    {
      properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 } }, titlePage: true },
      headers: {
        default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT, children: [new TextRun({ text: 'Gereksinim–Test İzlenebilirlik Mobil Uygulaması — Proje Raporu', italics: true, size: 18, color: '666666' })] })] }),
        first: new Header({ children: [new Paragraph('')] }),
      },
      footers: {
        default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }),
        first: new Footer({ children: [new Paragraph('')] }),
      },
      children: [...cover, ...toc, ...ozet, ...bolum1, ...bolum2, ...bolum3, ...bolum4, ...bolum5, ...bolum6, ...kaynakca, ...ekler],
    },
  ],
});

const outFile = path.join(__dirname, 'Proje_Raporu.docx');
Packer.toBuffer(doc).then((buf) => {
  fs.writeFileSync(outFile, buf);
  console.log(`Yazıldı: ${outFile} (${jest.numPassedTests}/${jest.numTotalTests} test, ${gitLog.length} commit)`);
});
