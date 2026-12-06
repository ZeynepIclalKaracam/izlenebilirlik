# Gereksinim–Test İzlenebilirlik Uygulaması — Tasarım (kısa)

## Amaç ve neden
Yazılım Mühendisliği dersi final projesi. Teslim: (1) çalışan React Native mobil uygulama, (2) 12–20 sayfalık Türkçe proje dokümanı (hocanın örnek raporu `Yazilim_Muhendisligi_Ornek_Proje_Raporu.pdf` biçiminde: kapak, özet, FR/NFR tablosu, US + Verilen/Ne zaman/O zaman kabul kriterleri, mimari, veri modeli, algoritma, test planı T-xx, sonuç, kaynakça, Ekler A–D), (3) sunum. Uygulama, bir projenin gereksinimleri ile test senaryoları arasındaki bağı tutar ve hangi gereksinimin test edilmediğini / testinin başarısız olduğunu gösterir.

## Hedefler
- Proje, gereksinim, test senaryosu CRUD
- Gereksinim ↔ test çoktan-çoğa bağlama
- Test sonucu girme: GEÇTİ / KALDI / ÇALIŞTIRILMADI
- İzlenebilirlik matrisi ekranı + kapsam raporu (kapsam %, başarı %, kapsanmayan gereksinimler)
- CSV dışa aktarma (paylaşım menüsü)
- Hata yönetimi: boş/geçersiz/tekrarlı kod reddi; bağlı testi olan gereksinim silinirken onay
- Otomatik testler (Jest birim + SQL entegrasyon + ekran testi), git, README

## Hedef dışı
Sunucu/çoklu kullanıcı senkronizasyonu, kimlik doğrulama, Jira vb. entegrasyon, otomatik test çalıştırma.

## Kısıtlar
Expo + TypeScript; veriler cihazda SQLite (expo-sqlite); internetsiz demo; Expo Go ile çalışır.

## Yaklaşımlar
1. **Expo + yerel SQLite (seçilen):** kurulum yok, offline demo, SQL ile ilişkisel model rapora iyi oturur.
2. Expo + Firebase/Supabase: çok kullanıcılı ama hesap/ağ bağımlılığı, sunumda risk.
3. Bare React Native CLI + kendi REST backend: en "gerçekçi" ama Android Studio/Java kurulumu ve iki ayrı uygulama; ödev süresine göre ağır.

## Builder'a bırakılanlar (benim kararlarım)
- Navigasyon: @react-navigation (native-stack + bottom-tabs)
- Gereksinim kodu formatı: `^[A-Z]{2,5}-\d{1,4}$` (ör. GR-01, FR-12), proje içinde benzersiz
- Test kodu formatı aynı kural (ör. TC-01)
- Gereksinim durumu: KAPSANMADI (bağlı test yok) / BAŞARISIZ (bağlı testlerden biri KALDI) / ÇALIŞTIRILMADI / GEÇTİ
- İlk açılışta örnek proje (seed) yüklenir, demo için
- UML diyagramları Mermaid ile yazılıp PNG'ye çevrilir; doküman .docx
