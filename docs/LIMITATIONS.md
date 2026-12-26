# Bilinen sınırlamalar ve dış yapılandırma bekleyenler

Bu liste 26 Aralık 2026 itibarıyla dürüst durumu gösterir. "Yapılmadı" yazan maddeler uygulamada **yoktur**; arayüzde de varmış gibi gösterilmez.

## Dış kaynak bekleyenler (kod hazır, ortam yok)

| Konu | Durum | Ne gerekiyor |
| --- | --- | --- |
| Canlı sunucu | Dağıtım **yapılmadı** | Sunucu, alan adı, TLS (DEPLOYMENT.md) |
| E-posta teslimatı | Kuyruk, yeniden deneme ve şablonlar çalışıyor; gerçek SMTP ile hiç gönderim yapılmadı | Üniversite SMTP hesabı, SPF/DKIM kontrolü |
| HTML5 oyunlar için ayrı alan adı | Kod ve testler hazır; geliştirmede opak origin (sandbox) ile çalışıyor | Üretimde ikinci alan adı (`GAMES_ORIGIN`) |
| Yedekleme | Betik ve prosedür yazıldı, kurulmadı | Yedek sunucusu ve zamanlayıcı (BACKUP.md) |
| S3 uyumlu depolama | İsteğe bağlı sürücü hazır (`STORAGE_DRIVER=s3`); yerel bir S3 taklidiyle (moto) denendi, gerçek bir sağlayıcıyla **denenmedi**. Mevcut yerel dosyaları taşıyan komut yok. | Özel kova ve erişim anahtarı (DEPLOYMENT.md) |
| Vercel'de yayınlama | Üretim derlemesi taklit bir Blob deposuyla tarayıcıda denendi (6 MB materyal ve transkript, e-posta, zamanlanmış çağrı); gerçek Vercel ve Neon hesabıyla **henüz denenmedi**. Virüs taraması bu ortamda yoktur, zamanlanmış işler 45 dakikaya kadar gecikebilir. | Vercel hesabı (docs/DEPLOYMENT.md) |
| Kişisel verilerin otomatik silinmesi | Hazır ama **kapalı**; süre yazılmadan hiçbir şey silinmez | Kurumun saklama süresi (`DATA_RETENTION_MONTHS`) |

## Kısmen karşılanan gereksinimler

| Gereksinim | Mevcut durum |
| --- | --- |
| Oyun indirme | HTML5 derleme sitede oynatılır; diğer oyunlar (Unity, Godot…) itch.io veya GitHub Releases gibi harici sayfa bağlantısıyla teslim edilir. Harici sayfanın teslimden sonra değişmediği denetlenmez. Sunucuda çalıştırılabilir dosya barındırılmaz (güvenlik gereği). |
| Zararlı dosya kontrolü | Uzantı, gerçek içerik (sihirli bayt), boyut, ZIP yol/bomba denetimi, Office/ZIP materyallerinde makro ve çalıştırılabilir dosya kontrolü (yalnızca dosya adlarına bakar) ve görsellerin yeniden kodlanması var. ClamAV taraması isteğe bağlıdır (`CLAMAV_HOST`); boşken tarama yapılmaz. Tanımlı ama ulaşılamıyorsa yükleme reddedilir. Protokol sahte bir sunucuyla test edildi, gerçek bir clamd ile **denenmedi**. clamd `StreamMaxLength` en az 80 MB olmalıdır. |
| Medya kotası | Kota özelliğinden önce yüklenmiş içerikler 0 bayt sayılır. |
| Büyük aday listesi | Sıralama ekranı kategori başına ilk 200 adayı çizer; tam liste dışa aktarımdadır. |
| Kişisel veri silmenin kapsamı | Yalnızca başvurular, transkriptler, başvuru erişimleri ve eski e-posta kayıtları silinir. Kullanıcı hesapları, sertifikalar ve hakedişler korunur. Verisi silinen başvuru sahibi sonraki yıllarda "önceki yıl başvurdu" önceliği alamaz. Yedeklerdeki kopyalar yedek süresi dolunca silinir. |
| Grafikler | Etkinlik raporunda yatay çubuk grafikler ve günlük başvuru sütun grafiği var; yıllık karşılaştırma çubuk grafik ve tablo olarak. Etkileşimli zaman serisi yok. |

## Bağımlılık güvenliği

`npm audit --omit=dev` dört yüksek önem dereceli bulgu raporluyor. Hepsi Prisma CLI'nin geliştirme zinciri içinde (`effect`, `mysql2`); çalışan uygulama bu paketleri kullanmıyor. Düzeltmesi Prisma 8 sürüm adayını gerektirdiği için uygulanmadı (SECURITY_REPORT.md).

## Test notu

`tests/e2e/jury.spec.ts` içindeki bir test 22 Aralık'ta 4 tam koşuda düştü. Jüri sayfası yüklenirken çok hızlı yapılan ilk taslak kaydında onay mesajı görünmüyordu. Form artık sayfa etkileşimli olana kadar kilitli; test de sayfa yüklemesinin bitmesini bekliyor. Sonraki koşular geçti, ancak kök neden kesin değil. Kayıt gerçekten yapılmadıysa jüri, sayfayı yenileyince puanı boş görür. Veri bozulması riski yok, çünkü sürüm kontrolü çakışan kaydı reddeder.
