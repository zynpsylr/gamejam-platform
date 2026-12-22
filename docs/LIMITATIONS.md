# Bilinen sınırlamalar ve dış yapılandırma bekleyenler

Bu liste 22 Aralık 2026 itibarıyla dürüst durumu gösterir. "Yapılmadı" yazan maddeler uygulamada **yoktur**; arayüzde de varmış gibi gösterilmez.

## Dış kaynak bekleyenler (kod hazır, ortam yok)

| Konu | Durum | Ne gerekiyor |
| --- | --- | --- |
| Canlı sunucu | Dağıtım **yapılmadı** | Sunucu, alan adı, TLS (DEPLOYMENT.md) |
| E-posta teslimatı | Kuyruk, yeniden deneme ve şablonlar çalışıyor; gerçek SMTP ile hiç gönderim yapılmadı | Üniversite SMTP hesabı, SPF/DKIM kontrolü |
| HTML5 oyunlar için ayrı alan adı | Kod ve testler hazır; geliştirmede opak origin (sandbox) ile çalışıyor | Üretimde ikinci alan adı (`GAMES_ORIGIN`) |
| Yedekleme | Betik ve prosedür yazıldı, kurulmadı | Yedek sunucusu ve zamanlayıcı (BACKUP.md) |

## Kısmen karşılanan gereksinimler

| Gereksinim | Mevcut durum |
| --- | --- |
| Üretimde S3 uyumlu dosya depolama | Yalnızca yerel kalıcı disk adaptörü var (`src/lib/storage.ts`). Birden çok sunucuda ortak disk gerekir. S3 adaptörü eklenmedi. |
| Profil fotoğrafı | Profil görseli bağlantı (URL) olarak girilir; dosya yükleme yok. |
| Etkinlik logosu/kapak görseli yükleme | Logo, kapak ve maskot görseli tema ekranında bağlantı (URL) olarak girilir; dosya yükleme yok. |
| Excel çıktısı | CSV (UTF-8 BOM, `;`) Excel'de doğrudan açılır; ayrı `.xlsx` üretilmez. |
| Eğitim materyali | Bağlantı (URL) olarak eklenir; dosya yükleme yok. |
| Oyun indirme | HTML5 derleme sitede oynatılır; masaüstü sürümü harici bağlantıyla verilir, sunucuda çalıştırılabilir dosya barındırılmaz (güvenlik gereği). |
| Zararlı dosya kontrolü | Uzantı, gerçek içerik (sihirli bayt), boyut, ZIP yol/bomba denetimi ve görsellerin yeniden kodlanması var; antivirüs taraması yok. |
| Kişisel veri saklama ve silme politikası | Kayıtlar silinmez, pasifleştirilir. Süre dolunca otomatik anonimleştirme/silme yok; kurum politikası belirlendikten sonra eklenmeli. Çökme sonrası yetim dosya temizliği yok. |
| İlk yönetici hesabı (üretim) | Demo seed üretimde çalışmaz; üretim için ayrı "ilk yönetici oluştur" komutu yok. |
| Grafikler | Raporlarda erişilebilir yatay çubuk grafik ve tablo var; çizgi/zaman serisi grafik yok. Yıllık karşılaştırma tablo olarak. |

## Bağımlılık güvenliği

`npm audit --omit=dev` dört yüksek önem dereceli bulgu raporluyor. Hepsi Prisma CLI'nin geliştirme zinciri içinde (`effect`, `mysql2`); çalışan uygulama bu paketleri kullanmıyor. Düzeltmesi Prisma 8 sürüm adayını gerektirdiği için uygulanmadı (SECURITY_REPORT.md).

## Test notu

`tests/e2e/jury.spec.ts` içindeki bir test 22 Aralık'ta 4 tam koşuda düştü. Jüri sayfası yüklenirken çok hızlı yapılan ilk taslak kaydında onay mesajı görünmüyordu. Form artık sayfa etkileşimli olana kadar kilitli; test de sayfa yüklemesinin bitmesini bekliyor. Sonraki koşular geçti, ancak kök neden kesin değil. Kayıt gerçekten yapılmadıysa jüri, sayfayı yenileyince puanı boş görür. Veri bozulması riski yok, çünkü sürüm kontrolü çakışan kaydı reddeder.
