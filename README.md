# İzlenebilirlik — Gereksinim–Test İzlenebilirlik Mobil Uygulaması

Yazılım Mühendisliği dersi final projesi. Bir yazılım projesinin **gereksinimlerini** ve **test senaryolarını** kaydeden, ikisini birbirine bağlayan, test sonuçlarını tutan ve **izlenebilirlik matrisi** ile **kapsam raporu** üreten React Native (Expo) mobil uygulaması. Tüm veriler cihazda SQLite ile saklanır; internet bağlantısı gerekmez.

## Özellikler

| Kod | Özellik |
|-----|---------|
| FR-01 | Proje oluşturma, listeleme, silme |
| FR-02 | Gereksinim ekleme / düzenleme / silme (kod, başlık, açıklama, MoSCoW önceliği) |
| FR-03 | Test senaryosu ekleme / düzenleme / silme (kod, başlık, adımlar, beklenen sonuç) |
| FR-04 | Gereksinimi bir veya daha çok teste bağlama (çoktan-çoğa) |
| FR-05 | Test sonucu girme: Geçti / Kaldı / Çalıştırılmadı |
| FR-06 | İzlenebilirlik matrisi (gereksinim × test) |
| FR-07 | Kapsam raporu: kapsam %, başarı %, kapsanmayan ve başarısız gereksinimler |
| FR-08 | Raporu CSV olarak dışa aktarma / paylaşma |

Hata yönetimi: geçersiz veya tekrar eden kod, boş başlık ve geçersiz öncelik `ValidationError` ile reddedilir ve ilgili alanın altında gösterilir. Bağlı testi olan bir gereksinim silinmeden önce onay istenir. Veritabanı açılamazsa kullanıcıya hata ekranı gösterilir.

## Gereksinimler

- Node.js 20+ (geliştirmede 24.14 kullanıldı) ve npm
- Telefonda **Expo Go** uygulaması (Android / iOS) **veya** bir web tarayıcısı

## Kurulum

```bash
git clone <depo-adresi> izlenebilirlik
cd izlenebilirlik
npm install
```

## Çalıştırma

```bash
npx expo start          # QR kodu Expo Go ile okutun
npx expo start --web    # tarayıcıda çalıştırır (http://localhost:8081)
npx expo start --android  # bağlı cihaz / emülatör
```

İlk açılışta 6 demo projesi otomatik yüklenir: E-Ticaret Mobil, Mobil Bankacılık, Hastane Randevu, Yemek Siparişi, Fitness Takip ve Kampüs Kütüphanesi. Fitness Takip projesinde kapsam %100'dür; diğerlerinde kapsanmayan, başarısız ve çalıştırılmamış gereksinimler bulunur. Örnekler yalnızca veritabanı boşken eklenir; daha önce kurulmuş uygulamada görmek için uygulama verisini temizleyin.

## Testler

```bash
npm test               # 41 otomatik test (birim + SQLite entegrasyon + ekran)
npm test -- --coverage # kod kapsamı raporu
npm run typecheck      # TypeScript tip denetimi
npm run lint           # ESLint denetimi
```

## Klasör yapısı

```
src/
  app/            Expo Router rotaları (her dosya bir ekran, _layout.tsx gezinme)
  screens/        Ekran bileşenleri (Projeler, Gereksinimler, Testler, Matris, Rapor, formlar)
  ui/             Ortak bileşenler, tema, hook'lar, proje bağlamı
  data/           SQLite şeması, TraceRepository, örnek veri, SqlExecutor arayüzü
  domain/         Saf TypeScript iş kuralları: doğrulama, kapsam hesabı, CSV
  **/__tests__/   Jest testleri
docs/
  diagrams/       UML diyagramları (Mermaid kaynak + PNG)
  screenshots/    Uygulama ekran görüntüleri
  rapor/          Proje raporu (.docx) ve üretim betiği
```

## Demo senaryosu (sunum için)

1. "Örnek: E-Ticaret Mobil" projesini açın → Gereksinimler sekmesinde durum rozetlerini gösterin.
2. **Rapor** sekmesi: Kapsam %67, Başarı %33; GR-05 ve GR-06 kapsanmamış, GR-03 başarısız.
3. **Testler** sekmesinde TC-04 için "✓ Geçti"ye basın → Rapor'da Başarı %50'ye çıkar, GR-03 "Geçti" olur.
4. **GR-05**'i açın, TC-01'i işaretleyip "Bağlantıları Kaydet" → Kapsam %83.
5. Yeni gereksinimde kodu `GR-01` girin → "Bu kod bu projede zaten kullanılıyor" hatası (hata yönetimi).
6. **Matris** sekmesinde bağlantıları, Rapor'dan **CSV Olarak Dışa Aktar**'ı gösterin.

## Teknolojiler

Expo SDK 58 · React Native 0.88 · TypeScript 6 · Expo Router · expo-sqlite · expo-file-system · expo-sharing · Jest (jest-expo) · React Native Testing Library · sql.js (testlerde)
